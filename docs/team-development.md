# チーム開発ルール

## ブランチ

- `main` は常にデプロイ可能に保ち、原則として直接 push しない。日常の作業は既定ブランチの `develop` から短命ブランチを作り、`develop` 宛てにPRを出す。
- 1ブランチ・1PRは1つの目的に絞る。
- 形式は `<type>/<kebab-case>` とする。説明部分は英小文字・数字を単一のハイフンで区切る。
- `type` は `feature`、`fix`、`docs`、`chore`、`refactor`、`test`、`style`、`perf` のいずれかとする。
- 例は `feature/add-cleaning-target`、`fix/room-layout-offset`、`docs/update-data-model`。

## コミットメッセージ

件名は `type: 日本語で変更内容を一文` の形式にする。例は `add: 清掃対象の登録機能を追加`、`fix: 部屋の配置がずれる不具合を修正`、`docs: データ設計にRLS方針を追記`。

| type | 用途 |
| --- | --- |
| `add` | 新機能・新規ファイルの追加 |
| `fix` | 不具合修正 |
| `refactor` | 挙動を変えない構造改善 |
| `test` | テスト追加・修正 |
| `docs` | 文書だけの変更 |
| `style` | 見た目・スタイル中心の変更 |
| `perf` | パフォーマンス改善 |
| `chore` | 設定、依存、補助作業 |

本文が必要な場合は、変更理由、影響範囲、移行上の注意を書く。生成ツール名など、変更内容と無関係な trailer は付けない。

## Pull Request

- タイトルはコミット件名と同じ形式にする。GitHubのPR作成画面では、[PRテンプレート](../.github/pull_request_template.md) が既定ブランチに入った後に本文へ自動挿入される。見出しを残し、必須欄で該当しない項目には「なし」と記載する。
- 未完成の共有はDraft PRにし、レビュー可能になったらReadyへ変更する。
- UI変更には画像または動画を添える。DB変更にはマイグレーション、RLS確認結果、設計書の更新を含める。[DBマイグレーション手順](db-migrations.md)
- `develop` 宛てのPRでは、最新コミットに対するCodeRabbitの承認を必須とする。PR作成者が `takimura92` 以外の場合は、`takimura92` の承認も必要とする。指摘への対応とCIの成功を確認してからマージする。
- MVPが完成したら `develop` から `main` へのリリースPRを作る。`main` の承認ルールはリリース時に決める。
- 自動レビューが開始しない場合や全差分を再確認したい場合は、PRに `@coderabbitai full review` とコメントする。

## CodeRabbitの導入

1. リポジトリ所有者がCodeRabbitにGitHubでログインし、`Only select repositories` で `takimura92/sumica` を選んでGitHub Appをインストールする。[GitHub連携手順](https://docs.coderabbit.ai/platforms/github-com)
2. [CodeRabbit設定](../.coderabbit.yaml) と [承認チェック](../.github/workflows/pr-approvals.yml) を `develop` に反映する。CodeRabbitの自動承認にはEssentials以上が必要。[自動承認の仕様](https://docs.coderabbit.ai/pr-reviews/automatic-approvals)
3. GitHubの **Settings → Rules → Rulesets** で、`develop` 用にコードオーナー承認を必須にするルールセットを有効にする。[CODEOWNERS](../.github/CODEOWNERS) はGitHub ActionsとCodeRabbitの設定変更を対象とする。管理者が `takimura92` のみであることを確認し、このルールセットに限り管理者のバイパスを **For pull requests only** にする。[GitHubのルールセット設定](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository)
4. メンバーと所有者がそれぞれReady状態のテストPRを作り、必要な承認がそろうと `Required PR approvals` が成功することを確認する。追加pushと同じコミットへの承認取り消しの後にチェックが再実行され、必要な承認が欠けた状態では失敗することも確認する。承認取り消し後は新しいチェック結果が出るまでマージを待つ。
5. テスト後、`develop` のPRとCIを必須にするルールセットに `Required PR approvals`（提供元はGitHub Actions）を追加する。GitHub標準の必須承認数は1件にし、新しいコミットが追加されたら古い承認を取り消す設定を有効にする。このルールセットにバイパスを設定しない。

新しい必須チェックが実行されずマージが止まった場合は、管理者が `Required PR approvals` の必須指定だけを一時的に解除する。復旧中は既存のCIとコードオーナー承認を適用し、PR上で必要な承認を確認する。原因を解消してテストPRで再確認した後、必須指定に戻す。

## レビュー観点

- 要件と受け入れ条件を満たしているか。
- Expo Routerの画面、機能モジュール、Supabaseの責務が適切か。認可がRLSやサーバー側で強制されているか。
- エラー、空状態、読み込み中、再試行を考慮しているか。
- キーボード操作、フォーカス、コントラスト、動きへの配慮があるか。
- 秘密値、個人情報、画像の権利情報を適切に扱っているか。
- マイグレーションとデータ設計が一致しているか。

## Push前の確認

```bash
corepack pnpm lint
corepack pnpm typecheck
```

- 初回に `node scripts/setup-hooks.mjs` を実行すると、このクローンの `core.hooksPath` が `.githooks` になる。
- pre-commitフックと [CI](../.github/workflows/ci.yml) は同じ2コマンドを実行する。チェックを追加したら両方を更新する。
- commit-msgフックは件名の形式と既知のAIツール名を含む trailer を検証する。[PR検証](../.github/workflows/pr-validation.yml) はブランチ名、PRタイトル、PRに含まれるマージコミット以外のコミットを検証する。
- `--no-verify` は緊急時に限り、PR本文に理由を書く。GitHub Actionsの検証は引き続き実行される。
- GitHubでCIの成功をマージの必須条件にする場合は、対象ブランチのルールセットで `Branch, title, and commits` と `Lint and typecheck` を必須ステータスチェックに設定する。

## 秘密情報と依存関係

- secret、token、password、Supabaseの service role key をコミットしない。`.env.example` には変数名と説明だけを置く。
- `EXPO_PUBLIC_*` はアプリの利用者から見える前提で扱う。
- lockfileをコミットする。依存追加や大型更新の理由とライセンス上の注意をPRに記載する。

## 禁止事項

- 共有Supabase環境のスキーマをマイグレーションなしで直接変更する。
- lintや型エラーを理由なく無効化する。
- 無関係なPRで他者の変更を巻き戻す。
- 公開する権利を確認できない画像を共有する。
- 認可をクライアントUIの非表示だけで済ませる。
