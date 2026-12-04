# AGENTS.md

## 项目边界

- 时光地图（ChronoMap）是武汉城市历史档案。应用层在 `src/`；史料在 `content/`；经授权的静态图片在 `public/media/`。
- 保持汉口、武昌、汉阳分区、地点档案、时间轴、影像馆、专题和列表模式。地图未启用或 SDK 失败时，搜索、筛选和档案仍可用。
- 地点和事件用稳定 ID 引用原始史料。区分确切日期、约略时间和未查证口述；不编造坐标、历史边界、影像来源或许可。参见 [内容政策](docs/CONTENT_POLICY.md) 和 [采编流程](docs/CONTENT_WORKFLOW.md)。
- 高德配置使用 `.env.example` 的占位变量和本机或部署端密钥；不要提交真实密钥或把生产安全密钥写入浏览器构建。
- GitHub Pages 的 `/Map/` 与 ChatGPT Sites 独立发布。不要因推送源码声称任一站点已更新；GitHub Pages 以 `/Map/deployment.json` 的提交和版本核对。

## 开发与验收

- Node.js 24.x；安装用 `npm ci`，本地运行用 `npm run dev`。依赖改变需一并更新 `package-lock.json`。
- 基础检查：`npm run check`、`npm run test`、`npm run build`；发行候选再跑 `npm run check:release`。
- 浏览器回归：`npx playwright install chromium`、`npm run e2e`。模拟地图测试与授权域上实测分开报告；不把模拟通过当成线上地图验收。
- CI 门禁见 `.github/workflows/ci.yml`，默认以列表模式构建并打包，无需地图凭据。预览包发行和 Pages 站点部署各有独立条件。
- `dist/` 是生成物，`.chronomap/` 是本地编辑状态，不提交。其中资料公开前核对原始链接、署名和可复用权限。
