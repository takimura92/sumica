import { createClient } from 'npm:@supabase/supabase-js@2';

type ClaimedNotification = {
  notification_id: string;
  profile_id: string;
  cleaning_target_id: string | null;
  title: string;
  body: string;
};
type PushToken = { id: string; expo_push_token: string };
type PushTicket = { status: 'ok' | 'error'; details?: { error?: string } };

const EXPO_ENDPOINT = 'https://exp.host/--/api/v2/push/send';
const BATCH_SIZE = 100;
const RUN_LIMIT_MS = 90_000;
const CLAIM_SIZE = 20;
const DB_TIMEOUT_MS = 8000;

async function sendExpoBatch(body: string, accessToken: string | undefined, deadline: number) {
  for (let attempt = 0; ; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error('Delivery time limit reached');
    const response = await fetch(EXPO_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: 'Bearer ' + accessToken } : {}),
      },
      body,
      signal: AbortSignal.timeout(Math.min(8000, remaining)),
    });
    if (response.status !== 429 || attempt >= 3) return response;
    // An explicit rate-limit response is a rejection. Never retry a thrown
    // network error because Expo might already have accepted the request.
    const retryAfter = response.headers.get('Retry-After');
    const requested = retryAfter === null ? 0 : Number.isFinite(Number(retryAfter))
      ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now();
    const delay = Math.max(500 * 2 ** attempt, Number.isFinite(requested) ? requested : 0);
    if (Date.now() + delay >= deadline) return response;
    await response.body?.cancel();
    await new Promise(resolve => setTimeout(resolve, delay));
  }
}

Deno.serve(async request => {
  if (request.method !== 'POST') return Response.json({ error: 'method_not_allowed' }, { status: 405 });
  const secret = Deno.env.get('NOTIFICATION_CRON_SECRET');
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!secret || !url || !serviceKey) return Response.json({ error: 'configuration_missing' }, { status: 503 });
  if (request.headers.get('X-Notification-Cron-Secret') !== secret) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }

  const client = createClient(url, serviceKey, { auth: { persistSession: false } });
  const deadline = Date.now() + RUN_LIMIT_MS;
  const dbSignal = () => AbortSignal.timeout(Math.max(1, Math.min(DB_TIMEOUT_MS, deadline - Date.now())));
  const { data: queued, error: queueError } = await client.rpc('queue_due_reminders').abortSignal(dbSignal());
  if (queueError) return Response.json({ error: 'queue_failed' }, { status: 500 });

  async function dispatch(item: ClaimedNotification) {
    if (Date.now() >= deadline - 8000) {
      const { error } = await client.from('notifications').update({ status: 'pending' })
        .eq('id', item.notification_id).eq('status', 'processing').is('delivery_started_at', null).abortSignal(dbSignal());
      return error ? 'update_failed' : 'deferred';
    }
    let accepted = false;
    let nextStatus = 'failed';
    try {
      // The RPC revalidates the target, cleaning history, setting and device sessions.
      const { data: tokens, error: tokenError } = await client.rpc('authorize_reminder_delivery', {
        p_notification_id: item.notification_id,
      }).abortSignal(dbSignal());
      if (tokenError) throw tokenError;
      if (!tokens?.length) return 'skipped';
      const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
      for (let offset = 0; offset < tokens.length; offset += BATCH_SIZE) {
        const batch = (tokens as PushToken[]).slice(offset, offset + BATCH_SIZE);
        const response = await sendExpoBatch(JSON.stringify(batch.map(token => ({
            to: token.expo_push_token,
            title: '掃除のリマインダー',
            body: 'アプリで掃除のリマインダーを確認できます。',
            channelId: 'reminders',
            data: { profile_id: item.profile_id, cleaning_target_id: item.cleaning_target_id },
          }))), accessToken, deadline - DB_TIMEOUT_MS);
        if (!response.ok) throw new Error('Expo push request failed');
        const payload = await response.json() as { data?: PushTicket[] };
        if (!Array.isArray(payload.data) || payload.data.length !== batch.length) {
          throw new Error('Invalid Expo push tickets');
        }
        const invalidTokens: PushToken[] = [];
        payload.data.forEach((ticket, index) => {
          if (ticket.status === 'ok') accepted = true;
          if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
            invalidTokens.push(batch[index]);
          }
        });
        for (const token of invalidTokens) {
          await client.from('push_tokens').delete().eq('id', token.id)
            .eq('profile_id', item.profile_id).eq('expo_push_token', token.expo_push_token).abortSignal(dbSignal());
        }
      }
      nextStatus = accepted ? 'sent' : 'failed';
    } catch {
      // Do not retry an ambiguous request: some push tickets may already have been accepted.
      nextStatus = accepted ? 'sent' : 'failed';
    }

    const { data, error } = await client.from('notifications')
      .update({ status: nextStatus, sent_at: nextStatus === 'sent' ? new Date().toISOString() : null })
      .eq('id', item.notification_id).eq('status', 'processing').select('id').abortSignal(dbSignal()).maybeSingle();
    return error || !data ? 'update_failed' : nextStatus;
  }

  const results: string[] = [];
  let claimFailed = false;
  while (Date.now() < deadline - 40_000) {
    const { data: claims, error: claimError } = await client.rpc('claim_reminder_deliveries', { p_limit: CLAIM_SIZE }).abortSignal(dbSignal());
    if (claimError) {
      claimFailed = true;
      break;
    }
    if (!claims?.length) break;
    // Finish every claimed batch; remaining rows can be claimed by the next Cron run.
    for (let offset = 0; offset < claims.length; offset += 5) {
      results.push(...await Promise.all((claims as ClaimedNotification[]).slice(offset, offset + 5).map(dispatch)));
    }
  }
  return Response.json({
    queued,
    claimed: results.length,
    sent: results.filter(status => status === 'sent').length,
    failed: results.filter(status => status === 'failed' || status === 'update_failed').length,
    claim_failed: claimFailed,
  }, { status: claimFailed ? 500 : 200 });
});
