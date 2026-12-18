# 認証設定

## 新規登録

メールアドレスとパスワードによる登録時は、確認メールを送信せずにセッションを発行する。ローカルの `supabase/config.toml` では `auth.email.enable_confirmations = false` を設定済み。

共有のSupabaseでは Authentication の Email プロバイダー設定で Confirm email を無効にし、Minimum password length を8に設定する。アプリ側からこれらの設定は変更できない。新規登録・再設定のパスワードは8文字以上とする。既存の短いパスワードによるログインは引き続き利用できる。

確認メールを省略すると登録時にメールアドレスの所有を確認できない。入力間違いや第三者によるアドレスの先取りが起こり得る。別人の実在アドレスで登録すると、そのメールの所有者が後からパスワードを再設定して同じアカウントの部屋や清掃履歴へアクセスでき、登録者はアカウントを回復できなくなる可能性がある。メールアドレスの所有確認が必要な機能を追加する際は、別途確認を行う。

## パスワード再設定

ログイン画面の「パスワードを忘れた方」からメールアドレスを入力し、メールの再設定リンクを開くか、6桁の確認コードを入力する。新しいパスワードを保存したあと、ログイン画面からログインする。別のアカウントでログイン済みの場合は、その通常セッションを維持する。再設定には通常のログインセッションと独立した一時クライアントを使う。

- ローカル環境は `supabase/templates/recovery.html` を使用する。設定反映後、Mailpitで受信コードを確認する。
- 共有環境の Authentication > Email Templates > Reset Password に同じHTMLと件名「sumica パスワード再設定」を設定する。テンプレートの `{{ .ConfirmationURL }}` が再設定リンク、`{{ .Token }}` が確認コードになる。
- Authentication > URL Configuration の Redirect URLs に本番Webの `/reset-password` のURL、開発用の `http://localhost:8081/reset-password` と `http://127.0.0.1:8081/reset-password` を登録する。開発用URLは開発・検証環境に限定する。サイトURLは所有確認済みの本番HTTPSのWeb URLに設定する。ネイティブアプリは6桁の確認コードを使用し、メールのリンクはサイトURLのWebへ戻る。資格情報が他アプリに渡る可能性があるため、共有環境の許可リストには `sumica://` 等のカスタムスキームや広すぎるワイルドカードを登録しない。既に登録済みの場合は削除する。
- Email OTPの長さは6桁とし、コードの有効期限と送信制限はSupabaseで管理する。
- Supabase標準のメール送信サービスは宛先や送信件数に制限がある。一般利用者への配信には共有環境でCustom SMTP等を設定する。プランによってテンプレート編集にもCustom SMTPが必要になる。

## 確認手順

1. 新しいメールアドレスで登録し、確認メールなしでホームが開くことを確認する。
2. ログアウトし、パスワード再設定のメールを送信する。
3. 再設定リンクを開いてもホームに入らずパスワード設定画面が開くこと、無効なコード、正しいコード、8文字未満、パスワードの不一致、正常な変更を確認する。
4. 変更後に古いパスワードではログインできず、新しいパスワードでログインできることを確認する。

参考資料

- [Supabaseのパスワード認証](https://supabase.com/docs/guides/auth/passwords)
- [メールテンプレート](https://supabase.com/docs/guides/auth/auth-email-templates)
- [認証フローのテスト](https://supabase.com/docs/guides/auth/testing-auth-flows)
