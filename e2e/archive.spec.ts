import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { readContentFromDisk } from "../scripts/content-io";
import { validateContent } from "../src/data/validate";

const content = validateContent(readContentFromDisk(process.cwd()));

const cases = [
  { name: "江汉关博物馆", slug: "jianghan-customs-museum", events: 2 },
  { name: "汉口水塔", slug: "hankou-water-tower", events: 3 },
  { name: "黎黄陂路街区", slug: "lihuangpi-road", events: 4 },
];

async function expectNoHorizontalOverflow(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}

test("在无地图配置时浏览全部档案及其史料", async ({ page }) => {
  const errors: string[] = [];
  const externalRequests: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (!request.url().startsWith("http://127.0.0.1:4173/"))
      externalRequests.push(request.url());
  });
  await page.goto("/");
  await expect(
    page.getByRole("combobox", { name: "选择档案点位" }),
  ).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(content.places.length);
  for (const { name, slug, events } of cases) {
    await page.getByRole("link", { name }).click();
    await expect(page).toHaveURL(`/place/${slug}`);
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
    const timeline = page.getByRole("region", { name: "历史时间轴" });
    await expect(timeline.getByRole("heading", { level: 3 })).toHaveCount(
      events,
    );
    const images = content.media.filter(
      (entry) =>
        entry.placeId === slug && entry.reuseAllowed && entry.localPath,
    );
    const gallery = page.getByRole("region", { name: "资料影像" });
    await expect(gallery.getByRole("img")).toHaveCount(images.length);
    if (!images.length) {
      await expect(gallery.getByText("资料图片待补充")).toBeVisible();
    }
    await expect(
      page.getByRole("region", { name: "资料来源" }).getByRole("link").first(),
    ).toHaveAttribute("href", /^https:\/\//);
    await page.getByRole("link", { name: "返回地点档案" }).click();
  }
  expect(errors).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test("旧称搜索保留在 URL 并支持清空和恢复列表", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "搜索地点、旧称或事件" });
  await search.fill("夷玛街");
  await expect(page).toHaveURL(/\?q=/);
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.reload();
  await expect(search).toHaveValue("夷玛街");
  await expect(page.getByRole("link", { name: "黎黄陂路街区" })).toBeVisible();
  await search.fill("没有这个地方");
  await expect(page.getByText("没有找到匹配的地点")).toBeVisible();
  await page.getByRole("button", { name: "清空搜索" }).click();
  await expect(search).toBeFocused();
  await expect(page.getByRole("article")).toHaveCount(content.places.length);
});

test("窄屏折叠筛选后可逐项移除并清空条件", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    "/?q=江汉关&town=hankou&category=museum&images=1&pin=jianghan-customs-museum",
  );
  await page.getByRole("button", { name: /更多筛选/ }).click();
  await expect(page.getByLabel("地点类别")).toBeHidden();
  const filters = page.getByRole("group", { name: "已选筛选条件" });
  await expect(filters).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await filters.getByRole("button", { name: "移除筛选：博物馆" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    filters.getByRole("button", { name: "移除筛选：汉口" }),
  ).toBeFocused();
  await expect(page).toHaveURL(/town=hankou&images=1$/);
  await page.reload();
  await expect(
    filters.getByRole("button", { name: "移除筛选：博物馆" }),
  ).toHaveCount(0);
  await expect(page.getByRole("searchbox")).toHaveValue("江汉关");
  await filters.getByRole("button", { name: "清空全部条件" }).click();
  await expect(page).toHaveURL("/");
  await expect(filters).toHaveCount(0);
  await expect(page.getByRole("article")).toHaveCount(content.places.length);
  await expect(
    page.getByRole("region", { name: "地点档案", exact: true }),
  ).toBeFocused();
});

test("三镇分区可分享，跨江地点在两岸都能查到", async ({ page }) => {
  await page.goto("/?town=hanyang");
  const town = page.getByLabel("档案分区");
  const district = page.getByLabel("所在区");
  const bridge = page.getByRole("link", { name: "武汉长江大桥", exact: true });
  await expect(town).toHaveValue("hanyang");
  await expect(bridge).toBeVisible();
  await expect(page.getByRole("link", { name: "湖北省博物馆" })).toHaveCount(0);
  await district.selectOption("蔡甸区");
  await page.getByRole("link", { name: "钟子期墓", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "钟子期墓", level: 1 }),
  ).toBeVisible();
  await page.getByRole("link", { name: "返回地点档案" }).click();
  await expect(town).toHaveValue("hanyang");
  await expect(district).toHaveValue("蔡甸区");
  await district.selectOption("");
  await town.selectOption("wuchang");
  await expect(bridge).toBeVisible();
  await expect(page.getByRole("link", { name: "湖北省博物馆" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "钟子期墓", exact: true }),
  ).toHaveCount(0);
  await town.selectOption("hankou");
  await expect(bridge).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "既济水电公司宗关水厂旧址", exact: true }),
  ).toBeVisible();
});

test("生产构建支持深链、刷新和事件到来源跳转", async ({ page }) => {
  const response = await page.goto("/place/hankou-water-tower");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("汉口水塔 · 时光地图");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "汉口水塔", level: 1 }),
  ).toBeVisible();
  await page
    .getByRole("region", { name: "历史时间轴" })
    .getByRole("link", { name: "武汉市水务局" })
    .first()
    .click();
  await expect(page).toHaveURL(/#source-wuhan-water-1909$/);
  const source = page.locator("#source-wuhan-water-1909");
  await expect(source).toContainText("水脉传薪");
  await expect(source).toBeFocused();
  await expect(source).toBeInViewport();
  await expect(source).toHaveAttribute("data-active-fragment", "true");
  await page.reload();
  await expect(source).toBeFocused();
  await expect(source).toBeInViewport();
});

test("地点内跳转到事件和出处后仍能返回原探索筛选", async ({ page }) => {
  const searchParams = new URLSearchParams({ q: "江汉关", images: "1" });
  await page.goto(`/?${searchParams}`);
  await page.getByRole("link", { name: "江汉关博物馆", exact: true }).click();
  await page.getByRole("link", { name: "江汉关大楼落成", exact: true }).click();
  const event = page.locator("#event-customs-house-completed");
  await expect(page).toHaveURL(/#event-customs-house-completed$/);
  await expect(event).toBeFocused();

  const evidenceLink = event.getByRole("link", { name: "中国新闻网" });
  await evidenceLink.focus();
  await page.keyboard.press("Enter");
  const source = page.locator("#source-chinanews-customs-house");
  await expect(page).toHaveURL(/#source-chinanews-customs-house$/);
  await expect(source).toBeFocused();
  await expect(source).toBeInViewport();
  await page.goBack();
  await expect(event).toBeFocused();
  await page.goForward();
  await expect(source).toBeFocused();
  await page.getByRole("link", { name: "返回地点档案" }).click();

  await expect(page).toHaveURL(`/?${searchParams}`);
  await expect(page.getByRole("searchbox")).toHaveValue("江汉关");
  await expect(
    page.getByRole("checkbox", { name: "只看有影像的地点" }),
  ).toBeChecked();
  await expect(page.getByRole("article")).toHaveCount(1);
});

test("影像筛选可与关键词合用并随地点详情返回", async ({ page }) => {
  const picturedPlaces = new Set(
    content.media
      .filter((entry) => entry.reuseAllowed && entry.localPath)
      .map((entry) => entry.placeId),
  );
  await page.goto("/");
  const filter = page.getByRole("checkbox", { name: "只看有影像的地点" });
  await filter.click();
  await expect(filter).toBeChecked();
  await expect(page).toHaveURL(/\?images=1$/);
  await expect(page.getByRole("article")).toHaveCount(picturedPlaces.size);
  const search = page.getByRole("searchbox");
  await search.fill("江汉关");
  await page.reload();
  await expect(filter).toBeChecked();
  await expect(search).toHaveValue("江汉关");
  await page.getByRole("link", { name: "江汉关博物馆" }).click();
  const gallery = page.getByRole("region", { name: "资料影像" });
  await expect(gallery.getByRole("img").first()).toBeVisible();
  await expect(
    page.getByRole("link", { name: /1931 年洪水中的江汉关/ }),
  ).toHaveAttribute("href", "https://hpcbristol.net/visual/Ep01-243");
  await page.getByRole("link", { name: "返回地点档案" }).click();
  await expect(filter).toBeChecked();
  await expect(search).toHaveValue("江汉关");
});

test("关于及两种未找到状态都可返回探索", async ({ page }) => {
  await page.goto("/about");
  await expect(
    page.getByRole("heading", { name: "关于时光地图" }),
  ).toBeVisible();
  await expect(page).toHaveTitle("关于与资料政策 · 时光地图");
  await page.goto("/place/not-listed");
  await expect(
    page.getByRole("heading", { name: "这处地点尚未收录" }),
  ).toBeVisible();
  await page.goto("/not-a-page");
  await expect(
    page.getByRole("heading", { name: "找不到这个页面" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "返回探索" }).click();
  await expect(page).toHaveURL("/");
});

test("键盘可跳过导航、搜索并打开详情", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "跳到正文" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "从专题开始" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "浏览影像馆" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: /原图与许可.*武汉长江大桥/ }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  const search = page.getByRole("searchbox");
  await expect(search).toBeFocused();
  await search.fill("江汉关");
  const clear = page.getByRole("button", { name: "清空搜索" });
  await expect(clear).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(clear).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("slider")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("档案分区")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("档案年代")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("地点类别")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("所在区")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("checkbox", { name: "只看有影像的地点" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("combobox", { name: "选择档案点位" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "在高德地图打开" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "复制地址" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "查看地点档案", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "站内预览高德地图" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "江汉关博物馆" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "江汉关博物馆", level: 1, exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("main")).toBeFocused();
});

test("手机端地点缩略图随浏览进入视口后加载", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const thumbnails = page.locator(".place-thumbnail");
  await expect(thumbnails.first()).toHaveAttribute("src", /^\/media\//);
  const later = thumbnails.last();
  await expect(later).not.toHaveAttribute("src", /.+/);
  await later.scrollIntoViewIfNeeded();
  await expect(later).toHaveAttribute("src", /^\/media\//);
  await expect
    .poll(() => later.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
});

test("年代和类别筛选可分享，详情返回保留筛选", async ({ page }) => {
  await page.goto("/");
  const decade = page.getByLabel("档案年代");
  const category = page.getByLabel("地点类别");
  await decade.selectOption("1920");
  await expect(page.getByRole("link", { name: "江汉关博物馆" })).toBeVisible();
  await expect(page).toHaveURL(/decade=1920/);
  await category.selectOption("infrastructure");
  await expect(page.getByRole("link", { name: "汉口水塔" })).toBeVisible();
  await expect(page.getByRole("link", { name: "江汉关博物馆" })).toHaveCount(0);
  await page.reload();
  await expect(category).toHaveValue("infrastructure");
  await category.selectOption("museum");
  await page.getByRole("link", { name: "江汉关博物馆" }).click();
  await page.getByRole("link", { name: "返回地点档案" }).click();
  await expect(decade).toHaveValue("1920");
  await expect(category).toHaveValue("museum");
  await expect(page.getByRole("article")).toHaveCount(4);
});

for (const width of [360, 768, 1440]) {
  test(`${width}px 的探索和详情无横向溢出`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "地点档案" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    if (process.env.CHRONOMAP_CAPTURE_QA === "1") {
      await page.screenshot({
        path: testInfo.outputPath(`explore-${width}.png`),
        fullPage: true,
      });
    }
    await page.getByRole("link", { name: "黎黄陂路街区" }).click();
    await expect(
      page.getByRole("heading", { name: "历史时间轴" }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);
    if (process.env.CHRONOMAP_CAPTURE_QA === "1") {
      await page.screenshot({
        path: testInfo.outputPath(`detail-${width}.png`),
        fullPage: true,
      });
    }
  });
}

for (const place of content.places) {
  const images = content.media.filter(
    (entry) =>
      entry.placeId === place.id && entry.reuseAllowed && entry.localPath,
  );
  if (!images.length) continue;
  const title = `${place.name}授权影像实际加载，署名和许可可回查`;
  test(title, async ({ page }) => {
    await page.goto(`/place/${place.slug}`);
    const gallery = page.getByRole("region", { name: "资料影像" });
    await expect(gallery.getByRole("img")).toHaveCount(images.length);
    for (const entry of images) {
      const photo = gallery.getByRole("img", {
        name: entry.title,
        exact: true,
      });
      await photo.scrollIntoViewIfNeeded();
      await expect(photo).toHaveAttribute("src", entry.localPath!);
      await expect
        .poll(() =>
          photo.evaluate((image: HTMLImageElement) => image.naturalWidth),
        )
        .toBeGreaterThan(0);
      const caption = photo.locator("..");
      await expect(caption).toContainText(entry.attribution!);
      await expect(
        caption.getByRole("link", { name: entry.license!, exact: true }),
      ).toHaveAttribute("href", entry.licenseUrl!);
      await expect(
        caption.getByRole("link", { name: "查看原图与许可" }),
      ).toHaveAttribute("href", entry.referenceUrl);
    }
  });
}

test("专题可回查史料，地点详情能返回专题", async ({ page, request }) => {
  const entry = await request.get("/stories/riverfront-customs-and-banks");
  expect(entry.ok()).toBe(true);
  const html = await entry.text();
  expect(html).toContain("<title>江岸上的海关与银行 · 时光地图</title>");
  expect(html).toContain('content="noindex,nofollow"');
  await page.goto("/stories");
  await page.getByRole("link", { name: "江岸上的海关与银行" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "江岸上的海关与银行" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("list", { name: "史料出处" })
      .first()
      .getByRole("link")
      .first(),
  ).toHaveAttribute("href", /^https:\/\//);
  await page.getByRole("link", { name: "江汉关博物馆", exact: true }).click();
  await page.getByRole("link", { name: "返回专题" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "江岸上的海关与银行" }),
  ).toBeVisible();
});

test("已核验事件标题可搜索到关联地点", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("searchbox").fill("数字空间体验馆试运营");
  await expect(page.getByRole("status")).toHaveText("1 个地点");
  await expect(
    page.getByRole("link", { name: "汉口水塔", exact: true }),
  ).toBeVisible();
});

test("大智门今昔对照可查原图，关联事件直达时间轴", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/place/dazhimen-station");
  const comparison = page.getByRole("region", { name: "今昔对照" });
  await expect(
    comparison.getByRole("heading", { name: "并排对照" }),
  ).toBeVisible();
  await expect(comparison.getByRole("img", { name: /2008 年/ })).toBeVisible();
  await expect(comparison.getByRole("img", { name: /2024 年/ })).toBeVisible();
  await expect(
    comparison.getByRole("link", { name: "原图与许可" }),
  ).toHaveCount(2);
  await expect(comparison.getByRole("slider")).toHaveCount(0);
  await expect(
    page.locator("body").evaluate((body) => body.scrollWidth),
  ).resolves.toBeLessThanOrEqual(390);
  await page.getByRole("link", { name: "候车厅的建造年代" }).click();
  await expect(page).toHaveURL(/#event-dazhimen-station-waiting-hall$/);
  const event = page.locator("#event-dazhimen-station-waiting-hall");
  await expect(event).toBeFocused();
  await page.reload();
  await expect(event).toBeFocused();
});

test("1927 专题区分两岸会址，每站均可回查史料", async ({ page }) => {
  await page.goto("/stories/wuhan-1927-across-the-river");
  await expect(
    page.getByRole("heading", { name: "1927，从汉口到武昌" }),
  ).toBeVisible();
  const sources = page.getByRole("list", { name: "史料出处" });
  await expect(sources).toHaveCount(4);
  for (const links of await sources.all()) {
    await expect(links.getByRole("link").first()).toHaveAttribute(
      "href",
      /^https:\/\//,
    );
  }

  await page
    .getByRole("link", { name: "中共五大会址纪念馆（武昌）", exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "中共五大会址纪念馆（武昌）",
  );
  await page
    .getByRole("link", { name: "中共五大在汉口继续举行", exact: true })
    .click();
  await expect(page).toHaveURL(
    /fifth-congress-hankou#event-fifth-congress-hankou-sessions$/,
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "中共五大汉口会址（原黄陂会馆）",
  );
  const target = page.locator("#event-fifth-congress-hankou-sessions");
  await expect(target).toBeFocused();
  await expect(target).toContainText("4 月 29 日至 5 月 9 日");
});

test("所在区和名录年代可联合筛选，返回后保留条件", async ({ page }) => {
  await page.goto("/");
  const district = page.getByLabel("所在区");
  await district.selectOption("武昌区");
  await page.getByLabel("档案年代").selectOption("1910");
  const item = page.getByRole("link", { name: "起义门", exact: true });
  await expect(item).toBeVisible();
  await expect(page.getByRole("link", { name: "江汉关博物馆" })).toHaveCount(0);
  await page.reload();
  await expect(district).toHaveValue("武昌区");
  await item.click();
  await expect(
    page.getByRole("term").filter({ hasText: "名录记载年代" }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "历史时间轴" })).toContainText(
    "2013 年",
  );
  await page.getByRole("link", { name: "返回地点档案" }).click();
  await expect(district).toHaveValue("武昌区");
  await expect(page.getByLabel("档案年代")).toHaveValue("1910");
});

test("武汉长江大桥可从两个区筛出，专题可跳到通车出处", async ({ page }) => {
  await page.goto("/?q=武汉长江大桥");
  const district = page.getByLabel("所在区");
  await district.selectOption("汉阳区");
  await expect(
    page.getByRole("link", { name: "武汉长江大桥", exact: true }),
  ).toBeVisible();
  await district.selectOption("武昌区");
  await expect(
    page.getByRole("link", { name: "武汉长江大桥", exact: true }),
  ).toBeVisible();
  await page.goto("/stories/wuhan-river-crossing-landmarks");
  await expect(
    page.getByRole("heading", { name: "龟蛇两山的桥与楼" }),
  ).toBeVisible();
  await expect(page.getByRole("list", { name: "史料出处" })).toHaveCount(4);
  await page.getByRole("link", { name: "武汉长江大桥", exact: true }).click();
  await expect(page.getByRole("region", { name: "历史时间轴" })).toContainText(
    "1957 年 10 月 15 日",
  );
});

test("公报档案展示原文出处，异说不被当作确定年份", async ({ page }) => {
  await page.goto("/?district=%E6%96%B0%E6%B4%B2%E5%8C%BA");
  const districtPlaces = content.places.filter((place) =>
    place.districts?.includes("新洲区"),
  );
  await expect(page.getByRole("status")).toHaveText(
    `${districtPlaces.length} 个地点`,
  );
  await page.getByRole("link", { name: "凤凰墩遗址", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "凤凰墩遗址",
  );
  await expect(page.getByRole("region", { name: "地点概况" })).toContainText(
    "商、西周",
  );
  const sources = page.getByRole("region", { name: "资料来源" });
  await expect(sources.getByRole("link").first()).toHaveAttribute(
    "href",
    /P020240206393050683320\.pdf#page=5$/,
  );
  await expect(sources).toContainText("武政〔2023〕16号");

  await page.goto("/stories/hankou-streets-and-public-life");
  await page.getByRole("link", { name: "咸安坊", exact: true }).click();
  const overview = page.getByRole("region", { name: "地点概况" });
  await expect(overview).toContainText("1915 年");
  await expect(overview).toContainText("1933 年");
  await expect(overview).toContainText("建成年份待查");
});

test("从专题进入地点后可逐站往返", async ({ page }) => {
  await page.goto("/stories/wuchang-uprising-memorials");
  await page.getByRole("link", { name: "起义门", exact: true }).click();
  const route = page.getByRole("navigation", { name: "专题路线" });
  await expect(route).toContainText("第 1 / 4 站");
  await route.getByRole("link", { name: /下一站/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "黄兴拜将台遗址",
  );
  await expect(route).toContainText("第 2 / 4 站");
  await route.getByRole("link", { name: /上一站/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("起义门");
  await page.getByRole("link", { name: "返回专题", exact: true }).click();
  await expect(page).toHaveURL(/stories\/wuchang-uprising-memorials$/);
});

test("地点和专题可复制当前站点的链接", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  for (const path of [
    "/place/jianghan-customs-museum",
    "/stories/wuhan-1927-across-the-river",
  ]) {
    await page.goto(path);
    await page.getByRole("button", { name: "复制页面链接" }).click();
    await expect(page.getByRole("status")).toHaveText("链接已复制");
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toBe(page.url());
  }
});

test("浏览器无剪贴板权限时可手动复制", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/place/jianghan-customs-museum");
  await page.getByRole("button", { name: "复制页面链接" }).click();
  await expect(page.getByRole("status")).toHaveText("请手动复制链接");
  const link = page.getByRole("textbox", { name: "页面链接" });
  await expect(link).toHaveValue(page.url());
  await expectNoHorizontalOverflow(page);
});
