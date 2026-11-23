# ChronoMap v1.0.1 私有版

武汉城市档案 v1.0.0 收录 100 处已核验地点、124 条事件、38 项来源、8 张开放许可影像和 6 个专题。可联合使用关键词、年代、类别和所在区筛选，专题每站附原始出处。新增市政府公报名录档案和《从里分到民众乐园》专题。

v1.0.1 为地点与专题新增复制页面链接，发布时提供两个压缩包。

- `ChronoMap-v1.0.1-pages.zip` 是 Cloudflare Pages 直接上传包，使用平台分配的免费网址即可。详见[部署说明](https://github.com/AureliusWu/Map/blob/v1.0.1/docs/DEPLOYMENT.md)。
- `ChronoMap-v1.0.1.zip` 用于本机离线浏览。解压后用 Node.js 24 运行 `node scripts/serve-preview.mjs`，打开 <http://127.0.0.1:4174>。

预览包随附网页与影像，可在本机离线浏览。真实高德地图联调需要项目 Web Key、相应安全密钥及授权域名。图片来源见 [影像署名](MEDIA_CREDITS.md)。

稳定版由 GitHub Actions 在私有仓库检查内容门槛、构建和浏览器交互后打包。源码提供 SQLite 编辑和人工审核；离线预览包包含浏览页面与授权图片。
