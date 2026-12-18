# DBマイグレーション手順（Supabase）

## 原則

- スキーマ変更は `supabase/migrations/*.sql` に残す。共有環境のTable EditorやSQL Editorで直接変更する運用は避ける。
- 適用済みのマイグレーションを修正する場合は、新しいマイグレーションを追加する。設計変更は [データ設計](data-model.md) にも同じPRで反映する。
- クライアントに公開するテーブルを作る場合は、同じ変更でRLSと必要な操作のポリシーを定義する。履歴や評価理由は親をたどって所有者を確認する。

## ローカル作業

1. 作業ブランチを作成する。Supabase CLIとDocker互換のコンテナ実行環境を用意する。初回に `supabase/config.toml` がなければプロジェクトルートで `supabase init` を実行する。
2. `supabase start` でローカル環境を起動する。
3. `supabase migration new create_cleaning_targets` のように目的が分かる名前でファイルを作る。
4. DDL、外部キーと削除時の挙動、必要なインデックス、RLSとポリシーを書く。既存データに制約を追加する場合は、バックフィルと制約の適用順を決める。
5. 接続先を確認して `supabase db reset --local` を実行する。ローカルDBのデータはリセットされる。
6. 匿名・所有者本人・別ユーザーで、対象となる読み書きを検証する。清掃履歴や評価理由など間接的に所有される行も確認する。リセットとは別に、既存行がある状態での変更も確認する。
7. DB型生成を導入済みの場合は型を再生成する。SQL、設計書、検証結果、問題時の修正または復旧方針を同じPRに載せる。

## PRチェック

- [ ] ファイル名から変更目的が分かり、[データ設計](data-model.md) と一致している。
- [ ] 既存データ、外部キーの削除時の挙動、失敗時の修正または復旧方針を確認した。
- [ ] `supabase db reset --local` で再構築できた。
- [ ] 匿名・所有者本人・別ユーザーでRLSを確認した。

## リモート反映

Preview・Productionへの反映経路は環境構築時に決める。適用前に対象のプロジェクトと差分を確認し、同じマイグレーションをローカルまたはPreviewで検証する。共有環境に緊急修正を行った場合は、変更内容と実施時刻を記録し、同等のSQLと設計変更をリポジトリへ反映する。マイグレーション履歴と実スキーマを突き合わせてから通常の適用を再開する。

[Supabase公式のマイグレーションガイド](https://supabase.com/docs/guides/local-development/database-migrations)

### 家具の重なり順を先行反映した環境の履歴調整

`20261218120000` 適用済みで `20261216110000` が未適用の環境だけが対象。通常の新規構築では不要。古い4引数版RPCを単独で適用すると、重なり順を保存しないまま成功を返すため、履歴調整前に `db push --include-all` を実行しない。

1. `supabase migration list --linked` と実スキーマを照合する。`furniture.stack_order` が存在し、`furniture_catalog_active_type_unique` がなく、4引数版RPCに後続の変更がないことを確認する。異なる場合は中断する。
2. `node scripts/reconcile-furniture-stack-order.mjs` が出力したSQLを確認し、対象DBで全体を一括実行する。古いマイグレーションと重なり順対応版RPCの再定義を同じトランザクションで実行し、既存順位の初期化は行わない。失敗時はロールバックし、履歴を変更しない。
3. インデックス、4引数版RPCの定義・実行権限、既存家具の並べ替えと新規追加後の再読み込みを確認する。成功後に限り `supabase migration repair 20261216110000 --status applied --linked` で履歴を合わせる。SQL成功後に履歴調整だけが失敗した場合は、実スキーマを再確認して履歴調整だけを再試行する。
4. `supabase db push --include-all --dry-run` で両バージョンが対象外になったことを確認し、残る変更は個別にレビューする。すでに旧RPCで受理された順序は復元できないため、該当する家具は再度並べ替えて保存する。

### 枕の清掃対象マイグレーションのトランザクション実行

`20261218090000_get_or_create_pillow.sql` が `LOCK TABLE can only be used in transaction blocks` で停止した場合は、履歴と実スキーマを確認する。枕用インデックスとRPCが未作成であることを確認し、次のバックアップと元のSQL全体を同じ `begin;` と `commit;` の間で一括実行する。清掃対象・履歴をロックして保持し、バックアップの件数を確認してから元のSQLを実行する。成功後にインデックス・RPC・実行権限を確認し、`supabase migration repair 20261218090000 --status applied --linked` で履歴を合わせる。続けて `supabase db push --include-all --dry-run` で残りを確認する。

バックアップ例（実行先を確認済みの管理者用。バックアップ名は環境ごとに一意にする）。

```sql
begin;
lock table public.cleaning_targets, public.maintenance_logs in share row exclusive mode;
create table sumica_private.pillow_targets_before_20261218090000 as
select * from public.cleaning_targets where target_type = 'individual'
  and name in ('枕', 'まくら', '枕カバー', 'まくらカバー');
create table sumica_private.pillow_logs_before_20261218090000 as
select l.id, l.cleaning_target_id from public.maintenance_logs l
join sumica_private.pillow_targets_before_20261218090000 t on t.id = l.cleaning_target_id;
revoke all on sumica_private.pillow_targets_before_20261218090000,
  sumica_private.pillow_logs_before_20261218090000 from public, anon, authenticated;
-- 件数と対応を確認後、元のマイグレーションSQLをここで実行して commit する。
```

復旧が必要な場合は、更新を停止した状態で保存した履歴IDと元の清掃対象IDを照合し、該当する履歴だけを元の対象へ戻す。対象の有効状態と一意制約も復旧計画に含め、移行後に追加された履歴を上書きしない。適用済みでバックアップが存在しない環境は、移行前バックアップを確認する。

## 初期スキーマの適用

ローカルで未使用の環境を用意し、プロジェクトルートで次を実行する。確認メール用の `[local_smtp]` 設定に対応する Supabase CLI v2.108.0 以降を使い、`supabase --version` で確認する。CLI 2.x のバージョンを固定する場合は、各コマンドの `supabase` を `npx --yes supabase@2.108.0` に置き換える。シードは無効で、マイグレーションから空のスキーマを構築する。

```sh
supabase start
supabase migration list --local
```

ローカルのデータを消去できることを確認済みの使い捨て環境で、初期構築を再検証する場合は `supabase db reset --local` を実行する。

ホスト環境への初回反映は、対象プロジェクトの `public` に既存アプリテーブルがなく、Authユーザーも未登録であることを確認してから行う。既存テーブルやAuthユーザーがある場合は、実スキーマと履歴の照合・プロフィールのバックフィルが必要になる。

プロジェクトを作成済みなら、そのプロジェクトの参照IDを使う。`supabase link` はCLIの接続先を設定し、`supabase db push --dry-run` は適用予定を表示する。最後の `supabase db push` でホストDBに変更が入る。アプリからの接続設定は別途行う。

```sh
supabase login
supabase link --project-ref <project-ref>
supabase migration list --linked
supabase db push --dry-run
supabase db push
```

適用後は新規Authユーザーのプロフィール生成、認証済みユーザー間のデータ分離、共有データの参照権限を確認する。

## 外周の頂点数上限の適用

`20261126090000_limit_shape_vertices.sql` は部屋とテンプレートの外周を4〜50頂点に制限する。適用時に両テーブルのCHECK制約を再作成し、既存行も検証する。違反があればマイグレーションは失敗する。適用前に対象DBで以下を確認し、該当する行があれば形状と配置を確認したうえで外周を修正してから再実行する。

```sql
select 'rooms' as source_table, id, jsonb_array_length(shape_vertices) as vertex_count
from public.rooms
where jsonb_array_length(shape_vertices) > 50
union all
select 'room_templates', id, jsonb_array_length(shape_vertices)
from public.room_templates
where jsonb_array_length(shape_vertices) > 50;
```

## テンプレート登録の要求ID

`20261218150000` は共有DBで適用済みの通知マイグレーションに割り当てる。部屋テンプレートの初回登録・旧列からの移行は `20261219100000_protect_template_room_requests.sql` に集約する。このSQLが部屋テーブルをロックし、旧列の移行からRPCの置換・旧列の削除までを同じトランザクションで実行する。旧版で書き換えられた要求IDの正当性は移行時に復元できないため、旧版を適用済みの場合は適用前にバックアップと既存の対応関係を確認する。

### 通知との番号重複の解消

旧バージョン `20261218150000` が通知またはテンプレートのどちらかとして記録された環境がある。両方の機能を含む新規環境では通知の元SQLとテンプレートの `20261219100000` を順に適用する。既存環境では `20261219110000_reconcile_notification_migration.sql` が通知列の存在を検証し、テンプレート側の旧バージョンしか適用されていない場合に通知の基盤を作成する。適用前に履歴の name、実スキーマ、バックアップを確認する。履歴の手動変更や再適用は、実スキーマの照合を行ってから判断する。
