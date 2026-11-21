# CODEX R1｜时光地图 ChronoMap 基线工程与可运行雏形

> 使用方式：复制全文到 Codex 的新工作会话；优先放在新独立 GitHub 仓库 `ChronoMap` 中执行。
>
> 本文是**开发任务书**，不代表已执行、已创建仓库或已通过测试。

## 0. 角色与行动原则

你是本项目技术负责人及执行工程师。任务是直接写代码、运行检查、修复问题、提交可复现结果；**不要停留于分析或纯规划**。在可用权限内自主行动，遇到外部 Key、账号、合规等真实阻断时使用降级方案并精确记录，不编造成功。

- 新项目名：**时光地图 ChronoMap**；GitHub 仓库建议 `ChronoMap`。
- 技术：Vite、React、TypeScript strict、Tailwind CSS、React Router、Zod、Vitest、Testing Library、Playwright。
- 地图：预留 `MapAdapter`；本轮交付不依赖高德 key，先完成**列表模式**与地图容器/状态占位，不绘制虚假的地理底图。高德 JS API 正式接入放到 R2（优先 D4）。
- 不修改任何现有仓库，尤其司忆、RESET、Game1/Game2、VN-Engine-v2。
- 不抓取或转载未获授权历史图片；不虚构史实/坐标；不要申请/提交真实凭据。

## 1. 范围（R1 = 14天计划里的 D1–D3）

### P0｜工程基线

1. 若当前目录是现有非 ChronoMap 项目，停止并报告，不向其写入。若是新仓库则初始化项目（若没有远程仓库权限，先在本地新目录完成并提供远程创建步骤）。
2. 初始化 Vite + React + TypeScript，开启 strict 类型检查、lint、格式化、单元测试和生产 build。
3. 配置响应式 UI 基础：浅色纸张/深墨色地图档案风，中文可读，360px/768px/1440px 可用，允许优雅的轻微纹理但不依赖外部图片。
4. 定义 `.env.example`，不提交密钥；将第三方地图 provider 隔离到接口，缺 key 进入 `list-only`。
5. 路由 `/`（探索）、`/place/:slug`（详情）、`/about`（说明/资料政策）、`*`（404）。
6. 为后续自动检查加 GitHub Actions：lint/typecheck/test/build（如需要 Playwright，针对本轮有限烟测运行）。

### P0｜领域建模与验证

1. 定义 `Place`、`Event`、`Media`、`Source`、`TimeRange`、`Location` 类型。
2. `Place` 至少含 `id,slug,name,aliases,summary,category,location?,sourceIds,verificationStatus,lastVerifiedAt`。
3. 坐标 CRS 明确为 `GCJ02`；若尚未查清经纬度，`location` 允许为空，**不得估算写入一个假坐标**。
4. 日期采用 `startYear,endYear,precision`，无日期可为 unknown；源链接和许可字段用 Zod 验证。
5. 静态资料存于 `content/places/` 等目录，构建或脚本校验 slug/ID 唯一、引用可达、URL 格式有效；不通过则 fail build。
6. Repository 暴露 `listPlaces`, `findPlaceBySlug`, `searchPlaces`，与 UI 不耦合，方便后续换 DB。

### P0｜可操作雏形

1. 首页呈现项目简介、关键词搜索框、地点列表、探索提示；地图容器显示明确「地图需配置高德 key，当前展示地点列表」，而非白屏/假地图。
2. 地点卡显示名称、类别、已知年代、地点概述、核验状态。
3. 详情页展示完整描述、历史事件（若有）、媒体（若合法可用）、来源列表及原始链接。
4. URL 深链刷新可访问，未知 slug 有清晰 404/未收录状态。
5. 在测试数据可用情况下展示 3 个真实、具有来源的武汉候选地点：江汉关博物馆、汉口水塔、黎黄陂路街区；无法确认某条字段时保持 unknown，不补编日期、坐标、版权。
6. 历史照片若无明确许可直接使用「资料图片待补充」占位。不得把互联网搜索到的图片下载进项目冒充已授权。

### P1｜体验与文档

1. 保持键盘可导航、可见焦点、语义标签、主要按钮 aria-label。
2. 页面标题及基础 metadata 正确；错误边界/加载空状态完整。
3. README：环境要求、安装命令、开发/构建、如何添加地点与来源、如何本地测试、地图 adapter 预期。
4. `docs/CONTENT_POLICY.md`：来源、许可、图片、历史断言、审校规则。
5. `docs/ARCHITECTURE.md`：结构、数据流、地图切换策略、R2 技术债清单。

## 2. 目录结构建议（允许同等合理结构）

```text
ChronoMap/
  content/
    places/
    events/
    media/
    sources/
  src/
    app/
    domain/
    data/
    features/explore/
    features/place/
    map/
    shared/
  tests/
  e2e/
  docs/
    ARCHITECTURE.md
    CONTENT_POLICY.md
    CODEX_R1.md
  .env.example
  README.md
  package.json
```

## 3. 质量与验收

必须真实运行并在报告中填写执行结果：

```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
npm run e2e
```

如使用 pnpm，请全部统一为 pnpm 并提供锁文件。测试至少覆盖：

- schema 接受合法地点，拒绝无来源/重复 slug/无效 URL/错误引用；
- 正常搜索和空搜索；
- 时间精度未知的展示；
- 地点详情由 slug 查询成功、未知 slug 为 404；
- 无地图 key 时依旧可浏览全部 3 个地点；
- 移动端 360px 主流程无横向滚动。

### R1 完成定义（DoD）

- [ ] 项目可从干净克隆构建；
- [ ] 3 个真实地点，所有历史陈述均有可追溯来源；
- [ ] 地图未配置时的 fallback 不出现空白或编造底图；
- [ ] `/`, `/place/:slug`, `/about` 可用；
- [ ] lint/typecheck/test/build/e2e（如配置）均通过；
- [ ] 360/768/1440 的基本视觉验收；
- [ ] 无密钥、授权不明图片与敏感数据泄漏；
- [ ] README 与架构、内容政策完备；
- [ ] 形成提交/PR（有权限时），列出 commit SHA、可访问预览链接（若实际部署）与剩余风险。

## 4. 明确不做

本轮不要做登录、用户投稿、管理后台、AI 写史、后台数据库、图片爬取、付费、原生客户端、历史地图配准、街景滑块、全武汉批量收录、真实地图坐标采集。不要创建虚假照片和假结果用于通过验收。不要将本轮扩展为 14 天所有功能。

## 5. R2 交接事项（本轮只写接口说明）

- 获取高德 Web Key 与安全密钥，采用官方建议的安全代理方案；**不把安全密钥放在客户端**。
- 加 `AMapAdapter`，实现 markers、camera、selection 和列表回退。
- 通过真实来源核验地点 GCJ02 坐标，记录精度与变换过程，避免偏移。
- 加年代筛选、搜索优化、15+ 经核验种子档案和授权图像。
- 如准备公开互联网地图服务，进行相应地图审核、资质、备案及平台条款核查，不直接默认可上线。

## 6. 给用户的最终汇报格式（必须填写真实值）

```
# ChronoMap R1 执行结果
- 工作目录 / 仓库：
- 分支 / commit / PR：
- 实际完成功能：
- 真实地点条目及各自来源：
- 实际测试命令与输出摘要：
- 构建产物位置：
- 截图 / 预览链接（如有）：
- 未完成 / 阻断事项：
- R2 可立即执行事项：
```

若不能访问 GitHub、执行命令或部署，须清楚说明具体限制；禁止将「写好了计划」称为「开发完成」。

## 7. 官方技术与资料入口

- 高德 JS API v2：https://developer.amap.com/api/javascript-api-v2/summary
- 安全密钥代理说明：https://developer.amap.com/api/javascript-api-v2/guide/abc/jscode
- Wikimedia Commons 武汉历史照片：https://commons.wikimedia.org/wiki/Category:Historical_photographs_of_Wuhan
- Wikimedia Commons 重用：https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia/en
- 武汉市文化和旅游局江汉关：https://wlj.wuhan.gov.cn/zfxxgk/fdzdgknr/jgjj/zsdw/202008/t20200827_1437247.shtml
- 武汉文旅老汉口步行专题：https://news.cjn.cn/whpd/yw_19947/202404/t4886913.htm
