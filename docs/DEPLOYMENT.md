# 使用 Cloudflare Pages 部署

Cloudflare Pages 会为站点分配免费的 `项目名.pages.dev` 网址，无需购买域名或配置 DNS。GitHub 私有仓库可用作发布包下载入口。网站访客使用 Pages 网址浏览，按默认公开站点访问。

## 首次部署

1. 从 [GitHub Releases](https://github.com/AureliusWu/Map/releases) 下载最新稳定版的 `ChronoMap-v版本-pages.zip`。
2. 登录 Cloudflare 控制台，在 Workers & Pages 选择创建 Pages 应用，并选择 Direct Upload。
3. 输入可用的项目名，把 `-pages.zip` 拖入上传区，完成部署。这个 ZIP 根目录就是 `index.html`，可以整包上传。
4. 打开分配的 `.pages.dev` 网址。验证首页搜索、手机布局、地点与专题链接的复制和刷新，以及图片加载。

例如，检查 `/place/jianghan-customs-museum` 与 `/stories/wuhan-1927-across-the-river`。Pages 优先服务匹配的 HTML 路由，其余页面由应用路由处理。

Pages 包内只有浏览站静态文件。编辑台和 SQLite 通过仓库源码在本机运行。档案模式无需地图凭据。配置站内地图前，按 [高德接入说明](AMAP.md) 安排服务端代理和域名授权。

## 更新

每次发布稳定版本后，在同一个 Pages 项目创建生产部署并上传新的 `-pages.zip`。需要回滚时，在部署记录中选回上一个成功的生产版本。

[Direct Upload 文档](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [回滚文档](https://developers.cloudflare.com/pages/configuration/rollbacks/)

## GitHub Pages

公开仓库可在 Settings → Pages 将 Source 设置为 GitHub Actions。`pages.yml` 在主分支更新时构建并发布 `/Map/` 子路径版本。高德域名白名单为 `aureliuswu.github.io`。

- 正式代理使用仓库 Actions variable `AMAP_SERVICE_HOST` 与 secret `AMAP_WEB_KEY`。变量填写已部署的 HTTPS 绝对地址，以 `/_AMapService` 结尾。配套安全密钥由代理运行环境保存。部署工作流将读取代理地址并检查构建产物。
- 未设置代理地址时发布 `point-directory` 本地点位索引与档案列表，即使仓库中仍有旧 Web Key 也不会写入前端。配置了代理但地址无效或缺少 Key 时停止部署。旧版测试安全码不再使用，曾经公开的测试凭据须由账号持有人轮换，不能靠重新构建撤销。不要回滚到使用前端直连的历史版本。
- 自动推送与手动部署都只接受 `main`。部署后两种模式均校验提交、版本及模式；点位索引模式另验手机选择点位、高德目标链接、无自动地图请求、搜索、档案和刷新。站内预览须在真实浏览器另验图钉、地名与缩放，代理模式另验真实地图、点位、滚轮和视野。

部署后可通过 `/Map/deployment.json` 核对版本、提交和 `mapMode`。主分支 CI 通过后会保留两份下载包及其 SHA-256 校验文件，供发布 GitHub Release 使用。
