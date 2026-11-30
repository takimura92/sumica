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
- `develop` 宛てのPRは、Ready状態で最新コミットのCodeRabbitレビューが完了し、CIが成功したらマージできる。PR作成者が `takimura92` 以外の場合は、`takimura92` が指摘を確認し、最新コミットを **Approve** する。追加push後は新しいレビューと、メンバーのPRなら所有者の再承認を待つ。承認結果は `sumica/owner-approval` で確認する。指摘を残すかどうかは所有者が判断する。
- MVPが完成したら `develop` から `main` へのリリースPRを作る。`main` の承認ルールはリリース時に決める。
- 自動レビューが開始しない場合や全差分を再確認したい場合は、PRに `@coderabbitai full review` とコメントする。

## CodeRabbitの導入

1. リポジトリ所有者がCodeRabbitにGitHubでログインし、`Only select repositories` で `takimura92/sumica` を選んでGitHub Appをインストールする。[GitHub連携手順](https://docs.coderabbit.ai/platforms/github-com)
2. テストPRを作る前に、[CodeRabbit設定](../.coderabbit.yaml)、[承認イベントを受け取るワークフロー](../.github/workflows/pr-approvals.yml)、[承認ステータスを更新するワークフロー](../.github/workflows/owner-approval-status.yml) を既定ブランチの `develop` に反映する。個人所有のリポジトリでは既定でリポジトリ所有者を承認者にする。Organization所有の場合や別の担当者を指定する場合は、**Settings → Secrets and variables → Actions → Variables** に `PR_APPROVAL_OWNER` を作成してGitHubユーザー名を入力し、必要に応じて [CODEOWNERS](../.github/CODEOWNERS) の担当者も更新する。
3. 所有者とメンバーがテストPRを作り、下記の手順でチェックの結果を確認する。CodeRabbitの過去の **Request changes** がマージを止めている場合は、所有者が該当レビューを **Dismiss review** で取り消す。[自動承認を無効にした場合の挙動](https://docs.coderabbit.ai/pr-reviews/automatic-approvals#turn-off-automatic-approvals)
4. **Settings → Rules → Rulesets → New ruleset → New branch ruleset** で、対象を `develop`、状態を **Active** にする。**Require a pull request before merging** を有効にし、**Required approvals** は **0** にする。最新pushに対するGitHub標準の承認要件と **Require conversation resolution before merging** はオフにする。このルールセットにはバイパスを追加しない。
5. 同じルールセットで **Require status checks to pass before merging** を有効にし、次のチェックを追加する。チェックが一覧に出るよう、先にテストPRで実行する。[GitHubのルールセット設定](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository)

   | チェック | 提供元 |
   | --- | --- |
   | `sumica/owner-approval` | GitHub Actions |
   | `Lint and typecheck` | GitHub Actions |
   | `Branch, title, and commits` | GitHub Actions |
   | `CodeRabbit` | CodeRabbit |

6. 承認チェックやCIの定義を保護するため、`develop` に別のルールセットを作り、[CODEOWNERS](../.github/CODEOWNERS) の承認を必須にする。標準の承認数は0にする。管理者が `takimura92` のみの場合、このルールセットに限り管理者に **For pull requests only** のバイパスを付ける。所有者自身が設定変更PRを出す場合も、手順4・5の必須チェックは適用される。

公開リポジトリではGitHub Freeでルールセットを利用できる。非公開リポジトリでは個人所有ならGitHub Pro、Organization所有ならGitHub TeamまたはEnterprise Cloudが必要。CodeRabbitでPRレビューを利用できるプランも確認する。[GitHubの利用条件](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets) · [CodeRabbitのプラン](https://docs.coderabbit.ai/management/plans)

### マージ条件の確認

既存リポジトリで `Required PR approvals` から切り替える場合は、まず [新ワークフロー](../.github/workflows/owner-approval-status.yml) を既定ブランチへマージする。次にテストPRで、承認前に `sumica/owner-approval` が待機、承認後に成功へ変わることを確認する。必要に応じて Actions の **Owner approval status** から PR 番号を指定して再判定できる。最後に `develop` の Ruleset で、必須チェック名を `Required PR approvals` から `sumica/owner-approval` に置き換え、提供元は GitHub Actions を選ぶ。他の必須チェックは引き続き指定する。

既存の `PR approvals` ワークフローの実行完了が、新しいステータスの更新を起動する。新ワークフローは GitHub API で最新の承認を調べ、コミットごとに同じステータス名を更新する。切り替え後のマージ判定は `sumica/owner-approval` で確認する。

自動実行と手動実行は、対象のコミットSHAごとに判定と投稿を直列化する。同じSHAを使う未クローズの `develop` 宛てPRが複数ある場合は、各PRが個別に承認条件を満たすまで、共通のステータスを承認待ちにする。成功を報告する直前に、対象PRと承認結果を再確認する。PRを閉じたときやマージ先を変更したときも再判定する。GitHub Actionsによる再判定はイベント後に行われるため、表示が更新されるまで時間差がある。

- 所有者のReady PRで、指摘が残っていても最新コミットのCodeRabbitチェックが `Finished`（`Review completed`）になり、CIと承認チェックが成功すればマージ可能になることを確認する。
- メンバーのReady PRで、CodeRabbitとCIの完了後も所有者の承認が付くまでマージできないことを確認する。他のメンバーのApproveでは通過せず、所有者が最新コミットをApproveすると通過する。
- 追加pushで古い承認が使えなくなること、所有者の承認を取り消すと再実行されたチェックが失敗すること、Draft PRがマージできないことを確認する。承認の取り消しや変更要求からチェック結果が更新されるまでは時間差があるため、その間はマージを待つ。
- CodeRabbitチェックは、レビュー中、エラー、キャンセル、未報告の場合にマージを止める。GitHub上ではスキップや利用上限も必須チェックを通過するため、最新コミットの結果を開いて `Review completed` を確認する。レビューが実行されていなければマージせず、`@coderabbitai full review` で再依頼する。チェックの成功だけで全ファイルのレビュー完了を保証することはできない。[CodeRabbitチェックの仕様](https://docs.coderabbit.ai/pr-reviews/status-check)

切り替え後に新しい必須チェックが報告されない場合は、Actionsの **Owner approval status** のログと対象PRの最新コミットを確認する。切り替え前に旧チェックが複数失敗してマージが止まった場合は、承認後に失敗した実行を再実行する。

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
