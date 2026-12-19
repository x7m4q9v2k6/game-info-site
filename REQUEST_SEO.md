# GamePort SEO土台 実装依頼

検索エンジンに見つかる土台を作ってください。コード変更はこのリポジトリ内のみ。git commit / push はしないでください。外部画像・CDN・フレームワークは使わないでください（Node.js標準ライブラリのみ）。

現状: index.html はJS描画の1ページで、title以外メタ情報なし。data/games.json（約200件）、data/events.json、data/news.json を6時間ごと／毎日GitHub Actionsで自動更新している。公開URLは https://x7m4q9v2k6.github.io/game-info-site/ 。将来独自ドメインに移す可能性があるので、サイトURLは1か所の定数で管理し、変更箇所をREADMEに明記してください。

## 実装内容

1. **scripts/build-seo.mjs**（新規）
   - data/games.json / events.json / news.json を読み、次を生成する。
   - `games/<id>.html`: ゲームごとの静的ページ。全ゲーム分。
     - title: 「<タイトル> 発売日・対応機種 | GamePort」
     - meta description: 発売日（精度表記含む）・対応機種・ジャンル・メーカーを含む1文
     - canonical、OGP（og:title / og:description / og:type=article / og:url）、Twitterカード
     - JSON-LD VideoGame（name、genre、gamePlatform、発売日が確定の場合のみ datePublished、publisher はメーカー名。評価・価格の捏造はしない。price がある場合のみ offers を入れてよいが、無ければ入れない）
     - 本文: h1タイトル、発売日・対応機種・ジャンル・メーカー・価格（ある場合）、公式サイトへのリンク、そのゲームの予定一覧（events）、関連ニュース見出しと出典リンク（news、本文転載なし）、トップとアプリ内詳細（../?game=<id>）へのリンク、フッターにIGDB出典表記
     - 全ての動的文字列をHTMLエスケープする。外部リンクは rel="noopener"。
   - `sitemap.xml`: トップ＋全ゲームページ。lastmod は各ゲームの checkedAt の日付。
   - `robots.txt`: 全許可＋Sitemap行。
   - データから消えたゲームの古い games/*.html は削除する。
   - 実行後に生成件数を標準出力に出す。データが読めない・0件の場合は非ゼロ終了し、既存ファイルを壊さない。

2. **index.html**
   - title を「GamePort | ゲーム発売スケジュール・最新情報」に変更。
   - meta description、canonical、OGP、Twitterカード、JSON-LD WebSite を追加。
   - ヘッダーの「試作（2026/12/16確認データ）」という古い表示を、実態に合う短い説明文に差し替える（時計表示は維持）。

3. **app.js**
   - ゲーム詳細画面に、そのゲームの静的ページ（games/<id>.html）へのリンクを1つ追加する。既存の動作（フォロー初期値空、既読、フィルター）は変えない。

4. **GitHub Actions**（.github/workflows/update-news.yml と update-schedule.yml）
   - データ取得後に `node scripts/build-seo.mjs` を実行し、data/ に加えて games/ と sitemap.xml の変更もコミット対象にする。変更がない場合はコミットしない従来挙動を維持。
   - 取得がスキップ／失敗したときに古い生成物を消さないこと。

5. **README.md**
   - SEO生成の仕組み、手動再生成コマンド（node scripts/build-seo.mjs）、サイトURL定数の場所、独自ドメイン移行時に変える箇所、Google Search Console登録は未実施である旨を追記。

6. 最後に `node scripts/build-seo.mjs` を実行して生成物をリポジトリに含めた状態にする。

## 確認（モック／ローカル）

- games/*.html の件数が games.json の件数と一致し、sitemap.xml のURL数がトップ＋ゲーム数と一致する。
- 日本語タイトルと英語タイトル各1件で、title・description・canonical・JSON-LDが正しく、JSON-LDがJSONとしてパースできる。
- タイトル等にHTML特殊文字が含まれてもエスケープされる。
- ゲームを1件消したデータで再実行すると、そのページが削除される（確認後は実データで再生成して戻す）。
- app.js の構文チェックと、フォロー・既読・フィルターの既存動作が壊れていない。
- ワークフローYAMLが妥当で、生成・コミット対象が正しい。

## 報告

変更・生成ファイル、生成件数、確認結果を報告してください。
