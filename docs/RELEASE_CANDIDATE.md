# ChronoMap v3.1.0

- 高德返回点位后即可在地图上定位和打开档案，未完成的查询继续在后台处理。切换筛选时，地图同步切换到当前档案组。
- 从搜索或筛选结果进入地点详情，跳转页内史料出处后返回，仍保留此前的筛选。来源、事件和影像的片段链接可直接打开。
- GitHub Pages 提供当前版本及部署提交。两份 ZIP 由主分支 CI 构建，并附有 SHA-256 校验文件。
- 更新 ESLint 使用的开发依赖 `cross-spawn` 至 7.1.2。[GitHub 安全公告](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)

武汉档案包括 100 处地点、124 条事件、31 项影像资料、75 项来源和 6 个专题。其中 24 张授权照片可在站内浏览，真实地图配置了 14 个点位。公开站点的高德接入仍处于测试阶段。[高德接入](https://github.com/AureliusWu/Map/blob/v3.1.0/docs/AMAP.md)

## 下载

- `ChronoMap-v3.1.0-pages.zip` 可上传至 Cloudflare Pages。[部署说明](https://github.com/AureliusWu/Map/blob/v3.1.0/docs/DEPLOYMENT.md)
- `ChronoMap-v3.1.0.zip` 支持离线检索、浏览图谱和下载关系数据。解压后用 Node.js 24 运行 `node scripts/serve-preview.mjs`，打开 <http://127.0.0.1:4174>。原始出处外链需联网。
- `SHA256SUMS.txt` 记录两份 ZIP 的摘要。
