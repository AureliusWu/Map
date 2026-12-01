# ChronoMap v2.0.1

连续切换影像类型与年代时，保留两项筛选操作。新增浏览器回归用例。

武汉影像馆可按拍摄年代、地点和所在区筛选，支持把条件保存在网址中。站内可查看 24 张有复用依据的照片，另有 7 条馆藏与史料入口，包括 1911 年汉口火车站、1931 年洪水中的江汉关和 1957 年武汉长江大桥通车。

新增约 1871–1872 年的旧黄鹤楼照片。影像附署名、原图和许可，来源记录保留 Commons 文件页与大英图书馆目录的日期差异。[影像署名](MEDIA_CREDITS.md)

武汉档案共有 100 处地点、124 条事件、62 项来源和 6 个专题。「关于」页提供城市 JSON 下载，可用相同格式整理资料并以独立的城市目录构建站点。[资料包规范](DATA_PACKAGE.md) · [v2.0 更新计划](V2_PLAN.md)

- `ChronoMap-v2.0.1-pages.zip` 可上传至 Cloudflare Pages。[部署说明](https://github.com/AureliusWu/Map/blob/v2.0.1/docs/DEPLOYMENT.md)
- `ChronoMap-v2.0.1.zip` 用于本机离线浏览。解压后用 Node.js 24 运行 `node scripts/serve-preview.mjs` 并打开 <http://127.0.0.1:4174>。馆藏原图由来源网站提供，打开外链需要网络。

真实高德地图启用需 Web Key、生产安全代理和获准域名。[高德接入](AMAP.md)
