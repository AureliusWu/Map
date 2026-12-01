# 2026-12-01 影像补充批次

## 复核结果

初始 13 张候选照片均已下载、转换并逐张查看仓库中的 WebP。核对 Commons 原始文件页的日期、作者、许可及实际画面后，保留 11 张，覆盖 8 个此前无影像地点。保留文件及出处见 [批次清单](media-batch-20261201.json) 和 [影像署名](MEDIA_CREDITS.md)。

- 古德寺 2007：寺院建筑正面。
- 宝通寺 2015：寺内传统建筑。
- 归元寺 2006：入口建筑。
- 长春观 2011：武珞路街景与寺观。
- 黄鹤楼 2006、2024：两种视角的现存楼阁。
- 武汉长江大桥 2007、2023：桥下近景与黄鹤楼远眺；2007 年照片有 Commons 的 Flickr 许可复核记录。
- 江汉关 2019：钟楼及大楼外观。
- 起义门 2023：南北两面，均为 CC0。

两张暂缓：古德寺 2019、晴川阁 2019。Commons 文件页标注 Sherbet、CC BY 2.5，但来源为第三方 Lofter 转载，原始许可链尚未独立确认；移除本地文件、媒体记录和展示引用，不列入合格清单。候选文件页：

- https://commons.wikimedia.org/wiki/File:Gude_Temple,_Wuhan,_Hubei,_China1.jpg
- https://commons.wikimedia.org/wiki/File:Qingchuan_Pavilion,_Hubei,_China.jpg

江汉关 1938 年前照片因作者及原始发表信息不明确，本批不复制。各照片未核验匹配机位，不启用滑动对比。

## 导入与检查

运行：`python -m pip install Pillow`，然后在仓库根目录执行 `python scripts/import-reviewed-media.py`。导入器下载原始文件、按 EXIF 方向调整、保留完整画面缩放为 WebP，写入媒体、来源和地点引用。逐张导入，已完整导入的记录跳过；失败或 ID 冲突时停止。完成后执行 `npx prettier --write content`、`npm run check`、`npm run test`、`npm run build` 和 `npm run e2e`。更新署名表并进行最终复核。

初次导入作业：https://github.com/AureliusWu/Map/actions/runs/46656813616。临时导入 workflow 不进入主分支；以当前 PR 的最新 CI 结果为准。
