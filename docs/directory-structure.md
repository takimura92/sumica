# ディレクトリ構成

Expo Routerの画面入口を `src/app/`、機能の画面本体とロジックを `src/features/` に置く。

```text
src/
├── app/
│   ├── _layout.tsx          # ルートレイアウト、共通CSSの読み込み
│   ├── (auth)/              # /signin、/signup
│   ├── (tabs)/              # /、/cleaning、/analytics、/settings
│   ├── onboarding/          # 新規登録後の地域設定
│   ├── rooms/               # 部屋登録、テンプレート、部屋詳細、家具配置
│   ├── cleaning/            # 清掃対象詳細、掃除・洗濯記録、清掃履歴
│   ├── environment/         # 環境情報入力
│   ├── risk-assessment/     # 掃除優先順位
│   └── settings/            # アカウント設定、通知設定
├── components/              # 複数機能で使用する画面レイアウト・リンク
└── features/
    ├── auth/
    │   ├── components/      # 認証画面で共有するレイアウト
    │   └── screens/         # ログイン・新規登録
    ├── onboarding/          # 使い方ガイドと操作箇所の案内
    ├── home/
    │   └── screens/         # 2D・3D部屋表示とリスク概要を組み合わせるホーム
    ├── rooms/               # 部屋・家具・窓やドア・テンプレート
    ├── cleaning/            # 清掃対象・掃除や洗濯の記録・履歴
    ├── analytics/           # 清掃履歴・環境推移を組み合わせる分析画面
    ├── environment/         # 室内入力・市区町村・屋外データ
    ├── risk-assessment/     # 評価ルール・評価理由・清掃優先順位
    ├── notifications/       # 清掃リマインド・端末登録
    └── settings/            # アカウント・各種設定画面
supabase/
└── migrations/              # DBスキーマの変更履歴
assets/                      # 画像・アイコンなどの静的ファイル
docs/                        # 製品仕様・設計・開発手順
global.css                   # Tailwind CSSとUniwindの共通エントリー、カラートークン
metro.config.js              # MetroとUniwindの設定
```

- ルートは画面の呼び出し、パラメータの受け渡し、ナビゲーションを担当する。`(auth)` と `(tabs)` はルートグループで、URLには含まれない。
- 画面本体は `features/<機能>/screens/`、機能固有の部品は `features/<機能>/components/` に置く。フック・型・データ取得も担当機能に置き、必要になった時点でディレクトリを追加する。複数機能で再利用するUIは `src/components/`、共通の外部サービス接続は `src/lib/` に置く。
- 部屋の配置データは `rooms`、実施履歴は `cleaning`、環境の測定値は `environment`、評価と優先順位のルールは `risk-assessment` が持つ。ホームと分析は各機能の結果を組み合わせて表示する。
- Edge Functionsを導入する際は `supabase/functions/` に置く。DBの変更は [マイグレーション手順](db-migrations.md) に従う。

## ルートの実装状況

[画面遷移図](system-design.md#画面遷移) に沿って、メインの4タブ、認証、各機能の詳細画面の入口を用意している。

| 画面 | パス |
| --- | --- |
| ログイン、新規登録 | `/signin`、`/signup` |
| ホーム、掃除一覧、分析、設定 | `/`、`/cleaning`、`/analytics`、`/settings` |
| 部屋登録、テンプレート選択 | `/rooms/new`、`/rooms/templates` |
| 部屋詳細・編集、家具配置・編集 | `/rooms/:roomId`、`/rooms/:roomId/furniture` |
| 清掃対象詳細、掃除・洗濯記録 | `/cleaning/:targetId`、`/cleaning/:targetId/record` |
| 清掃履歴 | `/cleaning/history`。対象から開く場合は `targetId` を渡す |
| 環境情報入力 | `/environment/input` |
| 通知一覧 | `/notifications` |
| 掃除優先順位 | `/risk-assessment/priorities` |
| アカウント設定、通知設定、ログアウト | `/settings/account`、`/settings/notifications`、`/settings/signout` |

各機能画面には準備中の表示を置いている。セッションの復元後、未ログイン時はログイン・新規登録、ログイン済みの場合はホームなどのログイン必須画面を利用できる。ログアウトは設定から行う。部屋詳細と清掃対象詳細への一覧からの導線は、実データのIDを取得できる段階で接続する。

## Supabaseのローカル設定

接続を確認する場合は、ルートの [環境変数のひな形](../.env.example) を `.env.local` にコピーし、Supabaseダッシュボードの **Connect** から取得した Project URL と Publishable key を設定する。アプリの `EXPO_PUBLIC_*` には公開キーを使う。設定がない場合は認証画面で利用できない旨を案内する。新規登録のメール確認は無効にし、パスワード再設定にはメールで届く再設定リンクまたは確認コードを使う。共有環境の設定は[認証設定](auth-settings.md)を参照する。

ネイティブのセッションはExpo SecureStoreに保存する。端末の保存上限やストレージエラーで保存に失敗した場合、認証処理側でエラーとして扱う。初期セッションの復元に失敗した場合はログイン・新規登録画面で再試行できる。既に作成済みの開発ビルドでSecureStoreが使えない場合は開発ビルドを作り直す。

## Tailwind CSS

画面とコンポーネントのスタイルは Tailwind CSS v4 を Uniwind 経由で使い、React Nativeコンポーネントの `className` に指定する。条件分岐では完全なクラス名を記述し、家具の座標・回転など実行時に計算する値は `style` で渡す。掃除が必要な対象だけを赤で強調し、それ以外は元の色を保つ。

[Uniwind公式のセットアップガイド](https://docs.uniwind.dev/quickstart)

UIの配色は [カラーパレット](design/color-palette.md) に従う。

## アイコン

画面やタブで使うUIアイコンは `lucide-react-native/icons/<icon-name>` から個別にインポートする。ホームのアイコンには `lucide-react-native/icons/house` を使う。UIアイコンを手描きしたり、SVGのパスを自作したりしない。[Lucide React Native](https://lucide.dev/guide/react-native/advanced/optimizations)

## 開発コマンド

このリポジトリは `pnpm-lock.yaml` を使う。依存関係は `pnpm install`、起動は `pnpm start`、静的チェックは `pnpm lint` と `pnpm typecheck`。Expoで使うパッケージの追加には `pnpm expo install <package>` を使う。
