# GamePort パッケージ画像（カバーアート）表示依頼

ゲーム名だけでは判断しにくいため、カバー画像を表示してください。git commit / push はしないでください。画像ファイル自体はリポジトリに保存せず、IGDBの画像URLを参照する形にしてください。

## 実装内容

1. **scripts/fetch-schedule.mjs**
   - IGDBクエリの fields に `game.cover.image_id` を追加する。
   - 変換結果に `cover` フィールドを追加する。image_id がある場合は `https://images.igdb.com/igdb/image/upload/t_cover_big/<image_id>.jpg`、無い場合は null。
   - image_id の形式が想定外（英数字以外を含む等）の場合は null にする。
   - 手動登録ゲーム（id < 100000）は従来どおり保持され、cover が無い場合はそのまま（表示側でプレースホルダー）。

2. **app.js / style.css**
   - ゲームカード（card関数）にカバー画像のサムネイルを表示する。縦長（3:4程度）、object-fit: cover、loading="lazy"、alt はタイトル。
   - cover が null・欠損・読み込み失敗の場合は、タイトル頭文字入りのプレースホルダータイルを表示し、レイアウトが崩れないこと（onerror 等で差し替え）。
   - 画像URLは https://images.igdb.com/ で始まるものだけを描画し、それ以外はプレースホルダーにする（XSS・不正URL対策）。属性値はエスケープする。
   - スマホ幅（375px）でもカードが崩れないこと。フォロー・既読・フィルター等の既存動作は変えない。

3. **scripts/build-seo.mjs**
   - cover があるゲームの静的ページに画像を表示し、og:image と twitter:image、JSON-LD の image にも入れる。無い場合は従来どおり（og:image なし）。
   - 生成し直して games/*.html を更新する（現データにはまだ cover が無いので、表示はプレースホルダー相当でよい）。

4. **README.md**
   - カバー画像はIGDBの画像URL参照であること、商用利用時はIGDBの条件確認が必要な旨を追記。

## 確認

- モックで image_id あり／なし／不正形式の変換が正しいこと。
- cover あり／なし／不正URLのカード描画とプレースホルダーが正しいこと。
- 既存のマージ・絞り込み・0件エラー・フォロー初期値空が壊れていないこと。
- node --check と git diff --check。

## 報告

変更ファイルと確認結果を報告してください。実API取得は行わないでください（こちらでワークフローを実行して確認します）。
