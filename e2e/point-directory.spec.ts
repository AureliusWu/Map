import { expect, test } from "@playwright/test";
import { readCityPackage } from "../scripts/content-io";

const { places } = readCityPackage(process.cwd()).content;

test("点位索引按筛选收缩，定位与档案往返共用 pin，不会自动访问高德", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const thirdParty: string[] = [];
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/, (route) => {
    thirdParty.push(new URL(route.request().url()).origin);
    return route.abort();
  });
  await page.goto("/?pin=jianghan-customs-museum");
  const panel = page.getByRole("complementary", { name: "地点索引" });
  const select = panel.getByRole("combobox", { name: "选择档案点位" });
  const outbound = panel.getByRole("link", { name: "在高德地图打开" });
  const references = places.filter((place) => place.amapReference);
  await expect(select.locator("option")).toHaveCount(references.length);
  await expect(select).toHaveValue("jianghan-customs-museum");
  await expect(outbound).toHaveAttribute(
    "href",
    "https://www.amap.com/ssr/embed/marker?markers=B001B08BC3&simple=1&platform=pc&src=ChronoMap",
  );
  await expect(outbound).toHaveAttribute("rel", /noreferrer/);
  await expect(panel).toContainText("沿江大道 129 号");
  await expect(panel.locator("iframe")).toHaveCount(0);
  await select.selectOption("lihuangpi-road");
  await expect(panel).toContainText("参考点，非历史范围");
  await expect(outbound).toHaveAttribute(
    "href",
    "https://www.amap.com/ssr/embed/marker?markers=B001B0B59E&simple=1&platform=pc&src=ChronoMap",
  );
  await panel.getByRole("button", { name: "上一处点位" }).click();
  await expect(select).not.toHaveValue("lihuangpi-road");
  await panel.getByRole("button", { name: "下一处点位" }).click();
  await expect(select).toHaveValue("lihuangpi-road");
  await page.getByRole("button", { name: "查看点位汉口水塔" }).click();
  await expect(panel).toBeFocused();
  await expect(panel).toBeInViewport();
  await expect(page).toHaveURL(/pin=hankou-water-tower/);
  await expect(outbound).toHaveAttribute(
    "href",
    "https://www.amap.com/ssr/embed/marker?markers=B001B18OIZ&simple=1&platform=pc&src=ChronoMap",
  );
  await panel.getByRole("link", { name: "查看地点档案" }).click();
  await page.getByRole("link", { name: "返回地点档案" }).click();
  await page.reload();
  await expect(select).toHaveValue("hankou-water-tower");
  await page.getByRole("searchbox").fill("夷玛街");
  await expect(select.locator("option")).toHaveCount(1);
  await expect(page).not.toHaveURL(/pin=/);
  await expect(outbound).toHaveAttribute(
    "href",
    "https://www.amap.com/ssr/embed/marker?markers=B001B0B59E&simple=1&platform=pc&src=ChronoMap",
  );
  await expect(panel.getByRole("button", { name: "下一处点位" })).toHaveCount(
    0,
  );
  await page.getByRole("searchbox").fill("柏泉古井");
  await expect(select).toHaveCount(0);
  await expect(outbound).toHaveCount(0);
  await expect(panel).toContainText("结果不代表历史位置");
  const link = await panel
    .getByRole("link", { name: "在高德搜索同名地点" })
    .getAttribute("href");
  const destination = new URL(link!);
  expect(destination.origin + destination.pathname).toBe(
    "https://uri.amap.com/search",
  );
  expect(Object.fromEntries(destination.searchParams)).toEqual({
    keyword: "柏泉古井",
    city: "武汉",
    view: "map",
    src: "ChronoMap",
    callnative: "0",
  });
  await page.getByRole("searchbox").fill("未录入的检索内容");
  await expect(panel.getByRole("link", { name: /高德/ })).toHaveCount(0);
  await expect(panel).toContainText("请调整条件");
  expect(thirdParty).toEqual([]);
});

test("每个高德地点链接都使用档案里现有的点位 ID", async ({ page }) => {
  await page.goto("/");
  const select = page.getByRole("combobox", { name: "选择档案点位" });
  const open = page.getByRole("link", { name: "在高德地图打开" });
  const archive = page.getByRole("link", { name: "查看地点档案", exact: true });
  for (const place of places) {
    if (!place.amapReference) continue;
    await select.selectOption(place.id);
    await expect(open).toHaveAttribute(
      "href",
      `https://www.amap.com/ssr/embed/marker?markers=${place.amapReference.poiId}&simple=1&platform=pc&src=ChronoMap`,
    );
    await expect(archive).toHaveAttribute("href", `/place/${place.slug}`);
  }
});

test("索引地址可复制，剪贴板不可用时仍可手动选择，切换后不保留旧地址", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/?pin=jianghan-customs-museum");
  await page.getByRole("button", { name: "复制地址" }).click();
  await expect(page.getByRole("button", { name: "地址已复制" })).toBeVisible();
  await expect(
    page.evaluate(() => navigator.clipboard.readText()),
  ).resolves.toBe("武汉市汉口沿江大道 129 号");
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await page.reload();
  await page.getByRole("button", { name: "复制地址" }).click();
  const address = page.getByRole("textbox", { name: "地点地址" });
  await expect(address).toHaveValue("武汉市汉口沿江大道 129 号");
  await page
    .getByRole("combobox", { name: "选择档案点位" })
    .selectOption("hankou-water-tower");
  await expect(address).toHaveCount(0);
  await expect(page.getByRole("button", { name: "复制地址" })).toBeVisible();
});
