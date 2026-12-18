import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { listNotifications, type NotificationItem } from './notification-data';
import { TEST_NOTIFICATION_BODY, TEST_NOTIFICATION_TITLE } from './test-notification';
import { usePushNotifications } from './usePushNotifications';

type Inbox = {
  items: NotificationItem[];
  loading: boolean;
  error: boolean;
  hasUnread: boolean;
  refresh: () => void;
  markRead: (items: NotificationItem[]) => void;
  addTestNotification: () => void;
};

const InboxContext = createContext<Inbox | null>(null);

export function NotificationInboxProvider({ profileId, children }: PropsWithChildren<{ profileId?: string }>) {
  const [remoteItems, setRemoteItems] = useState<NotificationItem[]>([]);
  const [testItems, setTestItems] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const request = useRef<AbortController | null>(null);
  const testSequence = useRef(0);

  const refresh = useCallback(() => {
    if (!profileId || request.current) return;
    setLoading(true);
    setError(false);
    const controller = new AbortController();
    request.current = controller;
    void listNotifications(profileId, controller.signal).then(items => {
      if (!controller.signal.aborted) {
        setRemoteItems(items);
        setError(false);
      }
    }, () => {
      if (!controller.signal.aborted) setError(true);
    }).finally(() => {
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    });
  }, [profileId]);

  usePushNotifications(profileId, refresh);

  useEffect(() => {
    if (!profileId) return;
    refresh();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, 30000);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
      request.current?.abort();
      request.current = null;
    };
  }, [profileId, refresh]);

  const markRead = useCallback((items: NotificationItem[]) => {
    setReadIds(previous => {
      const unread = items.filter(item => !previous.has(item.id));
      return unread.length ? new Set([...previous, ...unread.map(item => item.id)]) : previous;
    });
  }, []);

  function addTestNotification() {
    if (!__DEV__ || !profileId) return;
    const item: NotificationItem = {
      id: 'test-' + ++testSequence.current,
      cleaning_target_id: null,
      title: TEST_NOTIFICATION_TITLE,
      body: TEST_NOTIFICATION_BODY,
      scheduled_at: new Date().toISOString(),
      status: 'sent',
    };
    setTestItems(previous => [item, ...previous].slice(0, 20));
  }

  const items = useMemo(() => [...testItems, ...remoteItems].sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at)), [testItems, remoteItems]);
  return (
    <InboxContext.Provider value={{ items, loading, error, hasUnread: items.some(item => !readIds.has(item.id)),
      refresh, markRead, addTestNotification }}>
      {children}
    </InboxContext.Provider>
  );
}

export function useNotificationInbox() {
  const inbox = useContext(InboxContext);
  if (!inbox) throw new Error('Notification inbox provider is missing.');
  return inbox;
}
