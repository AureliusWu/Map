# 2026-12-01 影像补充批次

已按 Commons 单张文件页核查题材、拍摄年、作者与许可的候选清单：13 张，覆盖 9 个此前无影像的地点。清单不是已入库影像。

运行：`python -m pip install Pillow`，然后在仓库根目录执行 `python scripts/import-reviewed-media.py`。导入器下载原始文件、按 EXIF 方向调整、保留完整画面缩放为 WebP，写入媒体、来源和地点引用。逐张导入，已完整导入的记录跳过；失败或 ID 冲突时停止。完成后执行 `npx prettier --write content`、`npm run check`、`npm run test`、`npm run build`，检查图片实际画面和署名后更新 MEDIA_CREDITS.md。未确认机位，不建立滑动对比。

江汉关 1938 年前照片因作者及原始发表信息不明确，本批不复制。
