# Premapper

オリエンテーリング用のベースマップをブラウザーで作成し、[Omap Studio](https://omap.studio/) の地図ファイル（`.oms`）として保存する Web アプリです。日本国内の地図・標高データを使い、地図を見ながら出力範囲を決め、等高線やベース地物をまとめられます。

## 機能

- MapLibre GL JS 上で地図をプレビューし、ISSprOM 2019（1:4,000）または ISOM 2017-2（1:10,000）の表示に切り替え
- 産総研シームレス標高（統合 DEM）、国土地理院 DEM1A / DEM5A / DEM5B / DEM5C、Mapterhorn から標高データを選択
- 等高線間隔（1 m、2 m、2.5 m、5 m、10 m）、補助曲線の出やすさ、保存時の等高線取得ズームを設定
- データソースごとの地物表示を切り替え、プレビューと保存する `.oms` の両方に反映。各項目にはソースのスキーマ定義と、対応する OMS 記号のコードと名前を表示
- 自由な範囲、または A5 / A4 / A3 の縦横サイズで出力範囲を指定。範囲は地図上で移動・リサイズ・回転でき、指定した縮尺の紙面寸法に合わせて出力
- 平面直角座標系を出力範囲または表示中心から自動判定
- 地形・等高線に加えて、道路、建物、水域、植生などのベース地物を地図規格に合わせて出力。ISOM は一般用道路の中心線を使い、ISSprOM は舗装区域と道路縁を表示
- 出力範囲を指定した場合、偏角情報を使った回転と磁北線を設定
- Omap Studio 形式（`.oms`）として保存

起動時の初期値は ISOM 2017-2、産総研シームレス標高、等高線間隔 5 m です。

## 使い方

1. アプリを開き、地図を移動して対象地域を表示します。
2. 地図規格、標高データ、等高線間隔などを設定します。
3. 必要に応じて「範囲選択」を押し、範囲を配置します。用紙サイズと向き、範囲の回転を調整できます。「磁北を取得して回転」で、選択した偏角に合わせて範囲を向けられます。
4. 地図の読み込みが終わったら「地図を保存」を押し、ファイル名を指定します。
5. 出力した `.oms` を [Omap Studio](https://omap.studio/) で開き、内容と位置合わせを確認します。

範囲を指定しない場合は、現在の表示範囲を保存します。地図の読み込み完了後に保存してください。表示範囲からの保存には、ISSprOM はズーム 15 以上、ISOM はズーム 14 以上が必要です。範囲を指定した保存では、表示ズームに関係なく指定範囲のデータを取得します。

## 開発

### 必要なもの

- Node.js と npm。npm 12 以降では Git 依存の取得が既定で無効なため、このリポジトリの `.npmrc` で `package.json` に書いた Git 依存だけを許可しています。
- 依存パッケージは GitHub から取得します。[maplibre-contour-formlines](https://github.com/tjmsy/maplibre-contour-formlines) と [optbv-roadpolylgon](https://github.com/tjmsy/optbv-roadpolylgon) です。

```sh
npm install
npm run dev
```

表示されたローカル URL をブラウザーで開きます。

### 確認用コマンド

```sh
npm run typecheck
npm run lint
npm run format
npm test
npm run build
```

ビルド結果のプレビューは `npm run preview` で起動できます。

### GitHub Pages

`main` への push で [.github/workflows/pages.yml](.github/workflows/pages.yml) がビルドし、GitHub Pages に公開します。初回はリポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** に設定してください。

公開 URL の例: https://tjmsy.github.io/Premapper/

## データと帰属表示

アプリは外部の地図・標高データを読み込みます。利用条件は各提供元で確認してください。対象は日本国内です。

- 背景地図・植生: [OpenFreeMap](https://openfreemap.org/)
- 最適化ベクトルタイル（地物）: [国土地理院](https://github.com/gsi-cyberjapan/optimal_bvmap)
- 標高: [産総研シームレス標高タイル](https://tiles.gsj.jp/tiles/elev2/index.html#h_mixed)、[国土地理院 標高タイル](https://maps.gsi.go.jp/development/ichiran.html#dem)、[Mapterhorn](https://mapterhorn.com/data-access/)
- 磁気偏角: 国土地理院の磁気図、または世界磁気モデル。出典リンクはアプリ内に表示されます。

## ライセンス

このプロジェクトのライセンスは [GNU GPL v3](LICENSE) です。地図データ、標高データ、テンプレートおよび依存ライブラリには、それぞれ個別の利用条件が適用される場合があります。
