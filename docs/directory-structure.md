# ディレクトリ構成

Expo Routerの画面入口を `src/app/`、機能の画面本体とロジックを `src/features/` に置く。

```text
src/
├── app/
│   ├── _layout.tsx          # ルートレイアウト、共通CSSの読み込み
│   └── index.tsx            # ホームのルート
└── features/
    ├── auth/                # ログイン・新規登録
    ├── home/                # 2D部屋表示とリスク概要を組み合わせるホーム
    ├── rooms/               # 部屋・家具・窓やドア・テンプレート
    ├── cleaning/            # 清掃対象・掃除や洗濯の記録・履歴
    ├── environment/         # 室内入力・住所・屋外データ
    ├── risk-assessment/     # 評価ルール・評価理由・清掃優先順位
    ├── notifications/       # 清掃リマインド・端末登録
    └── settings/            # アカウント・各種設定画面
supabase/
└── migrations/              # DBスキーマの変更履歴
assets/                      # 画像・アイコンなどの静的ファイル
docs/                        # 製品仕様・設計・開発手順
global.css                   # Tailwind CSSとUniwindの共通エントリー
metro.config.js              # MetroとUniwindの設定
```

- ルートは画面の組み立て、パラメータの受け渡し、ナビゲーションを担当する。認証ルートやタブは、画面を実装する段階で [画面遷移図](system-design.md#画面遷移) に沿って追加する。
- コンポーネント、フック、型、データ取得は担当機能の近くに置く。複数機能で実際に再利用するUIは `src/components/`、共通の外部サービス接続は `src/lib/` に置く。
- 部屋の配置データは `rooms`、実施履歴は `cleaning`、評価と優先順位のルールは `risk-assessment` が持つ。ホームは各機能の結果を表示する。
- Edge Functionsを導入する際は `supabase/functions/` に置く。DBの変更は [マイグレーション手順](db-migrations.md) に従う。

## Tailwind CSS

画面とコンポーネントのスタイルは Tailwind CSS v4 を Uniwind 経由で使い、React Nativeコンポーネントの `className` に指定する。条件分岐では完全なクラス名を記述し、家具の座標・回転など実行時に計算する値は `style` で渡す。掃除が必要な対象だけを赤で強調し、それ以外は元の色を保つ。

[Uniwind公式のセットアップガイド](https://docs.uniwind.dev/quickstart)

## 開発コマンド

このリポジトリは `pnpm-lock.yaml` を使う。依存関係は `pnpm install`、起動は `pnpm start`、静的チェックは `pnpm lint` と `pnpm typecheck`。Expoで使うパッケージの追加には `pnpm expo install <package>` を使う。
