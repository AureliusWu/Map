import { expect, test } from "@playwright/test";
import { readCityPackage } from "../scripts/content-io";
import { validateCityPackage } from "../src/data/validate";

test("手机浏览影像馆、查原图并保持拍摄年代筛选", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto("/");
  await page.getByRole("link", { name: "浏览影像馆" }).click();
  await expect(page).toHaveTitle("武汉影像馆 · 时光地图");
  await page.getByLabel("拍摄年代").selectOption("1870");
  const photo = page.getByRole("img", { name: "约 1871–1872 年的旧黄鹤楼" });
  await photo.scrollIntoViewIfNeeded();
  await expect
    .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  await expect(
    page.getByRole("link", { name: "公有领域标记 1.0" }),
  ).toHaveAttribute(
    "href",
    "https://creativecommons.org/publicdomain/mark/1.0/",
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.getByRole("link", { name: "黄鹤楼公园档案" }).click();
  await expect(page).toHaveURL(/#media-heading$/);
  await expect(page.getByRole("heading", { name: "资料影像" })).toBeFocused();
  await page.getByRole("link", { name: "返回影像馆" }).click();
  await expect(page.getByLabel("拍摄年代")).toHaveValue("1870");
  await page.reload();
  await expect(page.getByLabel("拍摄年代")).toHaveValue("1870");
});

test("馆藏记录可组合筛选，且通过原始出处访问影像", async ({ page }) => {
  await page.goto("/images?kind=archives");
  await expect(page.getByRole("heading", { name: "武汉影像馆" })).toBeVisible();
  await page.getByLabel("拍摄年代").selectOption("1910");
  await page.getByLabel("所在区").selectOption("江岸区");
  await page.getByLabel("搜索影像").fill("大智门");
  await expect(page.getByRole("status")).toHaveText("1 条影像");
  await expect(page.getByRole("img")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "到来源站查看原图" }),
  ).toHaveAttribute("href", "https://hpcbristol.net/visual/ws01-062");
  await expect(page.getByText(/WS01-062/)).toBeVisible();
});

test("城市资料包可从站点下载并跨引用校验", async ({ page, request }) => {
  await page.goto("/about");
  const link = page.getByRole("link", { name: "下载武汉城市资料（JSON）" });
  await expect(link).toHaveAttribute("href", "/data/wuhan.json");
  const response = await request.get("/data/wuhan.json");
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("application/json");
  const pack = validateCityPackage(await response.json());
  expect(pack.city.id).toBe("wuhan");
  const expected = readCityPackage(process.cwd());
  expect(pack.content.places).toHaveLength(expected.content.places.length);
  expect(pack.city.districtGroups).toEqual(expected.city.districtGroups);
  expect(
    pack.content.media.some(
      ({ id, reuseAllowed, localPath }) =>
        id === "dazhimen-station-1911-archive" && !reuseAllowed && !localPath,
    ),
  ).toBe(true);
});

test("影像馆按三镇和所在区过滤并保留返回条件", async ({ page }) => {
  await page.goto("/images?kind=photos&town=hanyang");
  const search = page.getByLabel("搜索影像");
  await search.fill("钟子期墓");
  await page.getByLabel("所在区").selectOption("蔡甸区");
  await expect(page.getByRole("status")).toHaveText("1 条影像");
  await page.getByRole("link", { name: "钟子期墓档案" }).click();
  await page.getByRole("link", { name: "返回影像馆" }).click();
  await expect(page.getByLabel("档案分区")).toHaveValue("hanyang");
  await expect(search).toHaveValue("钟子期墓");
  await expect(page.getByLabel("所在区")).toHaveValue("蔡甸区");
  await page.getByLabel("档案分区").selectOption("wuchang");
  await expect(page.getByText("没有匹配的影像")).toBeVisible();
});

test("快速切换影像类型和年代会保留两项操作", async ({ page }) => {
  await page.goto("/images?kind=archives");
  const archives = page.getByRole("button", { name: "馆藏与史料" });
  await expect(archives).toHaveAttribute("aria-pressed", "true");
  const select = page.getByLabel("拍摄年代");
  await select.evaluate((element: HTMLSelectElement) => {
    document.querySelector<HTMLButtonElement>(".gallery-kinds button")!.click();
    element.value = "1870";
    element.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(page).toHaveURL(/\?decade=1870$/);
  await expect(page.getByRole("status")).toHaveText("1 条影像");
});

for (const [kind, width] of [
  ["photos", 390],
  ["archives", 1366],
] as const) {
  test(`从档案返回并刷新时定位原影像，更新筛选后清除定位（${kind}）`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`/images?kind=${kind}`);
    const links = page.locator(".gallery-place");
    const target = links.last();
    const imageId = await page
      .locator('.gallery-entry [id^="media-"]')
      .last()
      .getAttribute("id");
    expect(imageId).toBeTruthy();
    await target.click();
    await expect(page.getByRole("heading", { name: "资料影像" })).toBeFocused();
    await page.getByRole("link", { name: "返回影像馆" }).click();
    await expect(page).toHaveURL(
      `/images?kind=${kind}#gallery-image-${imageId!.slice(6)}`,
    );
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport();
    await page.reload();
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport();
    await page.getByRole("button", { name: "清除筛选" }).click();
    await expect(page).toHaveURL("/images");
  });
}

for (const [kind, width] of [
  ["photos", 390],
  ["archives", 1366],
] as const) {
  test(`浏览器后退与前进保留影像馆的原位置（${kind}）`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`/images?kind=${kind}`);
    const target = page.locator(".gallery-place").last();
    const heading = page.getByRole("heading", { name: "资料影像" });
    const historyLength = await page.evaluate(() => history.length);
    await target.click();
    await expect(heading).toBeFocused();
    expect(await page.evaluate(() => history.length)).toBe(historyLength + 1);
    await page.goBack();
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport();
    await page.goForward();
    await expect(heading).toBeFocused();
    await page.reload();
    await expect(heading).toBeFocused();
    await page.goBack();
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport();
    await page.getByRole("button", { name: "清除筛选" }).click();
    await expect(page).toHaveURL("/images");
  });
}
