# IGDB発売スケジュール自動取得 実装依頼

試作「GamePort」に、IGDB APIから今後120日間の発売予定を自動取得してゲーム・予定データへ取り込む仕組みを実装してください。git commit / push はしないでください。認証情報（Client ID / Secret）はコードやファイルに書かず、環境変数 `IGDB_CLIENT_ID` / `IGDB_CLIENT_SECRET` から読んでください。現時点では認証情報がないため、実APIでの取得確認はできません。モックデータで変換・マージ処理を検証してください。

## scripts/fetch-schedule.mjs（新規、Node標準ライブラリのみ）

1. 環境変数が未設定なら、エラーメッセージを出して非ゼロ終了し、既存JSONは一切変更しない。
2. Twitch OAuth（client_credentials）でアクセストークンを取得する。POST https://id.twitch.tv/oauth2/token （client_id, client_secret, grant_type=client_credentials）。
3. IGDB API v4 の release_dates エンドポイントへ POST https://api.igdb.com/v4/release_dates 。ヘッダー Client-ID と Authorization: Bearer。Apicalypseクエリで、今日から120日後までの date を持ち、category = 0（YYYYMMDD確定日）のものを date 昇順で最大500件取得する。
   取得フィールド: date, region, platform.name, game.id, game.name, game.url, game.category, game.genres.name, game.platforms.name, game.alternative_names.name, game.alternative_names.comment, game.involved_companies.company.name, game.involved_companies.developer, game.involved_companies.publisher
4. 変換ルール:
   - game.category が 0（本編）, 8（リメイク）, 9（リマスター）以外は除外する。
   - 同じゲームの複数レコードは1件に集約する。region は 5（日本）を最優先、次に 8（全世界）、その他。選んだレコードの date を発売日とする。platforms は game.platforms 全体を使う。
   - タイトルは alternative_names の中に日本語（ひらがな・カタカナ・漢字）を含む name があればそれを優先し、なければ game.name。
   - ジャンルは先頭の genres を日本語化する辞書を持つ（Role-playing (RPG)→RPG, Shooter→シューティング, Fighting→格闘, Adventure→アドベンチャー, Platform→アクション, Racing→レース, Sport→スポーツ, Strategy→ストラテジー, Turn-based strategy (TBS)→ストラテジー, Real Time Strategy (RTS)→ストラテジー, Puzzle→パズル, Simulator→シミュレーション, Indie→インディー, Arcade→アーケード, Music→音楽, Point-and-click→アドベンチャー, Visual Novel→アドベンチャー, Card & Board Game→カード・ボード, MOBA→MOBA, Quiz/Trivia→クイズ, Tactical→ストラテジー, Hack and slash/Beat 'em up→アクション, Pinball→ピンボール）。辞書にないものは英語のまま、ジャンルなしは「その他」。
   - 機種名を正規化する（PlayStation 5→PS5, PlayStation 4→PS4, Nintendo Switch 2→Switch 2, Nintendo Switch→Switch, PC (Microsoft Windows)→PC, Xbox Series X|S→そのまま, Xbox One→そのまま, iOS→そのまま, Android→そのまま、その他は元のまま）。
   - maker は publisher を優先し、なければ developer、なければ「不明」。
   - price は null、online は null（不明）、official は game.url、precision は「確定」、release は発売日（YYYY-MM-DD、UTC基準でよい）、checkedAt は実行時刻（+09:00表記）、addedAt は実行日、shops は全て null。
   - 自動取得ゲームの id は 100000 + IGDBのgame.id とする。
5. マージルール:
   - data/games.json のうち id < 100000（手動登録）はそのまま残し、id >= 100000 は今回の取得結果で全置換する。
   - 手動登録ゲームとタイトルが一致する（NFKC正規化・空白除去で比較）自動取得分は重複として除外する。
   - data/events.json のうち id < 100000（手動登録）は残し、id >= 100000 は、自動取得ゲームの発売予定（type「発売」、start は発売日T00:00:00+09:00、end null、official は game.url、id は 100000 + IGDBのgame.id）で全置換する。
   - 取得結果が0件、APIエラー、JSON不正の場合は非ゼロ終了し、既存JSONを変更しない。
   - 書き込みは一時ファイル経由で原子的に行う。
6. 成功時は「自動取得 N件（手動 M件と合わせて合計 K件）」のような要約を標準出力に出す。

## .github/workflows/update-schedule.yml（新規）

- 毎日1回（日本時間03:00 = UTC 18:00）と workflow_dispatch で実行。
- permissions: contents: write。公式アクションのみ（actions/checkout, actions/setup-node LTS）。
- Secrets `IGDB_CLIENT_ID` / `IGDB_CLIENT_SECRET` を環境変数で渡す。未設定の場合はワークフローを失敗させず、未設定である旨をログに出して正常終了する（スクリプト実行前に判定する）。
- data/games.json と data/events.json に変更がある場合のみコミット・pushする（bot名義、メッセージは "Update release schedule from IGDB"）。

## 表示側の調整（app.js）

- online が null のゲームは詳細画面で「オンライン不明」と表示する（true=対応、false=非対応は従来どおり）。
- 他の画面・フィルター・フォロー・既読・ニュースRSS照合を壊さない。

## README

- IGDB自動取得の仕組み（対象期間、手動データとのマージ規則、id採番）、必要なSecrets名、認証情報の取得手順の概要（Twitch開発者コンソールでアプリ作成→Client ID/SecretをGitHub Secretsへ登録。チャット等に貼らない）、IGDBの利用条件（非商用無料、商用は要提携・出典表示）に触れる注意書きを追加する。
- サイト側にも出典表示が必要なため、フッター等に「発売予定データ: IGDB」の表示とリンク（https://www.igdb.com/）を追加する。

## 確認（認証情報がない前提）

- モックのrelease_datesレスポンス（日本/全世界/他地域の重複、DLC除外、日本語タイトル、機種・ジャンル変換、手動との重複除外）で変換・マージが正しいこと。
- 環境変数未設定時に非ゼロ終了し、JSONが変わらないこと。
- 全6画面が従来データで表示でき、online null の詳細表示が正しいこと。
- ニュースRSSまわり（scripts/fetch-news.mjs、update-news.yml、data/news.json）を変更しないこと。

## 報告

変更ファイル一覧、モック検証の内容、実API確認が未実施である旨を報告してください。
