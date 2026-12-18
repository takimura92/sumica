# システム設計

Notionのユースケース・アーキテクチャ・画面遷移を記録する。

## ユースケース

```mermaid
flowchart TB
    User([ユーザー])
    Weather([天気API])
    Push([プッシュ通知サービス])
    subgraph SUMICA["sumica"]
        direction TB
        subgraph A["部屋の管理"]
            UC1["部屋・場所を登録する"]
            UC2["部屋テンプレートを選択する"]
            UC3["家具を配置・編集する"]
            UC4["2D部屋表示を確認する"]
        end
        subgraph B["掃除の管理"]
            UC5["清掃対象を管理する"]
            UC6["掃除・洗濯を記録する"]
            UC7["清掃履歴を確認する"]
        end
        subgraph C["衛生状態の確認"]
            UC8["室内環境情報を入力する"]
            UC9["屋外環境情報を取得する"]
            UC10["リスク評価を確認する"]
            UC11["掃除の優先順位を確認する"]
        end
        subgraph D["通知の管理"]
            UC12["通知設定を変更する"]
            UC13["掃除リマインドを受け取る"]
            UC14["通知を送信する"]
        end
    end

    User --- UC1 & UC2 & UC3 & UC4 & UC5 & UC6 & UC7 & UC8 & UC10 & UC11 & UC12 & UC13
    Weather --- UC9
    Push --- UC14
    UC10 -.->|室内情報を参照| UC8
    UC10 -.->|屋外情報を参照| UC9
    UC11 -.->|評価結果を利用| UC10
    UC14 -.->|設定を参照| UC12
```

## アーキテクチャ

図ではクライアント、バックエンド、外部サービスの区分を色で示す。部屋画面の表示ルールは [製品仕様の2D部屋表示](product.md#32-2d部屋表示) を参照。

```mermaid
flowchart TB
    USER(["ユーザー"])
    subgraph CLIENT["クライアント"]
        APP["React Native / Expo"] --> ROUTER["Expo Router"]
        ROUTER --> UI["画面・UIコンポーネント"]
        UI --> LOGIC["アプリケーションロジック"]
        LOGIC <--> LOCAL["ローカル状態管理"]
    end
    subgraph BACKEND["バックエンド / Supabase"]
        API["Supabase API"] --> DB[("PostgreSQL")]
        AUTH["Supabase Auth"] --> DB
        DB --- RLS["Row Level Security"]
        EDGE["Supabase Edge Functions"] --> DB
        STORAGE["Supabase Storage"]
    end
    subgraph EXTERNAL["外部サービス"]
        WEATHER["天気API"]
        EXPO["Expo Push Notification"]
    end
    USER --> APP
    LOGIC -->|認証| AUTH
    LOGIC <-->|データ取得・保存| API
    LOGIC -->|2D画像取得| STORAGE
    EDGE -->|気象情報取得| WEATHER
    EDGE -->|通知送信| EXPO
    EXPO -->|プッシュ通知| USER

    classDef client fill:#E0F2FE,stroke:#0284C7,color:#0C4A6E
    classDef backend fill:#DCFCE7,stroke:#16A34A,color:#14532D
    classDef external fill:#FEF3C7,stroke:#D97706,color:#78350F
    class APP,ROUTER,UI,LOGIC,LOCAL client
    class AUTH,API,EDGE,DB,STORAGE,RLS backend
    class WEATHER,EXPO external
```

ユーザーのデータへのアクセスは認証とRLSで制御する。外部APIの秘密情報はサーバー側で管理する。

今回のDB基盤は [データ設計](data-model.md) の18テーブルを作成する。テンプレートからコピーした2D間取りと配置はユーザーごとに管理する。家具の共通属性は家具マスター、屋外測定値は市区町村で共有する。屋外測定・通知の書き込みはサーバーが担当する。天気取得は認証を検証する `outdoor-weather` Edge Function が市区町村マスターの代表座標を使い、地域単位のキャッシュと呼び出し上限を設ける。定期リマインダーは [通知の設定と配信](notifications.md) のEdge Functionが生成・配信する。

[リスク評価](risk-assessment.md)は端末で室内記録と作業履歴から再計算する。評価結果はサーバーに保存しない。

## 画面遷移

ノードは完成時の画面と遷移を表す。現在のルート名と実装状況は [ディレクトリ構成](directory-structure.md#ルートの実装状況) を参照。

```mermaid
flowchart TD
    START([アプリ起動]) --> AUTH{"ログイン済み？"}
    AUTH -->|いいえ| LOGIN["ログイン"]
    LOGIN --> SIGNUP["新規登録"]
    SIGNUP --> HOME
    LOGIN --> HOME
    AUTH -->|はい| HOME

    subgraph MAIN["メインタブ"]
        HOME["ホーム / 2D部屋表示・リスク状況"]
        CLEANING["掃除一覧"]
        ANALYTICS["分析"]
        SETTINGS["設定"]
    end
    HOME <-->|タブ切替| CLEANING
    HOME <-->|タブ切替| ANALYTICS
    HOME <-->|タブ切替| SETTINGS

    subgraph ROOM["部屋の管理"]
        ROOM_DETAIL["部屋詳細・編集"] --> ROOM_CREATE["部屋登録"]
        ROOM_CREATE <--> TEMPLATE["テンプレート選択"]
        ROOM_DETAIL <--> FURNITURE["家具配置・編集"]
    end
    HOME -->|部屋を編集| ROOM_DETAIL
    ROOM_DETAIL --> HOME

    subgraph MAINTENANCE["掃除・履歴管理"]
        TARGET["清掃対象詳細"] <--> RECORD["掃除・洗濯記録"]
        TARGET <--> HISTORY["清掃履歴"]
    end
    HOME -->|家具・対象を選択| TARGET
    CLEANING -->|対象を選択| TARGET
    ANALYTICS --> HISTORY

    subgraph ENVIRONMENT["環境・リスク管理"]
        ENV_INPUT["環境情報入力"]
        PRIORITY["掃除優先順位"]
    end
    HOME -->|環境情報| ENV_INPUT
    ENV_INPUT --> HOME
    HOME -->|分析を見る| ANALYTICS
    ANALYTICS --> PRIORITY
    PRIORITY --> TARGET

    subgraph CONFIG["設定詳細"]
        PROFILE["アカウント設定"]
        NOTIFY["通知設定"]
    end
    SETTINGS <--> PROFILE
    SETTINGS <--> NOTIFY
```

## 2D間取りの床材

[床材の見本と選択UI](design/color-palette.md#2d間取りの床材)と間取りは [flooring.ts](../src/features/rooms/layout/flooring.ts) を共有する。rooms.floor_material の日本語名をそのままキーにしてPNGと仮想座標での一辺の長さ（repeat）を決める。「不明」は従来どおりNULLで保存し、未知の保存値を表示のために書き換えない。形状プリセットでは選択中の床材を維持する。

- ホームと形状編集ではSVGのPatternをuserSpaceOnUseで配置し、家具配置ではSkiaのImageShaderを縦横ともrepeatにする。どちらも間取りの原点を基準とし、shape_verticesを閉じたPathの内側だけを塗る。壁の移動時は外周を更新し、表示位置と倍率は他の要素と共有する。画像がない間はsurface色の床を表示する。
- [生成スクリプト](../scripts/generate-flooring.mjs)をリポジトリ直下から `node scripts/generate-flooring.mjs` で実行すると、assets/flooring/ に512×512のインデックスカラーPNGを再生成する。周期的なノイズと固定の模様を使い、外部素材は不要。
- Three.js表示でも同じPNGを床面に貼り、床面の仮想座標をrepeatで割ってUVを求める。画像の上下方向を合わせ、両軸にRepeatWrappingを指定する。部屋の外接矩形に合わせてUVを正規化すると模様の寸法が変わるため避ける。

## 3D間取りの表示

ホームの間取りは3Dを初期表示とし、2D・3Dを切り替えられる。3D表示は [three-dimensional](../src/features/rooms/layout/three-dimensional/) に配置し、WebはReact Three Fiber、ネイティブはExpo GLを利用する。2D編集と共通の部屋データを読み取り、仮想座標100単位を3Dの1単位、2DのYを3DのZ、時計回りの角度をY軸の負の角度へ変換する。家具は対応するGLBの外接寸法に基づき幅・奥行きに合わせる。

壁は視点手前を低くして家具を見せ、窓・ドアの位置と床材を保存済みの間取りに合わせる。警告のある家具だけを赤く表示し、通常の家具は元の材質と選択色を利用する。カメラは回転と拡大縮小ができる。3Dモジュールは選択時に読み込み、描画は必要なときに行う。ロード中は既存GLBを描画して作成した3D画像を表示し、表示エラー時は2Dに戻れる。既存のDB配置と編集画面を共用する。