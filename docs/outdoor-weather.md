# 屋外天気の取得

ログイン済みアプリは `supabase.functions.invoke('outdoor-weather', { body: { region_id } })` で取得する。関数は Supabase Auth でセッションを検証し、`regions` の代表座標を WeatherAPI に送る。アプリから座標や API キーは受け取らない。地域設定は先に `user_locations.region_id` に保存し、天気取得の失敗とは独立して扱う。

関数の `WEATHER_API_KEY` は Supabase Edge Function のシークレットに登録する。アプリの `EXPO_PUBLIC_*` やソース管理には置かない。次の制限値もシークレットに登録する。

| シークレット | 推奨値 | 用途 |
| --- | ---: | --- |
| `WEATHER_CACHE_TTL_SECONDS` | 3600 | 同じ市区町村の取得結果を再利用する時間 |
| `WEATHER_GLOBAL_DAILY_LIMIT` | 100 | UTC 日ごとの外部 API 呼び出し上限 |
| `WEATHER_GLOBAL_MONTHLY_LIMIT` | 1000 | UTC 月ごとの外部 API 呼び出し上限 |
| `WEATHER_USER_HOURLY_LIMIT` | 3 | ユーザーごとの UTC 時間単位の上限 |

キャッシュと上限は [DB マイグレーション](../supabase/migrations/20261209090000_outdoor_weather_quota.sql)で管理する。上限は外部 API 呼び出しを予約した時点で消費し、失敗時も戻さない。同一地域の同時要求は一つの呼び出しにまとめる。キャッシュが有効な間は上限に達していても保存済みの値を返す。市区町村マスターは [生成元と座標の定義](../data/regions/README.md)を参照。

配備順は DB マイグレーション、シークレット登録、`supabase functions deploy outdoor-weather`。`supabase/config.toml` の `verify_jwt = true` に加え、関数内でも `auth.getUser` でセッションを検証する。配備後は未認証要求が 401 になることと、ログイン済みの地域設定画面に屋外の気温・湿度が表示されることを確認する。
