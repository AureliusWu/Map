# 档案采编

## 从来源到档案

1. 在 `content/sources/` 记录原始出处、机构、访问日期及对应段落。
2. 在 `content/places/` 新建地点，附来源 ID。与地点有关的事件和影像分别进入 `content/events/` 和 `content/media/`，在地点与对应档案中登记双向关联。
3. 核查事件的实际年份及时间精度。图片许可在文件原页逐张核对，并保留作者、许可链接、使用方式和处理说明。
4. 执行 `npm run check` 与 `npm run check:release`，然后在浏览器查验详情、图片及出典。PR 写明核查范围和未确定的字段。

## 专题

在 `content/stories/` 选取至少两个不同的地点，并按阅读顺序填 `steps`。每站引用属于该地点的事件 ID。专题页直接呈现事件已有的历史表述、时间精度与来源。编辑导语用于提示如何阅读和比较史料。

## 预览页面

构建为地点与专题生成独立 HTML 页头，含标题、摘要及分享元数据。私有预览包的页面带有 `noindex,nofollow`。

## 本地编辑台

安装依赖后运行 `npm run editor`，在本机打开 <http://127.0.0.1:4175>。首次启动从当前仓库初始化 SQLite，后续草稿保存在 `.chronomap/editor.sqlite`。`CHRONOMAP_EDITOR_DB` 可指定独立数据库。事件和影像保存时会同步修改所属地点的关联。编辑台保留既有的坐标、旧称年代与专题记录。这些字段目前通过仓库文件维护。

从编辑台下载 JSON，运行 `npm run content:unpack -- chronomap-content.json ./待核验内容` 导出到一个新目录。把已人工核验的改动复制回仓库相应目录，同时提交关联档案与新增的授权影像文件。用下列检查完成入库，再开 PR。

```sh
npm run check
npm run check:release
npm test
npm run build
```

影像审计显示已登记的许可、署名及权利文件链接。逐张核对原页的许可和权利人后，再勾选允许复用。上传图片文件由仓库工作流处理。
