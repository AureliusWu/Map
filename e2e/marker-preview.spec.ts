import { expect, test } from "@playwright/test";

for (const width of [390, 1366]) {
  test(`${width}px 仅点击后开启单点高德预览，切换或关闭后无残留`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const requests: { url: string; referrer: string }[] = [];
    await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/, (route) => {
      requests.push({
        url: route.request().url(),
        referrer: route.request().headers().referer ?? "",
      });
      return route.abort();
    });
    await page.goto("/?q=江汉关&pin=jianghan-customs-museum");
    const panel = page.getByRole("complementary", { name: "地点索引" });
    const open = panel.getByRole("button", { name: "站内预览高德地图" });
    const close = panel.getByRole("button", { name: "关闭地图预览" });
    const frame = panel.locator("iframe");
    const select = panel.getByRole("combobox", { name: "选择档案点位" });
    const target =
      "https://www.amap.com/ssr/embed/marker?markers=B001B08BC3&simple=1&platform=pc&src=ChronoMap";
    await expect(open).toBeVisible();
    await expect(frame).toHaveCount(0);
    expect(requests).toHaveLength(0);
    await open.focus();
    await page.keyboard.press("Enter");
    await expect(close).toBeFocused();
    await expect(frame).toHaveCount(1);
    await expect(frame).toHaveAttribute("title", "高德地图 · 江汉关博物馆");
    await expect(frame).toHaveAttribute("src", target);
    await expect(frame).toHaveAttribute("allow", /geolocation 'none'/);
    await expect(frame).toBeInViewport();
    await expect(
      panel.getByRole("link", { name: "在高德地图打开" }),
    ).toBeInViewport();
    await expect(
      panel.getByRole("button", { name: "复制地址" }),
    ).toBeInViewport();
    await expect.poll(() => requests.length).toBe(1);
    expect(requests[0]?.url).toBe(target);
    expect(requests[0]?.referrer).not.toContain("?");
    await expect(
      panel.getByRole("link", { name: "在高德地图打开" }),
    ).toHaveAttribute("href", target);
    await expect(panel).toContainText("沿江大道 129 号");
    await panel.getByRole("button", { name: "重新加载", exact: true }).click();
    await expect.poll(() => requests.length).toBe(2);
    await expect(frame).toHaveCount(1);
    await close.click();
    await expect(frame).toHaveCount(0);
    await expect(open).toBeFocused();
    await open.click();
    await expect.poll(() => requests.length).toBe(3);
    await page.getByRole("searchbox").fill("江汉关博物馆");
    await expect(frame).toHaveCount(0);
    await page.getByRole("button", { name: "清空搜索" }).click();
    // The previously selected option is also present in the old, filtered
    // list. Wait for React Router to render the *unfiltered* choices before
    // selecting it again, otherwise the stale search can be written back.
    await expect(page.getByRole("searchbox")).toHaveValue("");
    await expect(
      select.locator('option[value="hankou-water-tower"]'),
    ).toHaveCount(1);
    await select.selectOption("jianghan-customs-museum");
    await expect(select).toHaveValue("jianghan-customs-museum");
    await expect(frame).toHaveCount(0);
    await open.click();
    await expect.poll(() => requests.length).toBe(4);
    await select.selectOption("hankou-water-tower");
    await expect(select).toHaveValue("hankou-water-tower");
    await expect(frame).toHaveCount(0);
    await select.selectOption("jianghan-customs-museum");
    await expect(page).toHaveURL(/pin=jianghan-customs-museum/);
    await page.reload();
    await expect(select).toHaveValue("jianghan-customs-museum");
    await expect(open).toBeVisible();
    await expect(frame).toHaveCount(0);
    expect(requests.map(({ url }) => url)).toEqual(Array(4).fill(target));
  });
}
