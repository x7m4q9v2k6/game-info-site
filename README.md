# GamePort

ビルド不要の静的な試作です。プロジェクト直下で次を実行し、[ホーム](http://127.0.0.1:8080/) を開きます。

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

JSON を fetch するため HTTP 経由で開いてください。停止は Ctrl+C です。

## サンプルの見方

- 初期状態は日本時間の2026年12月16日を「今日」とし、3件をフォロー済みにしています。右上の日付ボタンで実際の日本時間の日付に切り替えられます。今週は日曜までです。
- ニュース、イベント、確認日時、各タイトルの登録内容は表示確認用です。実在作品も含め、実際の最新情報ではありません。実在作品の発売日未定・価格未定はデモ内で未登録の意味です。架空作品のリンクは example.com です。広告設定はありません。
- フォロー・既読・日付モードは同一オリジンの localStorage に保存します。サイトデータの削除で初期化できます。
- スケジュールは発売月別です。価格順・新着順では各グループ内を並べ替え、最初の該当作品順にグループを表示します。未定欄は常に最後です。検索語は検索ボタンで反映します。
- カレンダーの色付き印から下の予定へ移動できます。狭い画面では日付と色だけを表示します。

## データと更新手順

各ファイルは UTF-8 の JSON 配列です。id はファイル内で一意の正整数、game は games の id です。日時は日本時間の ISO 8601（+09:00）で統一します。

|ファイル|項目|
|---|---|
|data/games.json|id、title タイトル、genre ジャンル、platforms 機種配列、maker メーカー、price 円または null、online オンライン対応、official 公式URL、release 発売日、precision 精度、checkedAt 確認日時、addedAt 登録日、shops 購入URL（amazon / rakuten / yahoo、未発行は null）|
|data/news.json|id、game、type 種類、headline 見出し、summary 要約、source 出典名、url 出典URL、published 公開日時|
|data/events.json|id、game、name 名称、type 種別、start 開始日時、end 終了日時または null、official 公式URL|

1. 公式情報を確認し、既存IDを別作品に再利用せず games を更新します。release と precision は YYYY-MM-DD／確定、YYYY-MM／年月、YYYY／年内、null／未定の組です。
2. 対応する news と events を追加します。イベント終了は end 必須で、他の予定は start を表示します。発売予定をカレンダーにも載せる場合は events にも追加します。
3. HTML に展開するため、手元で確認したテキストだけを使い、HTML 特殊文字はエスケープし、URL は信頼できる HTTPS に限定してください。サンプルの購入URLは削除します。
4. 現在日付に切り替え、一覧、出典、日付、リンクを確認します。実運用前には app.js の固定日と初期フォロー、サンプル表記も見直してください。
