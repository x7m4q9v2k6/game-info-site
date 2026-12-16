# ゲーム・予定の実データ化 実装依頼

試作「GamePort」のサンプルだったゲーム（data/games.json）と予定（data/events.json）を、下記の実データ（2026-12-16時点で公式発表・報道で確認済み）に置き換えてください。ニュース（data/news.json、RSS自動取得）は変更しないでください。git commit / push はしないでください。

## ゲームデータ（7件、idはこの順）

共通: checkedAt は全件 `2026-12-16T17:00:00+09:00`、addedAt は `2026-12-16`、shops は全て null（購入リンク未発行）、precision は全件「確定」、online は全件 true。

1. アズールレーン / シューティング / [iOS, Android] / Yostar / price null（基本無料） / official https://www.azurlane.jp/ / release 2017-09-14（日本サービス開始）
2. ストリートファイター6 / 格闘 / [PS5, PS4, Xbox Series X|S, Switch 2, PC] / カプコン / price null / official https://www.streetfighter.com/6/ja-jp/ / release 2023-06-02
3. アズールプロミリア / RPG / [iOS, Android, PC] / Manjuu Games・Yostar / price null（基本無料） / official は既存データのURLを維持 / release 2026-11-26
4. コーヒートーク トーキョー / アドベンチャー / [Switch 2, Switch, PS5, Xbox Series X|S, PC] / Soft Source / price 4950（パッケージ版。DL版は1980円で2026-05-21配信済み） / official https://prtimes.jp/main/html/rd/p/000000084.000118589.html / release 2026-12-17（パッケージ版）
5. スーパーダンガンロンパ2×2 / アドベンチャー / [Switch 2, Switch, PS5, Xbox Series X|S, PC] / スパイク・チュンソフト / price 7480 / official https://www.danganronpa.com/2x2/ / release 2027-01-14
6. Fate/EXTRA Record / RPG / [PS5, PS4, Switch 2, Switch, PC] / アニプレックス / price 8910 / official https://fate-extra-record.typemoon.com/ / release 2027-01-28
7. 地球防衛軍6 for Nintendo Switch 2 / アクション / [Switch 2] / ディースリー・パブリッシャー / price 4980 / official https://www.d3p.co.jp/edf_switch2/edf6/ / release 2027-01-28

## 予定データ（12件）

日時は日本時間 ISO 8601（+09:00）。official は各ゲームの公式URLを使う。

1. game1「大型イベント『私の主人公へ』終了（メンテナンスまで）」type イベント終了 / start 2026-12-16T00:00 / end 2027-01-07T23:59
2. game1「前哨戦イベント『作戦準備 黒陽』終了」イベント終了 / start 2026-12-10T00:00 / end 2027-01-13T23:59
3. game2「バトルバランス調整アップデート（メンテナンス12:00〜17:00）」アップデート / start 2026-12-17T12:00 / end 2026-12-17T17:00
4. game2「『名探偵プリキュア！』コラボ開始」アップデート / start 2026-12-17T00:00 / end null
5. game3「塗山小玉ピックアップ『桃花の契り』終了」イベント終了 / start 2026-11-26T11:00 / end 2026-12-17T04:59
6. game3「アップデート『源千代』実装（メンテナンス7:00〜12:00）」アップデート / start 2026-12-17T07:00 / end 2026-12-17T12:00
7. game3「源千代ピックアップ終了」イベント終了 / start 2026-12-17T12:00 / end 2027-01-05T04:59
8. game4「パッケージ版発売」発売 / start 2026-12-17T00:00 / end null
9. game6「体験版配信（セーブデータ引き継ぎ可）」体験版 / start 2026-12-18T00:00 / end null
10. game5「発売」発売 / start 2027-01-14T00:00 / end null
11. game6「発売」発売 / start 2027-01-28T00:00 / end null
12. game7「発売」発売 / start 2027-01-28T00:00 / end null

## 表示側の調整

- 初期フォローは [1,2,3]（アズールレーン、ストリートファイター6、アズールプロミリア）に変更する。既存ユーザーの localStorage はそのまま尊重してよい。
- 「今日」の初期値をデモ日付固定から実際の日本時間の日付に変更する。日付切替ボタンは残してよいが、初期状態は現在日付で、ボタン表示もそれに合わせる。
- スケジュール画面で、発売日が過去のゲームは月別グループに入れず、末尾の「発売済み・運営中」グループにまとめる。発売日未定グループの扱いは従来どおり（未定があれば発売済みより前）。
- ヘッダーの「試作（ゲーム・予定はサンプル）」表記を実態に合わせて修正する（例:「試作（2026/12/16確認データ）」）。
- READMEのサンプル前提の記述を、実データ（手動キュレーション、確認日時付き）である旨に修正する。データの出典と、価格・日程は変更される場合がある旨も書く。

## 確認

- 全画面（ホーム、スケジュール、カレンダー、最新情報、詳細、フォロー中）が実データで表示でき、フィルター・フォロー・既読・URL復元が壊れていないこと。
- ホームに「今日/今週の予定」と「直近の発売」が実データで出ること（現在日付基準）。
- ニュースのRSS自動取得まわり（scripts/fetch-news.mjs、workflow、data/news.json）を変更しないこと。ただしゲーム照合は新データでも動くこと（タイトル・別名は従来どおり）。

## 報告

変更ファイル一覧、投入したゲーム・予定の件数、確認したテスト内容を報告してください。
