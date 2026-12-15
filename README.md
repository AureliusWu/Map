# 时光地图 ChronoMap

武汉的城市历史档案，收录地点和逐条带出处的历史时间轴。地点档案和影像馆可按汉口、武昌、汉阳三镇分区与所在区筛选。高德地图可选，基础浏览无需账号或地图凭据。[GitHub Pages](https://aureliuswu.github.io/Map/) · [ChatGPT Sites](https://chronomap-wuhan.dazzlingmodel.chatgpt.site/)

## 本地运行

需要 Node.js 24.x、npm。安装后打开终端显示的本地地址。

```bash
npm ci
npm run dev
```

## 检查与生产预览

```bash
npm run check
npm run test
npm run build
npx playwright install chromium
npm run e2e
npm run preview
```

`check` 包含格式、lint、strict 类型与资料校验。可以用 `npm run format` 自动整理格式。构建产物在 `dist/`。Playwright 对构建产物启动本地预览服务。若下载浏览器受限，可设置 `PLAYWRIGHT_CHROMIUM_EXECUTABLE` 为现有 Chromium 可执行文件的绝对路径：

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npm run e2e
```

静态站点优先提供地点和专题各自的 HTML，再将其余应用路由回退至 `index.html`。静态文件直接按原路径提供。Vite 的 `preview` 只用于本地预览。

发布候选可通过 `npm run check:release` 验证内容下限。私有预览包与使用说明见 [发布候选说明](docs/RELEASE_CANDIDATE.md)。

维护前先读 [AGENTS.md](AGENTS.md)。[CI](.github/workflows/ci.yml) 使用锁文件安装依赖，并检查资料、构建产物与 Chromium 回归。

## 网站部署

两个公开入口独立发布。GitHub Pages 版可用 [deployment.json](https://aureliuswu.github.io/Map/deployment.json) 核对线上版本和提交，不能据此推断 Sites 版的版本。

Release 的 `-pages.zip` 可直接上传至 Cloudflare Pages，使用平台分配的 `.pages.dev` 网址。详见[部署说明](docs/DEPLOYMENT.md)。

## 增补资料

运行 `npm run editor`，打开 <http://127.0.0.1:4175> 新增或编辑本地草稿、核对影像许可与导出内容。详见 [档案采编流程](docs/CONTENT_WORKFLOW.md)。

1. 先在 `content/sources/` 加来源 JSON，记录题名、机构、原文链接、访问日期及支撑的事实。
2. 在 `content/places/` 加地点，在 `content/events/` 加事件 JSON。每个文件写一个对象，ID 全库唯一，地点 slug 唯一。通过 `sourceIds`、`eventIds` 和 `placeId` 建立引用。
3. 经授权的图片元数据放入 `content/media/`，本地图片放入 `public/media/`。提交前运行 `npm run check` 和 `npm run build`。
4. 时间精度与权限字段详见 [内容政策](docs/CONTENT_POLICY.md)，现有 JSON 可作为格式样例。

## 城市资料包

从站点「关于」页下载带版本的城市 JSON。资料包可以解开、补充并用于构建另一套城市档案站。[资料包格式与本地构建](docs/DATA_PACKAGE.md)

## 史料研究

在「史料研究」用关键词、年份或区间检索，用关联图谱查看出处。可下载带版本的城市关系快照。[关系数据格式](docs/RESEARCH_DATA.md) · [v3.0 计划](docs/V3_PLAN.md)

## 地图配置

未配置高德代理时，首页按当前筛选列出有高德引用的档案点位，支持前后切换和点位链接。可选择「站内预览高德地图」或在新窗口打开，只有主动点击才访问高德，位置以现代地点或参考点标注。没有已核对点位的档案可自行搜索同名地点。

本地启用站内地图时，将 `.env.example` 复制为 `.env.local`，填写高德 Web Key 和服务端安全密钥。使用 `npm run dev` 经本机代理访问。构建产物仅包含公开 Web Key 和代理地址。生产环境的代理配置见 [高德接入说明](docs/AMAP.md)。

[架构](docs/ARCHITECTURE.md) · [v2.0 更新计划](docs/V2_PLAN.md) · [三年产品规划](docs/PRODUCT_ROADMAP.md)

## 许可

本仓库自有的程序代码、样式、测试及构建配置采用 [MIT 许可](LICENSE)。地图档案、史料、影像、地图底图与其他资料沿用各自的条款。影像许可和署名见 [影像来源与许可](docs/MEDIA_CREDITS.md)，史料使用见 [内容政策](docs/CONTENT_POLICY.md)。
