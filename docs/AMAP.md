# 高德地图接入

## 个人开发者申请

1. 打开[高德开放平台控制台](https://console.amap.com/dev/key/app)，登录或注册。账号持有人选择个人认证，按页面要求填写并验证姓名、手机号、邮箱等信息。[个人认证说明](https://lbs.amap.com/faq/account/certification/39670)
2. 在「应用管理」创建应用并添加 Key。[JS API 2.0 申请说明](https://lbs.amap.com/api/javascript-api-v2/prerequisites)

| 控制台字段             | 建议填写                                               |
| ---------------------- | ------------------------------------------------------ |
| 应用名称               | 时光地图                                               |
| Key 名称               | ChronoMap-Web                                          |
| 服务平台               | Web 端（JS API）                                       |
| 域名白名单             | `chronomap-wuhan.dazzlingmodel.chatgpt.site`           |
| 应用用途（如要求填写） | 个人非商业的武汉城市历史档案，展示高德底图和地点标记。 |

3. 在控制台确认个人账号对项目用途开放的服务权益和额度。申请成功后会生成 Web Key 和配套安全密钥，请分别保存。域名白名单使用当前公开站点的主机名。[白名单说明](https://lbs.amap.com/faq/js-api/map-js-api/create-project/46515)

## 上线验收

目前公开站点承载静态档案。启用真地图还需配置生产 HTTPS 代理，并用获准的 Web Key 和代理地址构建。`VITE_AMAP_WEB_KEY` 是浏览器使用的 Key。`AMAP_JS_SECURITY_CODE` 只放在本机 `.env.local` 或生产代理的密钥配置中。

- 从白名单域名打开首页，验收底图及下方三个 POI 标记。
- 搜索或筛选档案，再点击标记，核对地点选择与结果列表联动。
- 模拟 SDK 或点位服务失败，确认地点档案、专题、影像和来源仍可浏览。

## 本机开发

1. 在项目根目录把 `.env.example` 复制成 `.env.local`。
2. 填写和站点域名匹配的 Web 端 `VITE_AMAP_WEB_KEY`，以及其配套 `AMAP_JS_SECURITY_CODE`。后者由 Vite 开发代理读取。
3. 保持 `VITE_AMAP_SERVICE_HOST=/_AMapService`，执行 `npm run dev`，打开 Vite 显示的回环地址。

缺少公开配置时首页使用列表模式。地图脚本或初始化失败时仍可搜索、筛选和打开档案。点位读取失败时只展示可用点位。

## 临时前端直连测试

仅用于短期联调。在不提交的 `.env.local` 中设置 `VITE_AMAP_WEB_KEY` 和 `VITE_AMAP_TEST_SECURITY_CODE`，并将 `VITE_AMAP_SERVICE_HOST` 留空。执行构建并部署到已授权的测试域名。直连安全密钥会进入浏览器可读的构建产物，不得作为正式发布凭据。测试后注销该 Key 并重新构建无测试密钥的版本。

设置代理地址时优先使用代理；默认无凭据的发布仍然使用列表模式。

## 构建与代理

`npm run build` 生成静态产物。部署方需在站点服务端挂载 `/_AMapService`（或在 `VITE_AMAP_SERVICE_HOST` 指定一个以 `/_AMapService` 结尾的 HTTPS 代理 URL）。参照高德文档，把服务请求发往高德对应主机，并在服务端写入 `jscode`。同源代理可以避免额外的跨域配置。Vite 开发代理面向本机开发，可复用相同的 URL 约定。部署服务端的安全密钥从自身的环境变量或密钥存储读取。

开发与 CI 中的模拟 SDK 覆盖地图初始化、标记、筛选、相机和脚本失败回退。接入真实环境时，用获准域名验证底图和三个点位的可用性。

[高德 JS API 安全密钥文档](https://lbs.amap.com/api/javascript-api-v2/guide/abc/jscode) · [高德地点详情查询示例](https://lbs.amap.com/demo/javascript-api-v2/example/poi-search/details-search)

## 首批点位

- 江汉关博物馆使用沿江大道 129 号的博物馆 POI。[高德地图](https://ditu.amap.com/place/B001B08BC3)
- 汉口水塔使用中山大道与前进五路交会处的水塔 POI。[高德地图](https://www.amap.com/place/B001B18OIZ)
- 黎黄陂路街区使用沿江大道 162 号的街头博物馆作为参考点，表示街区沿江入口附近。[高德地图](https://ditu.amap.com/place/B001B0B59E)

高德 POI 结果直接用于同坐标系底图，无需转换。仓库保存 POI ID、位置精度和引用，浏览器在单次地图会话内使用坐标。

## JSAPI Skills 应用与演进

参考[高德官方 JSAPI Skills](https://github.com/AMap-Web/amap-skills)及[官方地图交互指南](https://lbs.amap.com/api/javascript-api-v2/guide/map/map-bind)、[地图控件指南](https://lbs.amap.com/api/javascript-api-v2/guide/overlays/toolbar)。本轮应用滚轮缩放、双击缩放、双指缩放、ToolBar、Scale 和 MapType。保持 SDK 单次加载、按需声明插件及销毁地图实例；控件失败不影响档案浏览。

后续按历史档案用途演进：可信坐标和 POI 校核、LabelMarker 或聚合改善密集标注、经考证的历史范围及路线、自有授权历史地图图层和今昔对照。现代卫星图不能当作历史影像；不凭空添加历史边界、坐标或图层。不额外引入统计埋点或导航功能。
