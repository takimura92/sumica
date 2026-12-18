# データ設計

`public` の18テーブルを [初期マイグレーション](../supabase/migrations/20261125090000_initial_schema.sql) で定義する。`AUTH_USERS` は既存の Supabase Auth テーブルへの参照を表す。複合キーの組は各テーブルの説明を参照する。

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : "Authユーザーのプロフィール"
    AUTH_USERS {
        uuid id PK
    }
    %% ユーザー・地域管理
    PROFILES ||--o| USER_LOCATIONS : "地域を設定する"
    REGIONS ||--o{ USER_LOCATIONS : "地域情報を提供する"

    %% 部屋・家具管理
    PROFILES ||--o{ ROOMS : "部屋を所有する"
    ROOMS ||--o{ FURNITURE : "家具を配置する"
    ROOMS ||--o{ ROOM_STRUCTURES : "構造物を持つ"
    FURNITURE_CATALOG ||--o{ FURNITURE : "家具属性を提供する"

    %% 清掃管理
    ROOMS ||--o{ CLEANING_TARGETS : "清掃対象を持つ"
    FURNITURE o|--o{ CLEANING_TARGETS : "清掃対象に紐付く"
    CLEANING_TARGETS ||--o{ MAINTENANCE_LOGS : "清掃履歴を持つ"

    %% 環境データ管理
    ROOMS o|--o{ ENVIRONMENT_READINGS : "室内環境を記録する"
    REGIONS o|--o{ ENVIRONMENT_READINGS : "屋外環境を記録する"

    %% リスク評価
    ROOMS ||--o{ RISK_ASSESSMENTS : "リスク評価を持つ"
    CLEANING_TARGETS o|--o{ RISK_ASSESSMENTS : "個別評価を持つ"
    RISK_ASSESSMENTS ||--o{ RISK_FACTORS : "評価要因を持つ"

    %% テンプレート管理
    ROOM_TEMPLATES ||--o{ TEMPLATE_FURNITURE : "初期家具を持つ"
    ROOM_TEMPLATES ||--o{ TEMPLATE_STRUCTURES : "初期構造物を持つ"
    FURNITURE_CATALOG ||--o{ TEMPLATE_FURNITURE : "家具属性を提供する"

    %% 通知管理
    PROFILES ||--o{ NOTIFICATION_SETTINGS : "通知を設定する"
    PROFILES ||--o{ PUSH_TOKENS : "通知先端末を持つ"
    PROFILES ||--o{ NOTIFICATIONS : "通知を受け取る"
    CLEANING_TARGETS o|--o{ NOTIFICATION_SETTINGS : "通知対象となる"
    CLEANING_TARGETS o|--o{ NOTIFICATIONS : "通知に紐付く"
    NOTIFICATION_SETTINGS ||--o{ NOTIFICATIONS : "通知を生成する"

    %% テーブル定義
    PROFILES {
        uuid id PK,FK
        timestamptz created_at
    }

    REGIONS {
        uuid id PK
        text municipality_code UK
        text prefecture
        text municipality
        double_precision latitude
        double_precision longitude
        timestamptz created_at
        timestamptz updated_at
    }

    USER_LOCATIONS {
        uuid id PK
        uuid profile_id FK,UK
        uuid region_id FK
        timestamptz created_at
        timestamptz updated_at
    }

    ROOMS {
        uuid id PK
        uuid profile_id FK
        text name
        text room_type
        double_precision area_tatami
        jsonb shape_vertices
        text floor_material
        boolean layout_enabled
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    FURNITURE_CATALOG {
        uuid id PK
        text name
        text furniture_type
        text material
        text bottom_clearance_type
        double_precision default_width
        double_precision default_depth
        text image_asset_path
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    FURNITURE {
        integer stack_order
        uuid id PK,UK "複合UNIQUE"
        uuid room_id FK,UK "複合UNIQUE"
        uuid catalog_id FK
        text color
        text name
        double_precision x
        double_precision y
        double_precision width
        double_precision depth
        double_precision rotation
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    ROOM_STRUCTURES {
        uuid id PK
        uuid room_id FK
        text structure_type
        double_precision x
        double_precision y
        double_precision width
        double_precision depth
        double_precision rotation
        timestamptz created_at
        timestamptz updated_at
    }

    CLEANING_TARGETS {
        uuid id PK,UK "複合UNIQUE"
        uuid room_id FK,UK "複合UNIQUE"
        uuid furniture_id FK
        text target_type
        boolean is_room_default
        text name
        text default_activity_type
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    MAINTENANCE_LOGS {
        uuid id PK
        uuid cleaning_target_id FK
        text activity_type
        timestamptz performed_at
        text note
        timestamptz created_at
        timestamptz updated_at
    }

    ENVIRONMENT_READINGS {
        uuid id PK
        uuid room_id FK
        uuid region_id FK
        text environment_type
        double_precision temperature
        double_precision humidity
        text source
        timestamptz measured_at
        timestamptz created_at
    }

    RISK_ASSESSMENTS {
        uuid id PK
        uuid room_id FK
        uuid cleaning_target_id FK
        text assessment_scope
        text assessment_type
        double_precision score
        double_precision growth_score
        double_precision cleaning_score
        double_precision material_score
        double_precision placement_score
        text risk_level
        text algorithm_version
        timestamptz assessed_at
        timestamptz created_at
    }

    RISK_FACTORS {
        uuid id PK
        uuid risk_assessment_id FK
        text factor_code
        text title
        text description
        double_precision score_contribution
        timestamptz created_at
    }

    ROOM_TEMPLATES {
        uuid id PK
        text name
        text room_type
        double_precision area_tatami
        jsonb shape_vertices
        text floor_material
        timestamptz created_at
        timestamptz updated_at
    }

    TEMPLATE_FURNITURE {
        uuid id PK
        uuid template_id FK
        uuid catalog_id FK
        double_precision x
        double_precision y
        double_precision width
        double_precision depth
        double_precision rotation
        timestamptz created_at
        timestamptz updated_at
    }

    TEMPLATE_STRUCTURES {
        uuid id PK
        uuid template_id FK
        text structure_type
        double_precision x
        double_precision y
        double_precision width
        double_precision depth
        double_precision rotation
        timestamptz created_at
        timestamptz updated_at
    }

    NOTIFICATION_SETTINGS {
        uuid id PK,UK "複合UNIQUE"
        uuid profile_id FK,UK "複合UNIQUE"
        uuid cleaning_target_id FK
        text notification_type
        boolean enabled
        text frequency
        time notify_at
        timestamptz created_at
        timestamptz updated_at
    }

    PUSH_TOKENS {
        uuid id PK
        uuid profile_id FK
        text expo_push_token UK
        text device_name
        timestamptz created_at
        timestamptz updated_at
    }

    NOTIFICATIONS {
        uuid id PK
        uuid profile_id FK
        uuid notification_setting_id FK
        uuid cleaning_target_id FK
        text notification_type
        text title
        text body
        text status
        timestamptz scheduled_at
        timestamptz sent_at
        timestamptz created_at
        timestamptz updated_at
    }
```

## テーブル定義

`double precision` は倍精度浮動小数点。PKはUUID、`profiles.id` 以外は `gen_random_uuid()` を既定値とする。各日時は `timestamptz`、通知時刻だけはタイムゾーンなしの `time` とする。

### `profiles`

ユーザーの基本情報。 Authの新規登録後にDBトリガーで作成する。アカウントの削除に追従する。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、FK → `auth.users.id`（CASCADE） | 不可 | Supabase AuthユーザーのID |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |

### `regions`

市区町村単位の地域マスター。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `municipality_code` | `text` | UNIQUE | 不可 | 市区町村コード |
| `prefecture` | `text` | ― | 不可 | 都道府県名 |
| `municipality` | `text` | ― | 不可 | 市区町村名 |
| `latitude` | `double precision` | −90〜90 | 不可 | 市区町村の代表緯度 |
| `longitude` | `double precision` | −180〜180 | 不可 | 市区町村の代表経度 |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |

### `user_locations`

ユーザーが設定した地域。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `profile_id` | `uuid` | UNIQUE、FK → `profiles.id`（CASCADE） | 不可 | 所有者のプロフィール |
| `region_id` | `uuid` | FK → `regions.id`（NO ACTION） | 不可 | 市区町村マスター |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |

### `rooms`

ユーザーの部屋・間取り情報。 2Dを有効にする場合は頂点配列が必須。部屋の実寸やテンプレートIDは保存しない。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `profile_id` | `uuid` | FK → `profiles.id`（CASCADE） | 不可 | 所有者のプロフィール |
| `name` | `text` | ― | 不可 | 表示名 |
| `room_type` | `text` | ― | 不可 | 部屋の種類 |
| `area_tatami` | `double precision` | 正の有限値 | 可 | 任意の畳数 |
| `shape_vertices` | `jsonb` | ― | 可 | 時計回りの外周頂点 |
| `floor_material` | `text` | ― | 可 | 床材。部屋の設定から任意に選択し、未設定時はNULL |
| `layout_enabled` | `boolean` | DEFAULT `false` | 不可 | 2D間取りの表示可否 |
| `furniture_configured_at` | `timestamptz` | ― | 可 | 家具配置を最後に確定した日時。家具が0件の確定も記録する |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |
| `deleted_at` | `timestamptz` | ― | 可 | 論理削除日時。未削除時はNULL |

テンプレートからの新規登録は `create_template_room_for_owner` から `create_template_room` を呼び出し、部屋・家具・基本清掃対象・要求IDの対応を1トランザクションで保存する。要求IDと部屋の対応はアプリクライアントから書き換えできない `sumica_private.template_room_requests` に保存する。同じ所有者と要求IDで再試行した場合は既存の部屋IDを返し、家具・清掃対象を追加し直さない。間取りなしの場合は家具保存を実行しない。アプリは送信前に所有者別の要求内容とIDを端末に保存し、結果未確認の登録を再開する。Webでは要求IDごとに保存し、別のタブの要求を上書き・削除しない。ネイティブでは所有者ごとの保留データの読み書きを直列化する。保留データを確認できない場合も、そのデータを保持したまま通常の部屋登録を選択できる。

### `furniture_catalog`

家具の共通属性を管理するマスター。 隙間の分類は順に床面に密着、狭く掃除しにくい、十分に空いて掃除しやすい、適用外を表す。NULLは構造不明。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `name` | `text` | ― | 不可 | 表示名 |
| `furniture_type` | `text` | 有効な行で一意 | 不可 | 家具の種類。無効化した過去の行は参照を維持する |
| `material` | `text` | ― | 可 | 標準的な材質 |
| `bottom_clearance_type` | `text` | `closed` / `limited` / `accessible` / `not_applicable` | 可 | 家具下の構造的な隙間 |
| `default_width` | `double precision` | 正の有限値 | 不可 | 追加時の2D初期横幅 |
| `default_depth` | `double precision` | 正の有限値 | 不可 | 追加時の2D初期奥行き |
| `image_asset_path` | `text` | ― | 不可 | 2D画像アセットのパス |
| `is_active` | `boolean` | DEFAULT `true` | 不可 | 家具選択画面への表示可否 |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |

### `furniture`

ユーザーが配置した家具。 `(id, room_id)` は複合UNIQUE。追加時にマスターの初期サイズをコピーし、配置編集ではIDを維持する。

`save_furniture_layout` は部屋の更新日時を照合し、家具配置の追加・更新・論理削除と設定完了を同じトランザクションで確定する。削除した家具に紐づく清掃対象は無効化し、履歴は残す。色対応版では削除した家具のIDを `p_removed_ids` に渡し、一覧に表示できない家具を保持する。

色対応版では、同時に追加した家具の重なり順を保つため、新規行の作成日時に挿入時の `clock_timestamp()` と、部屋内の最新の作成日時に1マイクロ秒を加えた値のうち、遅い方を使う。既存の家具の作成日時は変更しない。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `room_id` | `uuid` | FK → `rooms.id`（CASCADE） | 不可 | 対象の部屋 |
| `catalog_id` | `uuid` | FK → `furniture_catalog.id`（NO ACTION） | 不可 | 家具の共通属性 |
| `stack_order` | `integer` | 0以上 | 可 | 部屋内の重なり順。0が一番下。旧版で追加したNULLの家具は上に表示する |
| `color` | `text` | 家具カタログの色キー | 可 | 家具ごとの表示色。NULLは種類ごとの初期色 |
| `name` | `text` | ― | 不可 | 表示名 |
| `x` | `double precision` | 有限値 | 不可 | 中心点のX仮想座標。右方向が正 |
| `y` | `double precision` | 有限値 | 不可 | 中心点のY仮想座標。下方向が正 |
| `width` | `double precision` | 正の有限値 | 不可 | 2D表示上の横幅 |
| `depth` | `double precision` | 正の有限値 | 不可 | 2D表示上の奥行き |
| `rotation` | `double precision` | DEFAULT `0`、0以上360未満 | 不可 | 時計回りの回転角度 |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |
| `deleted_at` | `timestamptz` | ― | 可 | 論理削除日時。未削除時はNULL |

旧版向けの3引数と現行の4引数の配置保存RPCは、新規配置時に家具の種類から有効なマスターを選ぶ。旧版が扱える種類はベッド・デスク・ソファに限る。同じ種類のマスターを入れ替えた場合、新規配置には後継行を使い、配置済みの家具は元のマスターへの参照を保持したまま編集できる。移行時はラグを下にした従来の順を維持する。以降は `stack_order` の昇順で描画し、同順位は作成日時、IDの順に並べる。4引数版は配置と同時に順番を保存し、旧版からの更新では既存の順番を維持する。

家具カタログの拡張に対応したクライアントを使用してから、新しい家具を配置する。拡張前のクライアントでは新しい種類が間取りに表示されない。外周を変更するときに新しい種類の家具がはみ出す場合は、対応版で配置を調整してから外周を保存する。清掃記録は清掃一覧から引き続き利用できる。

### `room_structures`

窓・ドアなどの構造物。 壁の外周は部屋の頂点で管理する。

手動の部屋設定では `structure_type` に `window` または `door` を使う。壁上の中心点と幅を保存し、水平の壁は `rotation = 0`、垂直の壁は `rotation = 90` とする。画面では外周から壁を特定する。

`save_room_layout` は `rooms` と窓・ドアを1トランザクションで保存する。床材を受け取るオーバーロードは同じトランザクション内で `rooms.floor_material` も更新する。既存の構造物のIDを維持し、編集時は読み込み時の `rooms.updated_at` と照合する。実行権限は `authenticated` に付与し、呼び出し元の権限と既存の所有者RLSを適用する。

部屋の形状が変わった場合は、同じトランザクションで家具を論理削除し、関連する清掃対象を無効化して `furniture_configured_at` をクリアする。清掃履歴は保持する。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `room_id` | `uuid` | FK → `rooms.id`（CASCADE） | 不可 | 対象の部屋 |
| `structure_type` | `text` | ― | 不可 | 窓・ドアなどの種類 |
| `x` | `double precision` | 有限値 | 不可 | 中心点のX仮想座標。右方向が正 |
| `y` | `double precision` | 有限値 | 不可 | 中心点のY仮想座標。下方向が正 |
| `width` | `double precision` | 正の有限値 | 不可 | 2D表示上の横幅 |
| `depth` | `double precision` | 正の有限値 | 不可 | 2D表示上の奥行き |
| `rotation` | `double precision` | DEFAULT `0`、0以上360未満 | 不可 | 時計回りの回転角度 |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |

### `cleaning_targets`

掃除・洗濯・乾燥などの管理対象。 `(furniture_id, room_id)` は家具の `(id, room_id)` を参照する。`(id, room_id)` は複合UNIQUE。基本清掃対象だけを家具単位で一意にする。個別管理品は複数作成できる。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `room_id` | `uuid` | FK → `rooms.id`（CASCADE） | 不可 | 対象の部屋 |
| `furniture_id` | `uuid` | FK → `furniture.id`（複合） | 可 | 同じ部屋の家具。任意の関連付け |
| `target_type` | `text` | `furniture` / `individual` / `place` | 不可 | 家具本体・個別管理品・場所の分類 |
| `is_room_default` | `boolean` | DEFAULT `false`、部屋ごとに真は1件 | 不可 | 部屋名と同期する基本の場所清掃対象 |
| `name` | `text` | ― | 不可 | 表示名 |
| `default_activity_type` | `text` | `cleaning` / `washing` / `drying` | 不可 | 記録時の既定作業 |
| `is_active` | `boolean` | DEFAULT `true` | 不可 | 清掃対象の有効・無効 |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |

### `maintenance_logs`

掃除・洗濯・乾燥の履歴。 最終清掃日は作業履歴から取得する。

アプリは `record_daily_maintenance` を通じて、端末の現地日付ごとに同じ対象を1件記録する。対象行をロックして重複を防ぎ、当日の記録があれば最新の行を返す。個別ページでは当日の最新記録の作業の種類とメモを更新できる。掃除一覧ではメモ付きの記録を取り消す前に確認し、記録のID、作業の種類、メモが表示時と一致する行を削除する。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `cleaning_target_id` | `uuid` | FK → `cleaning_targets.id`（CASCADE） | 不可 | 対象となる清掃対象 |
| `activity_type` | `text` | `cleaning` / `washing` / `drying` | 不可 | 実施した作業 |
| `performed_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作業日時 |
| `note` | `text` | ― | 可 | 作業メモ |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |

### `environment_readings`

室内・屋外の温湿度履歴。 室内は部屋のみ、屋外は地域のみを指定する。温度・湿度の少なくとも一方が必要。MVPは室内 `manual`、屋外 `weather_api`。`sensor` は将来の室内データ用。利用者による書き込みは室内手入力に限る。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `room_id` | `uuid` | FK → `rooms.id`（CASCADE） | 可 | 対象の部屋 |
| `region_id` | `uuid` | FK → `regions.id`（NO ACTION） | 可 | 市区町村マスター |
| `environment_type` | `text` | `indoor` / `outdoor` | 不可 | 室内・屋外の区別 |
| `temperature` | `double precision` | 有限値 | 可 | 温度（℃） |
| `humidity` | `double precision` | 0〜100 | 可 | 相対湿度（%） |
| `source` | `text` | `manual` / `weather_api` / `sensor` | 不可 | 測定値の取得元 |
| `measured_at` | `timestamptz` | ― | 不可 | 測定日時 |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |

### `outdoor_weather_cache` / `outdoor_weather_usage`

[天気取得用マイグレーション](../supabase/migrations/20261209090000_outdoor_weather_quota.sql)で追加するサーバー専用テーブル。`outdoor_weather_cache` は `region_id` ごとの最新の気温・湿度、取得時刻、同時取得を防ぐリースを持つ。`outdoor_weather_usage` は UTC の日・月・時間窓ごとに外部API呼び出し予約数を記録する。両テーブルは RLS を有効化し、クライアントにはアクセス権を付与しない。Edge Function が認証後にサービスロールで操作し、成功した測定値を `environment_readings` に追加する。

### `risk_assessments`

以下の `risk_assessments` と `risk_factors` は旧評価モデル用に作成したテーブル。現行の[リスク評価](risk-assessment.md)では使用しない。ここでは既存DBの制約を記載する。

リスク評価結果。 清掃対象単位は `(cleaning_target_id, room_id)` で同室の対象を参照する。`full` は総合・全項目のスコアが必須、`partial` は総合スコア必須かつ少なくとも1項目がNULL、`unavailable` は総合スコアNULLかつ `unknown`。結果は時系列で追加する。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `room_id` | `uuid` | FK → `rooms.id`（CASCADE） | 不可 | 対象の部屋 |
| `cleaning_target_id` | `uuid` | FK → `cleaning_targets.id`（複合） | 可 | 対象となる清掃対象 |
| `assessment_scope` | `text` | `room` / `cleaning_target` | 不可 | 部屋単位・清掃対象単位の区別 |
| `assessment_type` | `text` | `full` / `partial` / `unavailable` | 不可 | 評価の成立区分 |
| `score` | `double precision` | 0〜100 | 可 | 総合リスクスコア |
| `growth_score` | `double precision` | 0〜100 | 可 | 温湿度による増殖リスク G |
| `cleaning_score` | `double precision` | 0〜100 | 可 | 清掃・洗濯履歴による蓄積リスク C |
| `material_score` | `double precision` | 0〜100 | 可 | 家具・床材による蓄積リスク F |
| `placement_score` | `double precision` | 0〜100 | 可 | 家具配置による清掃困難度 P |
| `risk_level` | `text` | `low` / `medium` / `high` / `unknown` | 不可 | 表示用のリスク区分 |
| `algorithm_version` | `text` | ― | 不可 | 評価アルゴリズムの識別子 |
| `assessed_at` | `timestamptz` | ― | 不可 | 評価日時 |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |

### `risk_factors`

リスク評価の具体的な理由・要因。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `risk_assessment_id` | `uuid` | FK → `risk_assessments.id`（CASCADE） | 不可 | 理由に対応する評価 |
| `factor_code` | `text` | ― | 不可 | 要因の識別コード |
| `title` | `text` | ― | 不可 | 表示用の見出し |
| `description` | `text` | ― | 不可 | 評価理由の説明文 |
| `score_contribution` | `double precision` | 有限値 | 可 | 要因のスコアへの寄与 |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |

### `room_templates`

部屋の初期形状・レイアウト。 選択した形状と配置をユーザーの部屋・家具・構造物へコピーする。コピー後は独立して編集する。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `name` | `text` | ― | 不可 | 表示名 |
| `room_type` | `text` | ― | 不可 | 部屋の種類 |
| `area_tatami` | `double precision` | 正の有限値 | 可 | 任意の畳数 |
| `shape_vertices` | `jsonb` | ― | 不可 | 時計回りの外周頂点 |
| `floor_material` | `text` | ― | 可 | 床材。未設定時はNULL |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |

### `template_furniture`

部屋テンプレート内の家具の初期配置。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `template_id` | `uuid` | FK → `room_templates.id`（CASCADE） | 不可 | コピー元レイアウトのテンプレート |
| `catalog_id` | `uuid` | FK → `furniture_catalog.id`（NO ACTION） | 不可 | 家具の共通属性 |
| `x` | `double precision` | 有限値 | 不可 | 中心点のX仮想座標。右方向が正 |
| `y` | `double precision` | 有限値 | 不可 | 中心点のY仮想座標。下方向が正 |
| `width` | `double precision` | 正の有限値 | 不可 | 2D表示上の横幅 |
| `depth` | `double precision` | 正の有限値 | 不可 | 2D表示上の奥行き |
| `rotation` | `double precision` | DEFAULT `0`、0以上360未満 | 不可 | 時計回りの回転角度 |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |

### `template_structures`

部屋テンプレート内の窓・ドアの初期配置。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `template_id` | `uuid` | FK → `room_templates.id`（CASCADE） | 不可 | コピー元レイアウトのテンプレート |
| `structure_type` | `text` | ― | 不可 | 窓・ドアなどの種類 |
| `x` | `double precision` | 有限値 | 不可 | 中心点のX仮想座標。右方向が正 |
| `y` | `double precision` | 有限値 | 不可 | 中心点のY仮想座標。下方向が正 |
| `width` | `double precision` | 正の有限値 | 不可 | 2D表示上の横幅 |
| `depth` | `double precision` | 正の有限値 | 不可 | 2D表示上の奥行き |
| `rotation` | `double precision` | DEFAULT `0`、0以上360未満 | 不可 | 時計回りの回転角度 |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |

### `notification_settings`

ユーザーの通知設定。 `(id, profile_id)` は複合UNIQUE。清掃対象を指定する場合は同じプロフィールの部屋に属する必要がある。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `profile_id` | `uuid` | FK → `profiles.id`（CASCADE） | 不可 | 所有者のプロフィール |
| `cleaning_target_id` | `uuid` | FK → `cleaning_targets.id`（NO ACTION） | 可 | 対象となる清掃対象 |
| `notification_type` | `text` | `cleaning_reminder` / `washing_reminder` / `risk_alert` / `environment_reminder` / `ventilation_suggestion` | 不可 | 通知用途の区分 |
| `enabled` | `boolean` | DEFAULT `true` | 不可 | 設定の有効・無効 |
| `frequency` | `text` | `daily` / `weekly` / `biweekly` / `monthly` | 可 | 繰り返し頻度 |
| `notify_at` | `time` | ― | 可 | 通知予定時刻。MVPでは日本標準時 |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |

### `push_tokens`

Expo Push Notificationsの送信先。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `profile_id` | `uuid` | FK → `profiles.id`（CASCADE） | 不可 | 所有者のプロフィール |
| `expo_push_token` | `text` | UNIQUE | 不可 | Expoの通知送信先トークン |
| `installation_id` | `uuid` | UNIQUE | 可 | インストール固有の秘密の識別子 |
| `auth_session_id` | `uuid` | ― | 可 | 登録時の認証セッション |
| `device_name` | `text` | ― | 可 | 端末の表示名 |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |

#### 同じ端末でアカウントを切り替えるとき

端末登録はインストール固有の秘密のUUIDと認証セッションに紐付ける。認証済みクライアントは登録・解除RPCを利用する。同じ端末でアカウントを切り替えると旧登録を廃止して新しいIDで登録できるが、トークンを知っているだけでは別のインストールに移管できない。旧形式の未紐付けトークンや終了した認証セッションには配信しない。ログアウト時は端末の登録を停止し、そのインストールIDを廃止して再登録を禁止する。通信障害で解除を確認できなければ、端末に再試行情報を保持し、次回ログイン時に解除してから新しいIDで登録する。

### `notifications`

通知の送信予定・送信履歴。掃除リマインダーはアカウント全体の有効設定と掃除履歴から毎日17時（日本時間）に14日以上未掃除の対象をサーバーが判定して作成する。アカウント全体の掃除リマインダー設定は専用RPCで変更し、発行済み通知の設定行を直接削除・変更できないようにする。所有者・対象・日本時間の日付で発行済み通知の重複を防ぎ、`processing` は配信処理のために行を確保した状態を表す。送信許可は端末を予約して `delivery_started_at` を設定した時点で確定する。 `(notification_setting_id, profile_id)` は同じ所有者の設定を参照する。指定された清掃対象も同一所有者に属する。`sent` は通知サービスの受理を表す。端末への到達は別途扱う。

| カラム名 | データ型 | 制約・初期値 | NULL許容 | メモ |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | PK、DEFAULT `gen_random_uuid()` | 不可 | レコードの識別子 |
| `profile_id` | `uuid` | FK → `profiles.id`（CASCADE） | 不可 | 所有者のプロフィール |
| `notification_setting_id` | `uuid` | FK → `notification_settings.id`（複合） | 不可 | 同じ所有者の通知設定 |
| `cleaning_target_id` | `uuid` | FK → `cleaning_targets.id`（NO ACTION） | 可 | 対象となる清掃対象 |
| `notification_type` | `text` | 設定時の通知種類 | 不可 | 送信時の種類の保持 |
| `title` | `text` | ― | 不可 | 表示用の見出し |
| `body` | `text` | ― | 不可 | 通知の本文 |
| `status` | `text` | DEFAULT `'pending'`、`pending` / `processing` / `sent` / `failed` / `cancelled` | 不可 | 配信処理の状態 |
| `scheduled_at` | `timestamptz` | ― | 不可 | 送信予定日時 |
| `inbox_visible` | `boolean` | DEFAULT true | 不可 | アプリ内通知としての表示状態 |
| `delivery_started_at` | `timestamptz` | ― | 可 | 外部配信の許可を確定した日時 |
| `sent_at` | `timestamptz` | ― | 可 | 通知サービスが送信要求を受理した日時 |
| `created_at` | `timestamptz` | DEFAULT `now()` | 不可 | 作成日時 |
| `updated_at` | `timestamptz` | DEFAULT `now()` | 不可 | 最終更新日時。更新トリガーで設定 |

## 形状・配置と履歴

- 仮想座標は画面ピクセルや実寸から独立する。Xは右、Yは下が正。部屋とテンプレートの外周は時計回りの4〜50頂点で閉じ、先頭頂点を末尾に重ねない。DBは頂点数を先に検証し、上限内で数値の頂点、水平・垂直辺、長さ0の辺、自己交差・接触、向きを検証する。将来のエディターでもドラッグ時に形状を検証し、家具・構造物の部屋内への収まりを扱う。
- 洗面所・浴室・トイレを新規登録する場合は `layout_enabled = false`、`shape_vertices = NULL` とし、部屋に直接紐付く `place` の基本清掃対象を部屋名で作成する。DBのルーム更新トリガーとマイグレーションで既存の対象名の更新・無効な対象の復旧を行い、登録後すぐに分析と掃除一覧に反映する。新規の基本清掃対象は部屋IDを自身のIDに使い、`is_room_default` の部分一意制約で部屋ごとに1件に制限する。既存の場所の清掃対象がある場合はそのIDを再利用し、部屋の種類や名前が変わっても履歴を維持する。既存の間取り・清掃履歴は保持し、家具・構造物がある部屋の種類変更による間取り削除は拒否する。
- 部屋の畳数・床材は任意。2Dを表示しない浴室・トイレ・廊下でも清掃リストから履歴を管理する。家具と構造物は中心点を保存し、時計回りを正とする。高さや3Dモデルの項目は3D導入時に追加する。
- 枕の取得・作成は認証済みユーザー用の `get_or_create_pillow(p_bed_target uuid)` で行う。呼び出し元のRLSを適用し、配置保存と同じ順で部屋と家具をロックして有効なベッドか確認する。旧クライアントの直接登録もトリガーで削除済み家具への紐付けを拒否する。
- 家具IDが同じ有効な個別対象「枕」「まくら」「枕カバー」「まくらカバー」は部分一意インデックスで1件に制限する。移行時は最古の対象を残し、重複分の作業履歴はID・日時・メモを保って付け替える。重複した対象と削除済み家具に紐付いた枕は無効化する。適用前に対象と履歴の対応をバックアップし、復旧時はその対応から戻す。
- 家具登録時にDBトリガーで基本清掃対象を同じトランザクション内に1件生成する。ベッド下・マットレス・シーツ・布団・布団カバーはベッド本体で一括記録する。枕（枕カバーを含む）だけ初回にベッドの家具IDに紐付けた個別対象を作る。既存の枕カバーは同じベッド、またはベッドが1台の部屋で紐付けがない場合に再利用する。旧対象の履歴は保持する。タンス裏はタンス本体に含める。
- 部屋・家具は論理削除、清掃対象と家具マスターは無効化する。無効な家具マスターも既存家具から参照できる。構造物と作業履歴の物理削除は所有者に許可する。環境・評価履歴は保持し、理由は評価に従う。
- アカウント削除時はプロフィールから所有データへCASCADEする。通知設定の削除時は、その設定に従属する送信予定・履歴も削除する。地域・家具マスター、同室の家具・清掃対象、通知対象への参照はNO ACTIONで保護し、参照単体の削除による履歴消失を防ぐ。通知対象の所有関係はDBトリガーで検証し、部屋・家具・清掃対象のIDと親は固定する。

## RLSとインデックス

- 全18テーブルのRLSを有効にする。匿名ロールにアクセスを付与しない。認証済みユーザーは本人のデータと共有マスター・屋外測定を読める。間接所有の行は部屋などの親から所有者を確認する。
- 所有者の通常操作は地域設定、部屋、家具、構造物、清掃対象、履歴、室内の手入力測定、通知設定、トークンに限定する。プロフィール、マスター、屋外測定、評価・要因、送信予定・履歴はサーバーが管理する。DB権限とRLSで書き込みを制限する。
- 地域・マスター参照、親子の外部キー、プロフィールによる検索にインデックスを置く。測定・作業・評価・通知履歴の複合インデックスは対象と日時、通知キューの複合インデックスは状態と予定日時を先頭順に使う。基本清掃対象は部分UNIQUEで重複を防ぐ。

## 未確定事項

- 論理削除後の保留通知のキャンセル方法。
- 部屋種別・床材・家具種別・材質・構造物種別の選択肢。現時点では例示にとどめ、固定のCHECK制約を置かない。
- `maintenance_logs.cleaning_method`、`cleaning_targets.default_cleaning_method`、`risk_assessments.input_snapshot`、`room_structures.wall_index`、`room_structures.wall_offset` の必要性。リスクの算出仕様は [リスク評価](risk-assessment.md) を参照する。
