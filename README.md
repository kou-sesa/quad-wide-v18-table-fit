# QUAD WIDE v18 Android APK Builder

GitHub ActionsでQUAD WIDE v18のAndroid APKを作成するための一式です。

## 内容
- QUAD WIDE v18 Web版をAndroid WebViewに組み込み
- アプリ名：QUAD WIDE v18
- versionCode：18
- versionName：18.0
- パッケージ名：com.kou.quadwidev18
- v18アイコン反映済み

## GitHubでの作成手順
1. このZIPをPCで展開する
2. GitHubで新規リポジトリを作成する
3. 展開後の中身をすべてアップロードする
   - `.github`
   - `app`
   - `build.gradle`
   - `settings.gradle`
   - `README.md`
   - `QUAD_WIDE_v18_icon_512.png`
4. Commit changes
5. Actions → Build QUAD WIDE v18 APK を実行
6. 成功後、Artifacts の `QUAD-WIDE-v18-debug-apk` をダウンロード
7. ZIPを展開し、`app-debug.apk` をAndroid端末へインストール

## 注意
ZIPファイルそのものではなく、展開した中身をGitHubへアップロードしてください。


## 確定版更新
- Web版 v18 タイトル・判定最終修正版をAndroid WebView assetsへ反映。
- 白毛馬アイコンをAndroidランチャーアイコンへ反映。
- アプリ名：QUAD WIDE v18


## QUAD WIDE v18 最終確定版
- Web版最終確定デザインをAndroid WebView assetsへ反映。
- 入力領域余白削減、Wide45 Balance 発動条件カード拡大を反映。
- 白毛馬アイコンをAndroidランチャーアイコンへ反映。
- アプリ名：QUAD WIDE v18


## QUAD WIDE v18 入力表横幅最適化版
- Web版 v18 入力表横幅最適化版をAndroid WebView assetsへ反映。
- 「馬番」「単勝」「複勝下限」「複勝上限」の列幅を縮小。
- 入力表を横スクロールなしで収めやすいように調整。
- 白毛馬アイコンをAndroidランチャーアイコンへ反映。
- アプリ名：QUAD WIDE v18
