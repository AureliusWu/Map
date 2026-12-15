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

- 从白名单域名打开首页，验收底图及资料包中已配置的 POI 标记。当前基线为 14 处。
- 搜索或筛选档案，再点击标记，核对地点选择与结果列表联动。
- 切换实时路况并检查开关状态。桌面和手机分别触发定位，核对首次授权、拒绝和定位后复位。到访入口核对高德页显示的地点名称和地址。
- 模拟 SDK 或点位服务失败，确认地点档案、专题、影像和来源仍可浏览。

## 本机开发

1. 在项目根目录把 `.env.example` 复制成 `.env.local`。
2. 填写和站点域名匹配的 Web 端 `VITE_AMAP_WEB_KEY`，以及其配套 `AMAP_JS_SECURITY_CODE`。后者由 Vite 开发代理读取。
3. 保持 `VITE_AMAP_SERVICE_HOST=/_AMapService`，执行 `npm run dev`，打开 Vite 显示的回环地址。

缺少公开配置或地图脚本、初始化失败时，首页仍可搜索、筛选和打开档案，也可在地点索引中按当前筛选切换已核对的高德点位。通过 `pin` 分享点位；切换筛选会清除上次选中项。[高德标注页](https://amap.com/ssr/doc/embed-map)可站内预览或通过新窗口打开，只使用档案中的 POI ID，不读取或缓存坐标。未核对点位的档案只用资料中的名称和城市提供[高德同名搜索](https://lbs.amap.com/api/uri-api/guide/search/search)入口，不能据此断言历史位置。用户打开外链或点击「站内预览高德地图」才会访问高德。预览仅使用当前所选点位的高德官方单点标注页，使用默认平台底图，不代表历史范围。点位切换、筛选、刷新或关闭后需重新点击；预览支持手动重载，外链、地址复制和档案仍可独立使用。跨域页面无法可靠判定底图加载成功，请按实际图钉、地点名称及地址核对。

代理正常时优先使用站内地图，点位读取失败时只展示可用点位。

## 从临时直连迁移

移除旧 `VITE_AMAP_TEST_SECURITY_CODE`，切换到服务端代理，或清空 `VITE_AMAP_WEB_KEY` 使用列表。开发服务器和静态构建均拒绝非空测试码及缺少有效代理的 Web Key，避免 Vite 自动将旧变量注入浏览器模块。以前浏览器可见的测试凭据应在控制台停用或轮换；撤下网页不能让已经公开的凭据失效。

## 构建与代理

`npm run build` 生成静态产物。部署方需在站点服务端挂载 `/_AMapService`（或在 `VITE_AMAP_SERVICE_HOST` 指定一个以 `/_AMapService` 结尾的 HTTPS 代理 URL）。参照高德文档，把服务请求发往高德对应主机，并在服务端写入 `jscode`。同源代理可以避免额外的跨域配置。Vite 开发代理面向本机开发，可复用相同的 URL 约定。部署服务端的安全密钥从自身的环境变量或密钥存储读取。

开发与 CI 中的模拟 SDK 覆盖地图初始化、标记、筛选、相机、路况开关、主动定位和脚本失败回退。接入真实环境时，用获准域名验证底图、点位及新增操作。

[高德 JS API 安全密钥文档](https://lbs.amap.com/api/javascript-api-v2/guide/abc/jscode) · [高德地点详情查询示例](https://lbs.amap.com/demo/javascript-api-v2/example/poi-search/details-search)

## 首批点位

- 江汉关博物馆使用沿江大道 129 号的博物馆 POI。[高德地图](https://ditu.amap.com/place/B001B08BC3)
- 汉口水塔使用中山大道与前进五路交会处的水塔 POI。[高德地图](https://www.amap.com/place/B001B18OIZ)
- 黎黄陂路街区使用沿江大道 162 号的街头博物馆作为参考点，表示街区沿江入口附近。[高德地图](https://ditu.amap.com/place/B001B0B59E)

高德 POI 结果直接用于同坐标系底图，无需转换。仓库保存 POI ID、位置精度和引用，浏览器在单次地图会话内使用坐标。

## JSAPI Skills 应用与演进

参考[高德官方 JSAPI Skills](https://github.com/AMap-Web/amap-skills)及[官方地图交互指南](https://lbs.amap.com/api/javascript-api-v2/guide/map/map-bind)、[地图控件指南](https://lbs.amap.com/api/javascript-api-v2/guide/overlays/toolbar)。本轮应用滚轮缩放、双击缩放、双指缩放、ToolBar、Scale 和 MapType。保持 SDK 单次加载、按需声明插件及销毁地图实例；控件失败不影响档案浏览。

## 地图操作与到访入口

- 实时路况默认关闭。开启时添加高德路况图层，关闭时移除。图层表达现代道路交通状态。[高德路况图层](https://lbs.amap.com/api/javascript-api-v2/tutorails/display-a-layer)
- 「定位到我」在点击后申请浏览器定位。定位点显示在本次地图会话中，复位时清除。拒绝授权或服务失败时仍可浏览档案。定位坐标不写入档案、链接或本地存储。[高德定位](https://lbs.amap.com/api/javascript-api-v2/guide/services/geolocation)
- 有高德 POI 引用的档案提供「在高德查看」。地图位置一栏继续标注参考点及史料来源，到访路线当前在高德页面继续。后续站内探索、算路和历史图层见[地图体验演进方案](MAP_EVOLUTION.md)。
