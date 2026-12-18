# 通知の設定と配信

## 使い方

設定の通知設定で通知を許可する。毎日17時（日本時間）の時点で、最後の掃除から14日以上経過した有効な掃除対象を自動で通知する。掃除履歴がない場合は対象の登録日時から14日経過してから通知する。掃除するまで1対象につき1日1回通知し、掃除の記録で期間をリセットする。通知をオフにするとアカウント全体のリマインダーを停止する。

アプリ上部のベルに未読通知の赤い印が表示され、タップすると通知一覧をモーダルで開ける。開いた通知は既読になる。対応する対象の記録画面へ移動できる。プッシュ未登録の端末でも通知一覧を利用できる。

## DBと配信処理

- [マイグレーション](../supabase/migrations/20261218150000_queue_reminder_notifications.sql) の `queue_due_reminders` が現在の設定、作業履歴、有効な対象から通知を作る。設定・対象・日本時間の日付で重複を防ぐ。無効な設定・削除済み対象の未送信通知はキャンセルする。通知生成と設定停止は設定行のロックで直列化する。発行済みのアプリ内通知は保持し、同じ対象について同日に再発行しない。
- `claim_reminder_deliveries` は当日の送信対象を行ロックで確保する。Expo Pushトークンがある場合に送る。配信サービス受理を `sent` とし、受理が不明な要求は再送せず `failed` とする。明示的に拒否されたHTTP 429は期限付きのバックオフで同じ認可の中で再試行する。送信直前に設定・清掃履歴・対象の状態・端末セッションをDBで再確認し、送信権を確定する。通知停止は新たな配信許可を止め、進行中の送信結果を最大30秒確認する。端末のログアウトは配信結果の確認を待たずに行える。時間内に確認できない場合は画面に状態を表示する。Expoで受理された通知の端末到着を取り消すことはできない。端末に表示する本文は共通文とし、認証済みのアプリ内通知に部屋・清掃対象名を表示する。端末への到達確認やPush Receiptの確認は別途実装する。
- 端末登録にはユーザーの通知許可を使う。端末内の SecureStore に保存したランダムな UUID と認証セッションをサーバーで照合し、同じ端末のアカウント切り替え時には旧IDを廃止し、新しいIDで登録する。旧式の未紐付けトークンは配信対象外とし、旧所有者での再登録または解除で更新する。ログアウト時は新たな登録を止め、端末の登録を解除する。解除RPCが失敗した場合もローカルログアウトを完了し、端末に再試行情報を保持する。次回ログイン時に旧IDを廃止してから再登録する。配信結果の保存が止まっている場合もログアウトできる。
- アカウント全体のリマインダー設定は専用RPCで変更し、発行済みの通知と重複防止の記録を保持する。Expoのトークン取得に失敗してもアプリ内通知を利用できる。端末の通知一覧では、ログイン中の所有者と一致しない通知をアプリの起動・復帰時に取り除く。
- 現在の分析結果の警告条件による自動アラートは、掃除リマインダーとは独立した追加実装とする。

## Expo Goでの運用

DBマイグレーションを反映し、Supabase Cronから通知生成関数を5分ごとに実行する。日本時間17時以降の未掃除対象を判定し、アプリ内通知一覧へ反映する。プッシュ配信の認証情報を登録できる権限がない環境でも利用できる。

```sql
select cron.schedule(
  'sumica-notification-inbox',
  '*/5 * * * *',
  'select public.queue_due_reminders();'
);
```

## リモートプッシュ配信への移行

1. すでにリモート配信を運用している環境では、旧配信Cronを停止し、処理中の要求が完了したことを確認する。[DBマイグレーション手順](db-migrations.md) に従ってローカル検証後、共有環境へマイグレーションを反映する。
2. Expo ServicesのチームプロジェクトをExpo CLIまたはEAS CLIからリンクする。アプリは `Constants.easConfig.projectId` または `extra.eas.projectId` を参照する。`EXPO_PUBLIC_EAS_PROJECT_ID` に公開プロジェクトIDを設定することもできる。
3. [Expo Push通知の設定](https://docs.expo.dev/push-notifications/push-notifications-setup/) に従い、iOSのAPNs、AndroidのFCM資格情報をチームで設定し、通知モジュールが含まれる開発ビルドまたは配布ビルドを作る。Expo GoとWebは通知一覧・設定を確認できる。端末へのリモート配信は開発ビルドで確認する。
4. Supabase Edge Functionsにランダムで十分長い `NOTIFICATION_CRON_SECRET` を登録する。Expo Pushの拡張セキュリティを有効にしている場合は `EXPO_ACCESS_TOKEN` も登録する。これらは `EXPO_PUBLIC_*` やソース管理に置かない。
5. `supabase functions deploy notification-reminders` でEdge Functionを配備する。移行で旧配信関数のclaim RPCは廃止する。新しい関数を配備してからCronでの実行を再開する。関数はゲートウェイのJWT検証と専用シークレットヘッダーの両方で認証し、service roleキーはサーバー側でのみ使用する。
6. Supabase Cronで5分ごとに関数をPOSTする。既存のアプリ内通知CronはEdge Functionによる認証・実行の確認後に停止する（`select cron.unschedule('sumica-notification-inbox');`）。[Supabaseのスケジュール実行手順](https://supabase.com/docs/guides/functions/schedule-functions) に従い、Vaultに格納したプロジェクトURL、従来形式のanon JWT（公開キー）、専用シークレットを参照する。例は以下。Vaultの値を先に環境に合わせて登録する。

```sql
select cron.schedule(
  'sumica-notification-reminders',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'sumica_project_url')
      || '/functions/v1/notification-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' ||
        (select decrypted_secret from vault.decrypted_secrets where name = 'sumica_notification_anon_jwt'),
      'X-Notification-Cron-Secret',
        (select decrypted_secret from vault.decrypted_secrets where name = 'sumica_notification_cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
```

配備後、未認証の関数呼び出しが401、同じ予定日の再実行が重複しないこと、通知設定を停止した対象への新規送信が行われないこと、端末への到着と通知タップを確認する。実機で通知を許可する前に、チームのテストアカウントを使用する。
