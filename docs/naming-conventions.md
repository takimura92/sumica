# 命名規則

製品仕様とデータ設計の用語に揃える。部屋・場所は `Room`、清掃対象は `CleaningTarget`、掃除・洗濯の実施履歴は `MaintenanceLog`、環境の測定値は `EnvironmentReading`、リスク評価は `RiskAssessment` と呼ぶ。

| 対象 | 規則 | 例 |
| --- | --- | --- |
| 機能ディレクトリ・一般モジュール | kebab-case | `risk-assessment/`、`calculate-risk-score.ts` |
| コンポーネント・型 | PascalCase | `RoomLayout.tsx`、`RoomLayoutProps` |
| フックとそのファイル | `use` で始まる camelCase | `useCleaningTargets.ts` |
| 変数、関数、TSプロパティ | camelCase | `roomId`、`recordMaintenance` |
| 真偽値 | 意味が伝わる述語 | `needsCleaning`、`isActive` |
| 固定のモジュール定数 | UPPER_SNAKE_CASE | `RISK_ALGORITHM_VERSION` |
| Expo Router画面 | kebab-case。予約名はRouterの規則に従う | `risk-details.tsx`、`index.tsx`、`_layout.tsx`、`(tabs)`、`[roomId].tsx` |
| DBテーブル・カラム | snake_case。テーブルは複数形または集合名 | `cleaning_targets`、`furniture`、`room_id` |
| SQL制約・インデックス・RLSポリシー | 対象と目的が分かる snake_case | `cleaning_targets_room_id_idx`、`maintenance_logs_select_own` |
| マイグレーション | CLIのタイムスタンプ＋変更内容の snake_case | `20261121090000_create_cleaning_targets.sql` |

生成されたSupabase型のカラム名はそのまま使い、アプリの型へ変換が必要なときはDBへの入出力側で行う。画面の日本語ラベルには製品仕様の用語を使う。
