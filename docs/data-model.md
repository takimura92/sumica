# データ設計

Supabase/PostgreSQL向けの論理設計。型と多重度はNotionのER図をベースにしている。SQL、制約、削除時の動作、RLSポリシーの詳細はマイグレーションの設計時に確定する。

```mermaid
erDiagram
    PROFILES ||--o{ USER_LOCATIONS : "住所"
    PROFILES ||--o{ ROOMS : "部屋・場所"
    PROFILES ||--o{ NOTIFICATION_SETTINGS : "通知設定"
    PROFILES ||--o{ PUSH_TOKENS : "端末"
    ROOM_TEMPLATES o|--o{ ROOMS : "作成元"
    ROOMS ||--o{ FURNITURE : "家具"
    ROOMS ||--o{ ROOM_STRUCTURES : "窓・ドア"
    ROOMS ||--o{ CLEANING_TARGETS : "清掃対象"
    FURNITURE o|--o{ CLEANING_TARGETS : "関連家具"
    CLEANING_TARGETS ||--o{ MAINTENANCE_LOGS : "清掃履歴"
    USER_LOCATIONS o|--o{ ENVIRONMENT_READINGS : "屋外測定地点"
    ROOMS o|--o{ ENVIRONMENT_READINGS : "室内測定場所"
    ROOMS ||--o{ RISK_ASSESSMENTS : "評価対象の部屋"
    CLEANING_TARGETS o|--o{ RISK_ASSESSMENTS : "評価対象の清掃対象"
    RISK_ASSESSMENTS ||--o{ RISK_FACTORS : "評価理由"
    ROOM_TEMPLATES ||--o{ TEMPLATE_FURNITURE : "家具の初期配置"
    ROOM_TEMPLATES ||--o{ TEMPLATE_STRUCTURES : "窓・ドアの初期配置"
    CLEANING_TARGETS o|--o{ NOTIFICATION_SETTINGS : "対象別通知"
    NOTIFICATION_SETTINGS ||--o{ NOTIFICATIONS : "配信設定"
    PROFILES ||--o{ NOTIFICATIONS : "受信者"
```

## テーブルとカラム

全テーブルに UUID の主キー `id` を持つ。型表記は論理型。

| テーブル | 外部キー | その他のカラム |
| --- | --- | --- |
| `profiles` | — | `created_at` (timestamp) |
| `user_locations` | `profile_id → profiles` | `address` (string)、`latitude`, `longitude` (float) |
| `rooms` | `profile_id → profiles`、`source_template_id → room_templates` | `name`, `room_type`, `floor_material` (string)、`width`, `depth`, `height` (float)、`layout_enabled` (boolean) |
| `furniture` | `room_id → rooms` | `name`, `furniture_type`, `model_asset_path` (string)、`x`, `y`, `width`, `depth`, `rotation`, `height`, `position_z` (float) |
| `room_structures` | `room_id → rooms` | `structure_type` (string)、`x`, `y`, `width`, `depth`, `rotation`, `height`, `position_z` (float) |
| `cleaning_targets` | `room_id → rooms`、`furniture_id → furniture` | `target_type`, `name` (string)、`is_active` (boolean) |
| `maintenance_logs` | `cleaning_target_id → cleaning_targets` | `activity_type`, `note` (string)、`performed_at` (timestamp) |
| `environment_readings` | `room_id → rooms`、`user_location_id → user_locations` | `environment_type`, `source` (string)、`temperature`, `humidity` (float)、`measured_at` (timestamp) |
| `risk_assessments` | `room_id → rooms`、`cleaning_target_id → cleaning_targets` | `assessment_scope`, `risk_level`, `data_completeness`, `algorithm_version` (string)、`score` (float)、`assessed_at` (timestamp) |
| `risk_factors` | `risk_assessment_id → risk_assessments` | `factor_code`, `title`, `description` (string)、`score_contribution` (float) |
| `room_templates` | — | `name`, `room_type`, `floor_material` (string)、`width`, `depth` (float) |
| `template_furniture` | `template_id → room_templates` | `furniture_type` (string)、`x`, `y`, `width`, `depth`, `rotation` (float) |
| `template_structures` | `template_id → room_templates` | `structure_type` (string)、`x`, `y`, `width`, `depth`, `rotation` (float) |
| `notification_settings` | `profile_id → profiles`、`cleaning_target_id → cleaning_targets` | `notification_type`, `frequency` (string)、`enabled` (boolean)、`notify_at` (time) |
| `push_tokens` | `profile_id → profiles` | `expo_push_token`, `device_name` (string)、`updated_at` (timestamp) |
| `notifications` | `profile_id → profiles`、`notification_setting_id → notification_settings`、`cleaning_target_id → cleaning_targets` ※ | `title`, `body`, `status` (string)、`scheduled_at`, `sent_at` (timestamp) |

※ 元資料では通知の `cleaning_target_id` がFKと記載されている。ER図では対応する線が省略されているため、必須性と多重度は実装前に決める。

## 実装に引き継ぐ要件

- 家具を移動・回転しても家具と清掃対象のIDを維持し、履歴を保持する。ベッド下やタンス裏は家具の作業内容に含め、枕カバーなど独自の履歴を持つものは別の清掃対象にする。
- 家具を持たない場所も清掃対象にできる。レイアウトの有無にかかわらず清掃履歴を管理できるようにする。
- 室内環境は部屋、屋外環境は登録住所に対応する。測定日時と取得元を保存し、未入力の室内湿度は欠損値として扱う。
- 2Dと将来の3Dで床面上の配置データを共用する。高さ、垂直方向の位置、モデルアセットは将来の3D表示を想定した項目。
- ユーザー単位でデータを分離し、間接的に所有される行も含めてRLSでアクセスを制御する。Authユーザーとプロフィールの対応、部屋と住所を結び付ける方法、外部キー間の整合性はマイグレーション前に決める。
