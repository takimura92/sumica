# sumicaのカラーパレット

共通色の実装はリポジトリ直下の [global.css](../../global.css) の `@theme static` に集約する。Tailwind CSS v4とUniwindはこの定義を共有する。表の論理名をCSSではケバブケースにし、たとえば `primaryLight` は `--color-primary-light` として参照する。

| トークン | カラーコード | 用途 |
| --- | --- | --- |
| `primary` | `#70B878` | ブランド、アクセント、進捗バー、グラフ、選択の強調、装飾アイコン |
| `primaryLight` | `#EAF3E7` | 選択状態や補助ボタンの薄い背景 |
| `primaryDark` | `#356B40` | 緑のテキスト・リンク、補助ボタンの文字 |
| `buttonPrimary` | `#4F9B5C` | 主要ボタンの通常時の背景 |
| `buttonPrimaryPressed` | `#41844D` | 主要ボタンの押下時の背景 |
| `buttonDisabled` | `#E4E8E9` | 無効時のボタンの背景 |
| `textOnPrimary` | `#FFFFFF` | 主要ボタンの通常時・押下時の文字 |
| `background` | `#F7F9FA` | 画面全体の背景 |
| `surface` | `#FFFFFF` | カード・モーダルの背景 |
| `textPrimary` | `#292E2C` | メインテキスト |
| `textSecondary` | `#707775` | 補足情報・サブテキスト |
| `textDisabled` | `#A1A8B0` | 無効状態のテキスト |
| `border` | `#E4E8E9` | 枠線・区切り線 |
| `danger` | `#D96E66` | 注意・警告、掃除が必要な家具や清掃対象の強調 |
| `dangerLight` | `#F8ECE9` | 注意・警告の背景 |
| `unknown` | `#A1A8B0` | リスク評価不能・情報不足 |

## 家具の色選択

`furniture-*` は、家具の色見本と利用者が選択した家具の表示色に使う。

| CSSトークン | カラーコード |
| --- | --- |
| `furniture-white` | `#f6f3ea` |
| `furniture-black` | `#393c44` |
| `furniture-gray` | `#93999f` |
| `furniture-brown` | `#966344` |
| `furniture-oak` | `#d5a36b` |
| `furniture-sand` | `#dac6a2` |
| `furniture-red` | `#c54943` |
| `furniture-pink` | `#e99da9` |
| `furniture-blue` | `#446bb0` |
| `furniture-sky` | `#8cc9df` |
| `furniture-green` | `#689875` |

## 使用ルール

- 画面は白・ライトグレーを基調にし、`primary` はアクセントに使う。カードとモーダルは `surface`、枠線は `border` を使い、グラデーションや影の多用を避ける。
- 主要ボタンは下記の状態別カラーを使う。補助ボタンには必要に応じて `primaryLight` と `primaryDark` を使う。
- 2D間取りは家具本来の色を使い、掃除が必要な対象だけ `danger` や `dangerLight` で強調する。評価不能や情報不足は `unknown` を使い、状態はテキストやアイコンでも伝える。
- コンポーネントに共通色のカラーコードを直接書かない。値が同じでも用途が異なるトークンは別に保つ。

## 主要ボタンの状態別カラー

| 状態 | 定義 | 背景 | 文字 |
| --- | --- | --- | --- |
| 通常時（Default） | 操作可能で押されていない | `buttonPrimary`（`#4F9B5C`） | `textOnPrimary`（`#FFFFFF`） |
| 押下時（Pressed） | 操作可能なボタンを押している間 | `buttonPrimaryPressed`（`#41844D`） | `textOnPrimary`（`#FFFFFF`） |
| 無効時（Disabled） | 必須項目が未入力などで操作できない | `buttonDisabled`（`#E4E8E9`） | `textDisabled`（`#A1A8B0`） |

無効時の判定を押下時より優先する。押下中は濃い背景で反応を示し、指を離した時点で操作可能なら通常色に戻す。無効時は `Pressable` の `disabled` を設定して操作を止め、`accessibilityState` でも無効状態を伝える。共通Buttonを実装する際もこのルールに従う。

## 実装例

React Nativeコンポーネントでは、Uniwind経由で提供されるTailwindの `className` を使う。

```tsx
<View className="bg-background">
  <View className="border border-border bg-surface">
    <Text className="text-text-primary">清掃履歴</Text>
    <Text className="text-text-secondary">最後に記録した掃除を確認できます</Text>
  </View>
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ disabled: isDisabled }}
    disabled={isDisabled}
    onPress={handleSave}
    className={isDisabled ? 'bg-button-disabled' : 'bg-button-primary active:bg-button-primary-pressed'}
  >
    <Text className={`text-2xl font-bold ${isDisabled ? 'text-text-disabled' : 'text-text-on-primary'}`}>
      保存する
    </Text>
  </Pressable>
</View>
```

グラフなど、色の値をプロパティに渡す場合は、コンポーネント内で Uniwind の `useCSSVariable` を使う。

```tsx
import { useCSSVariable } from 'uniwind';

// コンポーネント内
const chartColor = useCSSVariable('--color-primary');
```

## 追加・変更

新しい色が必要な場合は既存トークンの用途を確認し、チームで用途と値を決めてから `global.css` とこの表を同じ変更で更新する。確定したテーマ色は個別の画面で上書きしない。

## ローディング

| 処理 | 表示 |
| --- | --- |
| ログイン状態の復元、部屋・清掃対象一覧、地域・天気情報の取得 | `buttonPrimary` のスピナー。補助テキストは `textSecondary` |
| ログイン・登録、掃除記録・取り消し、設定・配置の保存 | ボタン内に `textOnPrimary` のスピナー。ボタンの寸法を保ち、処理中は操作を無効化する |
| 清掃履歴、ホームの衛生状態評価 | リストやカードに形を合わせた `border` のスケルトンを控えめに明滅させる |
| 家具一覧のサムネイル読み込み | タイル内に家具の向きに合わせたスケルトンを表示し、画像が読み込めたタイルから切り替える |
| 分析データの取得（分析タブ実装時） | カードの見出しや数値、グラフの描画領域に合わせたスケルトン |
| 2D間取り・プレビューの初期読み込み | 「部屋を準備しています」と固定のサンプル間取りを表示 |

画面背景は `background` を使用する。初期取得とエラーは別の状態で表示し、同一データの再取得時は表示済みの内容を可能な範囲で維持する。取得完了後はすぐに実データに切り替える。進捗が測れない処理では進捗率を表示しない。動きを減らす設定では、静止したスピナーの輪郭、スケルトン、完成済みの間取りを使用する。

### 2D間取り

床と壁がフェードインしたあと、既存の透過PNGを使ってベッド、デスク、ソファを順に表示する。家具はわずかに移動しながら減速して所定の位置に収まる。完成した部屋を一時表示したのち、約3.6秒で繰り返す。サンプルのデータと素材はアプリ内にあり、データ取得やSkiaの起動を待たずに表示できる。アンマウント時にアニメーションを停止する。

### 3D間取り（将来）

床と壁がある斜め上から見たミニチュアの部屋に、ベッド、デスク、ソファが順に上から入る。配置時には自然に減速させ、必要に応じて控えめに弾ませる。完成形を短く表示し、読み込みが続く場合は約3〜4秒で繰り返す。斜め上からレンダリングした透過PNGによる軽量な2Dアニメーションとし、ローディングのためのThree.js起動は省く。動きを減らす設定では完成形を静止表示する。

## アクセシビリティ

- 主要ボタンの白文字とのコントラスト比は通常時が約 **3.40:1**、押下時が約 **4.53:1**。通常時の配色を使うラベルは、WCAG 2.2 AAの大きな文字の基準 **3:1** を適用できるよう、実装例のように `text-2xl font-bold` を使う。変更時は実際の表示サイズと太さを確認する。通常サイズの文字の基準は **4.5:1**。[WCAG 2.2 コントラストの解説](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- 画面背景 `background` に直接置く通常サイズの案内文は `textPrimary` を使う。この組み合わせは約 **13.07:1**。補足色 `textSecondary` は、カードの `surface` など文字とのコントラストを確保できる背景で使う。

## 2D間取りの床材

床材欄では選択中の見本を名前の左に置き、候補一覧でも同じPNGを表示する。選択中の行は primaryLight の背景と primaryDark の太字で示す。選択すると保存前の間取りにも反映する。下の見本は各素材の繰り返し単位を同じ表示幅で比較したもの。

| フローリング | 畳 | カーペット |
| --- | --- | --- |
| ![オーク](../../assets/flooring/wood.png) | ![い草](../../assets/flooring/tatami.png) | ![繊維](../../assets/flooring/carpet.png) |
| 明るいオーク。板の継ぎ目をずらし、木目にゆらぎを加える。 | 淡い黄緑の織り目と緑の畳縁。畳数の入力は不要。 | 明るいクリームベージュに丸い毛束と細い繊維を重ねる。 |
| **クッションフロア** | **タイル** | **その他** |
| ![石目](../../assets/flooring/vinyl.png) | ![目地](../../assets/flooring/tile.png) | ![中立色](../../assets/flooring/other.png) |
| アイボリーに淡い石目を入れる。 | 石目を抑えた明るいグレーの大判タイルを細い目地で区切る。 | 温かいライトグレーに細かな濃淡だけを加える。 |

データ取得前の固定サンプルには新規登録時の初期値であるフローリングを使う。床材が取得済みなら家具配置の読み込み中もその素材を使う。未設定・不明・未対応は「その他」と同じ見た目にする。床の色は掃除の必要性を表さない。
