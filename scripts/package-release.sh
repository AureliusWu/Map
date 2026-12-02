#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
output="$(cd "${1:?请提供已存在的输出目录}" && pwd)"
version="$(node -p "require('./package.json').version")"
if [[ ! "$version" =~ ^[0-9]+[.][0-9]+[.][0-9]+(-alpha[.][1-9][0-9]*)?$ ]]; then
  echo "无法打包版本 $version。" >&2
  exit 1
fi
work="$(mktemp -d "$output/.chronomap-release.XXXXXX")"
trap 'rm -r -- "$work"' EXIT
offline="ChronoMap-v$version.zip"
pages="ChronoMap-v$version-pages.zip"

test -s dist/index.html
zip -rq "$work/$offline" dist scripts/serve-preview.mjs docs/MEDIA_CREDITS.md docs/RELEASE_CANDIDATE.md docs/DATA_PACKAGE.md docs/RESEARCH_DATA.md docs/V3_1_PLAN.md docs/V3_PLAN.md docs/V2_PLAN.md
(cd dist && zip -rq "$work/$pages" .)
unzip -tq "$work/$offline"
unzip -tq "$work/$pages"
unzip -p "$work/$pages" index.html | cmp -s dist/index.html
mv -- "$work/$offline" "$work/$pages" "$output/"
