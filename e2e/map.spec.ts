import { expect, test } from "@playwright/test";
import { readCityPackage } from "../scripts/content-io";

test.use({ baseURL: "http://127.0.0.1:4174" });

const sdkUrl = /^https:\/\/webapi\.amap\.com\/maps\?/;
const placeCount = readCityPackage(process.cwd()).content.places.length;
const mockSdk = `
  window.AMap = {
    Map: class {
      constructor(host, options) {
        this.host = host;
        this.zoom = options.zoom;
        host.dataset.wheelZoom = String(options.scrollWheel);
        host.dataset.touchZoom = String(options.touchZoom);
        host.dataset.doubleClickZoom = String(options.doubleClickZoom);
      }
      addControl(control) {
        this.host.dataset.controls = (this.host.dataset.controls || "") + control.name + ",";
      }
      on(event, callback) {
        if (event === "complete") queueMicrotask(callback);
        else this.host.addEventListener("mock-map-" + event, callback);
      }
      off(event, callback) {
        this.host.removeEventListener("mock-map-" + event, callback);
      }
      add(markers) {
        for (const marker of markers) this.host.append(marker.content);
      }
      remove(markers) {
        for (const marker of markers) marker.content.remove();
      }
      destroy() { this.host.replaceChildren(); }
      getZoom() { return this.zoom; }
      setFitView() { this.host.dataset.camera = "all"; }
      setZoomAndCenter(zoom) { this.host.dataset.camera = String(zoom); }
    },
    ToolBar: class { name = "toolbar"; },
    Scale: class { name = "scale"; },
    MapType: class { name = "maptype"; },
    Marker: class {
      constructor({ content }) { this.content = content; }
      setzIndex() {}
    },
    PlaceSearch: class {
      getDetails(id, callback) {
        const error = window.mockPoiError?.(id);
        setTimeout(() => {
          if (error) callback("error", error);
          else callback("complete", {
            poiList: { pois: [{ id, location: { lng: 114, lat: 30 } }] }
          });
        }, 25);
      }
    }
  };
  window.chronomapAmapReady();
`;

test("已配置地图时定位、选中和筛选同步", async ({ page }) => {
  await page.route(sdkUrl, async (route) => {
    const query = new URL(route.request().url()).searchParams;
    expect(query.get("key")).toBe("chronomap-e2e");
    expect(query.get("plugin")).toBe(
      "AMap.PlaceSearch,AMap.ToolBar,AMap.Scale,AMap.MapType",
    );
    await route.fulfill({
      contentType: "application/javascript",
      body: mockSdk,
    });
  });
  await page.goto("/");
  const map = page.getByLabel("地点地图");
  const pin = map.getByRole("button", { name: /黎黄陂路街区.*参考点/ });
  await expect(map.getByRole("button")).toHaveCount(14, { timeout: 10_000 });
  await expect(map).toHaveAttribute("data-wheel-zoom", "true");
  await expect(map).toHaveAttribute("data-touch-zoom", "true");
  await expect(map).toHaveAttribute("data-double-click-zoom", "true");
  await expect(map).toHaveAttribute("data-controls", "toolbar,scale,maptype,");
  await pin.click();
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "在地图查看黎黄陂路街区" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/pin=lihuangpi-road/);
  await expect(
    page.getByRole("link", { name: "查看档案 · 黎黄陂路街区" }),
  ).toBeVisible();
  await expect(map).toHaveAttribute("data-camera", "17");
  await expect(page.locator(".map-place-summary")).toContainText("参考点");
  await expect(page.getByText(`已定位 14 / ${placeCount} 处`)).toBeVisible();
  await page.getByRole("button", { name: "回到全部点位" }).click();
  await expect(map).toHaveAttribute("data-camera", "all");
  await expect(page).not.toHaveURL(/pin=/);

  await page.getByRole("button", { name: "在地图查看汉口水塔" }).click();
  await expect(map.getByRole("button", { name: "汉口水塔" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByLabel("档案年代").selectOption("1920");
  const tower = map.getByRole("button", { name: "汉口水塔" });
  await expect(tower).toHaveAttribute("aria-pressed", "false");
  await expect(page).toHaveURL(/\?decade=1920$/);
  await page.getByLabel("档案年代").selectOption("1930");
  await expect(tower).toHaveCount(0);
  await expect(map.getByRole("button", { name: "江汉关博物馆" })).toBeVisible();
  await expect(page).toHaveURL(/\?decade=1930$/);
  const timeline = page.locator("#evidence-decade");
  await expect(timeline).toHaveAttribute("aria-valuetext", "1930 年代");
  await page.locator("#evidence-decade").focus();
  await page.keyboard.press("Home");
  await expect(page.getByLabel("档案年代")).toHaveValue("");
  await expect(map.getByRole("button")).toHaveCount(14);
});

test("点位分批加载时可提前选中并保留视图", async ({ page }) => {
  await page.clock.install();
  await page.route(sdkUrl, (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: mockSdk,
    }),
  );
  await page.goto("/");
  const map = page.getByLabel("地点地图");
  const pin = map.getByRole("button", { name: /八七会议会址纪念馆/ });
  await expect(pin).toBeVisible();
  await expect(page.getByText(/已定位 .+正在定位/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "在地图查看八七会议会址纪念馆" }),
  ).toBeVisible();
  expect(await map.getByRole("button").count()).toBeLessThan(14);

  await pin.focus();
  await page.keyboard.press("Enter");
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await expect(map).toHaveAttribute("data-camera", "17");
  await page.clock.runFor(7_000);
  await expect(
    page.getByText(`已定位 14 / ${placeCount} 处`, { exact: true }),
  ).toBeVisible();
  await expect(pin).toBeFocused();
  await expect(map).toHaveAttribute("data-camera", "17");
});

test("定位途中更换筛选会丢弃旧结果并保留手动视图", async ({ page }) => {
  await page.clock.install();
  await page.route(sdkUrl, (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: mockSdk,
    }),
  );
  await page.goto("/");
  const map = page.getByLabel("地点地图");
  const oldPin = map.getByRole("button", { name: /八七会议会址纪念馆/ });
  await expect(oldPin).toBeVisible();
  await page.getByRole("searchbox").fill("汉口水塔");
  await expect(oldPin).toHaveCount(0);
  await map.evaluate((element) => {
    element.dataset.camera = "manual";
    element.dispatchEvent(new Event("mock-map-movestart"));
  });

  await page.clock.runFor(7_000);
  await expect(
    page.getByText("已定位 1 / 1 处", { exact: true }),
  ).toBeVisible();
  await expect(map.getByRole("button")).toHaveCount(1);
  await expect(map.getByRole("button", { name: "汉口水塔" })).toBeVisible();
  await expect(map).toHaveAttribute("data-camera", "manual");
  await page.getByRole("button", { name: "回到全部点位" }).click();
  await expect(map).toHaveAttribute("data-camera", "16");
});

test("高德点位查询限流时错开请求并重试", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    let previousStart = -Infinity;
    let firstRequest = true;
    Object.assign(window, {
      mockPoiError() {
        const start = Date.now();
        const limited = firstRequest || start - previousStart < 400;
        previousStart = start;
        firstRequest = false;
        return limited ? "CUQPS_HAS_EXCEEDED_THE_LIMIT" : undefined;
      },
    });
  });
  await page.route(sdkUrl, (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: mockSdk,
    }),
  );
  await page.goto("/");
  const map = page.getByLabel("地点地图");
  await expect(map).toHaveAttribute("data-wheel-zoom", "true");
  await page.clock.runFor(8_000);
  await expect(map.getByRole("button")).toHaveCount(14);
});

test("高德脚本不可用时继续搜索和打开档案", async ({ page }) => {
  await page.route(sdkUrl, (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText("地图暂不可用")).toBeVisible();
  await page.getByRole("searchbox").fill("夷玛街");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("link", { name: "黎黄陂路街区" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "黎黄陂路街区" }),
  ).toBeVisible();
});

test("地图加载失败后可在原页面重试", async ({ page }) => {
  let attempts = 0;
  await page.route(sdkUrl, async (route) => {
    attempts++;
    if (attempts === 1) await route.abort();
    else
      await route.fulfill({
        contentType: "application/javascript",
        body: mockSdk,
      });
  });
  await page.goto("/");
  await expect(page.getByText("地图暂不可用")).toBeVisible();
  await page.getByRole("button", { name: "重新加载地图" }).click();
  const pins = page.getByLabel("地点地图").getByRole("button");
  await expect(pins).toHaveCount(14, { timeout: 10_000 });
  await expect(page.getByText("地图暂不可用")).toHaveCount(0);
});

test("手机端地图位于地点列表之前", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(sdkUrl, (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: mockSdk,
    }),
  );
  await page.goto("/");
  const map = page.getByLabel("地点地图");
  const directory = page.getByRole("heading", { name: "地点档案" });
  await expect(map).toBeVisible();
  const mapBounds = await map.boundingBox();
  const directoryBounds = await directory.boundingBox();
  expect(mapBounds).not.toBeNull();
  expect(directoryBounds).not.toBeNull();
  expect(mapBounds!.y).toBeLessThan(directoryBounds!.y);
});
