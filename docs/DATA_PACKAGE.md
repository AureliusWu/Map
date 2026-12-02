# 城市资料包

「关于」页提供可下载的 `/data/<城市 ID>.json`。离线包包含同一份数据。外部机构的原图通过各条影像的出处访问。

| 字段            | 内容                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------ |
| `format`        | 固定为 `chronomap-city`                                                                                      |
| `schemaVersion` | 当前为整数 `1`                                                                                               |
| `city`          | `id` 为小写连字符 ID，`name` 为城市名，`region` 为上级地区名，`districts` 按显示顺序列出行政区及适用的管理区 |
| `content`       | `places`、`events`、`media`、`sources` 和 `stories` 五组已编目的资料                                         |

内容校验检查实体的 ID 和交叉引用。地点里的行政区须在城市资料中登记。年份按原证据的精度记录。媒体编目中的 `reuseAllowed`、`licenseUrl`、`attribution` 与 `referenceUrl` 指明各条影像的重用状态。

`city.districtGroups` 可选。每个分区以 `id`、`name` 和 `districts` 登记，可用于地点档案和影像馆的 `town` 筛选。行政区须已登记，且最多分配给一个分区。跨区地点按其涉及的行政区进入相应分区。

武汉以汉口、武昌、汉阳为三个档案浏览方向，分别纳入周边行政区。地点的行政区以各自档案记录为准，三镇名称用于按片区查阅。三镇地理背景见[武汉市地方志工作办公室《武汉市情》](https://dfz.wuhan.gov.cn/sqgk/whsq/)。

## 用一座城市的资料构建

1. 先运行 `npm run build`，然后将导出的 `dist/data/wuhan.json` 解包到新目录。

   ```bash
   npm run content:unpack -- dist/data/wuhan.json ./wuhan-catalog
   mkdir -p ./wuhan-catalog/public
   cp -R public/media ./wuhan-catalog/public/
   CHRONOMAP_CITY_DIR=./wuhan-catalog npm run build
   ```

2. 为另一座城市更新 `city.json` 和五个资料目录，将允许复用的媒体按 `localPath` 放入该资料目录的 `public/media`。使用相同的 `CHRONOMAP_CITY_DIR` 环境变量运行 `npm run dev` 或 `npm run build`。
3. 在 PowerShell 中用 `$env:CHRONOMAP_CITY_DIR = '.\wuhan-catalog'` 设置目录。运行 `npm run build` 后，用 `npm run preview` 检查对应城市的首页和影像馆。

每次构建选择一个城市。地点和专题保持原路由约定，站点标题、影像馆和 JSON 地址按所选城市生成。档案编辑台的旧版无包头 JSON 继续使用原解包命令。
