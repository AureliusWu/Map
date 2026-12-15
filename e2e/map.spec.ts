import { expect, test, type Locator, type Page } from "@playwright/test";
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
        if (options.scrollWheel) {
          host.addEventListener("wheel", (event) => {
            event.preventDefault();
            host.dispatchEvent(new Event("mock-map-zoomstart"));
            this.zoom -= Math.sign(event.deltaY);
            host.dispatchEvent(new Event("mock-map-zoomend"));
          });
        }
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
      add(overlays) {
        for (const overlay of [overlays].flat()) {
          if (overlay.content) this.host.append(overlay.content);
          else overlay.setMap(this);
        }
      }
      remove(overlays) {
        for (const overlay of [overlays].flat()) {
          if (overlay.content) overlay.content.remove();
          else overlay.setMap(null);
        }
      }
      destroy() { this.host.replaceChildren(); }
      getZoom() { return Number(this.host.dataset.mockZoom || this.zoom); }
      lngLatToContainer(point) { return { x: (point.lng - 114) * 200, y: (point.lat - 30) * 200 }; }
      getCenter() { return { lng: Number(this.host.dataset.scopeLng || 114), lat: 30 }; }
      getBounds() {
        const { lng } = this.getCenter();
        return {
          getSouthWest: () => ({ lng: lng - 0.01, lat: 29.99 }),
          getNorthEast: () => ({ lng: lng + 0.01, lat: 30.01 })
        };
      }
      setFitView() { this.host.dataset.camera = "all"; }
      setCenter(center) { this.host.dataset.center = String(center); }
      setZoomAndCenter(zoom, center) {
        this.host.dataset.camera = String(zoom);
        this.zoom = zoom;
        delete this.host.dataset.mockZoom;
        this.setCenter(center);
        this.host.dispatchEvent(new Event("mock-map-zoomend"));
      }
    },
    ToolBar: class { name = "toolbar"; },
    Scale: class { name = "scale"; },
    MapType: class { name = "maptype"; },
    LngLat: class { constructor(lng, lat) { this.lng = lng; this.lat = lat; } },
    Walking: class {
      search(_from, _to, done) {
        done("complete", { routes: [{ distance: 1200, time: 1020, steps: [{ instruction: "沿步行街前行" }] }] });
      }
    },
    Transfer: class {
      search(_from, _to, done) { done("no_data", null); }
    },
    TileLayer: {
      Traffic: class {
        setMap(map) {
          if (this.map && !map) delete this.map.host.dataset.traffic;
          this.map = map;
          if (map) this.show();
        }
        show() { if (this.map) this.map.host.dataset.traffic = "on"; }
        hide() { if (this.map) delete this.map.host.dataset.traffic; }
      }
    },
    plugin(names, callback) {
      if ([names].flat().includes("AMap.Geolocation")) {
        const state = document.documentElement.dataset;
        state.geoPlugin = "loaded";
        window.AMap.Geolocation = class {
          constructor(options) { state.geoNoIpLocate = String(options.noIpLocate); }
          getCurrentPosition(done) {
            state.geoRequests = String(Number(state.geoRequests ?? 0) + 1);
            queueMicrotask(() => {
              if (state.geoResult === "denied") done("error", { message: "permission denied" });
              else done("complete", { position: { lng: 114.31, lat: 30.61 } });
            });
          }
        };
      }
      queueMicrotask(callback);
    },
    Marker: class {
      constructor({ content }) { this.content = content; }
      setzIndex() {}
      hide() { this.content.hidden = true; }
      show() { this.content.hidden = false; }
    },
    PlaceSearch: class {
      getDetails(id, callback) {
        const error = window.mockPoiError?.(id);
        const location = window.mockPoiLocation?.(id) ?? { lng: 114, lat: 30 };
        setTimeout(() => {
          if (error) callback("error", error);
          else callback("complete", {
            poiList: { pois: [{ id, location }] }
          });
        }, window.mockPoiDelay?.(id) ?? 25);
      }
    }
  };
  window.chronomapAmapReady();
`;

test("延迟点位按需定位，视野和附近筛选随地图更新", async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, {
      mockPoiLocation: (id: string) => ({
        lng: id === "B0FFK4IHIB" ? 114.2 : 114,
        lat: 30,
      }),
    });
  });
  await page.route(sdkUrl, (route) =>
    route.fulfill({ contentType: "application/javascript", body: mockSdk }),
  );
  await page.goto("/");
  const map = page.getByLabel("地点地图");
  const archive = page.getByRole("region", { name: "地点档案" });
  await expect(map.getByRole("button")).toHaveCount(14, { timeout: 10_000 });
  await expect(map.getByRole("button", { name: /巴公房子/ })).toHaveCount(0);
  await page.getByRole("button", { name: "在地图查看巴公房子" }).click();
  await expect(map.getByRole("button", { name: /巴公房子/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "当前视野" }).click();
  await expect(page).toHaveURL(/view=viewport/);
  await expect(
    archive.getByRole("link", { name: "巴公房子", exact: true }),
  ).toHaveCount(0);
  await map.evaluate((element) => {
    element.dataset.scopeLng = "114.2";
    element.dispatchEvent(new Event("mock-map-moveend"));
  });
  await expect(archive.getByRole("status")).toHaveText("1 个地点");
  await expect(
    archive.getByRole("link", { name: "巴公房子", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "附近档案" }).click();
  await expect(page).toHaveURL(/view=nearby/);
  await expect(archive.getByRole("status")).toHaveText("1 个地点");
  await page.getByRole("button", { name: "回到全部点位" }).click();
  await expect(page).not.toHaveURL(/[?&](?:pin|view)=/);
  await expect(archive.getByRole("status")).toHaveText(`${placeCount} 个地点`);
});

test("低缩放聚合批量加载的点位，点击后重新展示单点", async ({ page }) => {
  await page.clock.install();
  await page.route(sdkUrl, (route) =>
    route.fulfill({ contentType: "application/javascript", body: mockSdk }),
  );
  await page.goto("/");
  const map = page.getByLabel("地点地图");
  const more = page.getByRole("button", { name: "定位更多地点" });
  await expect(more).toBeVisible();
  await page.clock.runFor(7_000);
  await expect(map.getByRole("button")).toHaveCount(14);
  await more.click();
  await page.clock.runFor(5_000);
  await expect(map.getByRole("button")).toHaveCount(22);
  await map.evaluate((element) => {
    element.dataset.mockZoom = "12";
    element.dispatchEvent(new Event("mock-map-zoomend"));
  });
  const cluster = map.getByRole("button", { name: "放大查看 22 个地点" });
  await expect(cluster).toBeVisible();
  await cluster.click();
  await expect(cluster).toHaveCount(0);
  await expect(map.getByRole("button")).toHaveCount(22);
});

test("专题按需计算步行，公交无结果时可交给高德", async ({ page }) => {
  await page.route(sdkUrl, (route) =>
    route.fulfill({ contentType: "application/javascript", body: mockSdk }),
  );
  await page.goto("/stories/riverfront-customs-and-banks");
  const itinerary = page.getByRole("region", { name: "沿江到访路线" });
  await expect(
    itinerary.getByRole("link", { name: "江汉关博物馆 · 高德地点页" }),
  ).toHaveAttribute("href", /B001B08BC3$/);
  await itinerary.getByRole("button", { name: "查询到访路线" }).click();
  await expect(itinerary.getByRole("status")).toContainText("约 17 分钟");
  await expect(itinerary.getByText("沿步行街前行")).toBeVisible();
  await expect(
    itinerary.getByRole("link", { name: "在高德打开路线" }),
  ).toHaveAttribute("href", /mode=walk/);
  await itinerary.getByLabel("交通方式").selectOption("bus");
  await expect(itinerary.getByText("沿步行街前行")).toHaveCount(0);
  await itinerary.getByRole("button", { name: "查询到访路线" }).click();
  await expect(itinerary.getByRole("status")).toContainText("站内路线暂不可用");
  await expect(
    itinerary.getByRole("link", { name: "在高德打开路线" }),
  ).toHaveAttribute("href", /mode=bus/);
});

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

test("实时路况和按需定位保留档案筛选和选中点位", async ({ page }) => {
  await page.route(sdkUrl, (route) =>
    route.fulfill({ contentType: "application/javascript", body: mockSdk }),
  );
  await page.goto("/?town=hankou&q=汉口水塔&pin=hankou-water-tower");
  const map = page.getByLabel("地点地图");
  const pin = map.getByRole("button", { name: "汉口水塔", exact: true });
  const traffic = page.getByRole("button", { name: "实时路况", exact: true });
  const locate = page.getByRole("button", { name: "定位到我", exact: true });
  const state = page.locator("html");
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  const filteredUrl = page.url();

  await expect(traffic).toHaveAttribute("aria-pressed", "false");
  await expect(map).not.toHaveAttribute("data-traffic");
  await expect(state).not.toHaveAttribute("data-geo-plugin");
  await expect(state).not.toHaveAttribute("data-geo-requests");
  await traffic.click();
  await expect(traffic).toHaveAttribute("aria-pressed", "true");
  await expect(map).toHaveAttribute("data-traffic", "on");
  await traffic.click();
  await expect(traffic).toHaveAttribute("aria-pressed", "false");
  await expect(map).not.toHaveAttribute("data-traffic");
  await expect(state).not.toHaveAttribute("data-geo-requests");

  await state.evaluate((element) => (element.dataset.geoResult = "denied"));
  await locate.click();
  await expect(state).toHaveAttribute("data-geo-requests", "1");
  await expect(state).toHaveAttribute("data-geo-no-ip-locate", "3");
  await expect(page.getByText("定位失败，仍可浏览档案。")).toBeVisible();
  await expect(map).toHaveAttribute("data-center", "114,30");

  await state.evaluate((element) => delete element.dataset.geoResult);
  await locate.click();
  await expect(state).toHaveAttribute("data-geo-requests", "2");
  await expect(page.getByText("定位成功", { exact: false })).toBeVisible();
  await expect(map).toHaveAttribute("data-center", "114.31,30.61");
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("档案分区")).toHaveValue("hankou");
  await expect(page.getByRole("searchbox")).toHaveValue("汉口水塔");
  await expect(page).toHaveURL(filteredUrl);

  await page.getByRole("link", { name: "查看档案 · 汉口水塔" }).click();
  await expect(page.getByRole("link", { name: "在高德查看" })).toHaveAttribute(
    "href",
    "https://www.amap.com/place/B001B18OIZ",
  );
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
  await expect(
    page.getByRole("combobox", { name: "选择档案点位" }),
  ).toHaveValue("lihuangpi-road");
  await expect(
    page.getByRole("link", { name: "在高德地图打开" }),
  ).toHaveAttribute(
    "href",
    "https://www.amap.com/ssr/embed/marker?markers=B001B0B59E&simple=1&platform=pc&src=ChronoMap",
  );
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
  await expect(
    page.getByRole("combobox", { name: "选择档案点位" }),
  ).toHaveCount(0);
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
  const search = page.getByRole("searchbox");
  await expect(map).toBeVisible();
  const filters = page.getByRole("button", { name: "更多筛选", exact: true });
  await expect(filters).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByLabel("所在区")).toBeHidden();
  await filters.click();
  await expect(page.getByLabel("所在区")).toBeVisible();
  await filters.click();
  await expect(page.getByLabel("所在区")).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, 0));
  const mapBounds = await map.boundingBox();
  const directoryBounds = await directory.boundingBox();
  const searchBounds = await search.boundingBox();
  expect(mapBounds).not.toBeNull();
  expect(directoryBounds).not.toBeNull();
  expect(searchBounds).not.toBeNull();
  expect(searchBounds!.y).toBeLessThan(mapBounds!.y);
  expect(mapBounds!.y).toBeLessThan(directoryBounds!.y);
});

async function openDelayedPoint(page: Page) {
  await page.clock.install();
  await page.addInitScript(() => {
    Object.assign(window, {
      mockPoiDelay: (id: string) => {
        if (id !== "B0FFK4IHIB") return 25;
        document.documentElement.dataset.poiRequested = "true";
        return 4000;
      },
    });
  });
  await page.route(sdkUrl, (route) =>
    route.fulfill({ contentType: "application/javascript", body: mockSdk }),
  );
  await page.goto("/");
  const map = page.getByLabel("地点地图");
  await expect(map.getByRole("button").first()).toBeVisible();
  await page.clock.runFor(7000);
  await expect(map.getByRole("button")).toHaveCount(14);
  return map;
}

test("延迟点位定位完成后不覆盖用户刚做的滚轮缩放", async ({ page }) => {
  const map = await openDelayedPoint(page);
  await page.getByRole("button", { name: "在地图查看巴公房子" }).click();
  await expect(page).toHaveURL(/pin=banov-mansion/);
  const pin = map.getByRole("button", { name: "巴公房子", exact: true });
  await expect(pin).toHaveCount(0);
  await map.hover();
  await page.mouse.wheel(0, 120);
  await expect(map).toHaveAttribute("data-zoom", "14");
  await page.clock.runFor(5000);
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await expect(map).toHaveAttribute("data-zoom", "14");
  await page.mouse.wheel(0, -120);
  await expect(map).toHaveAttribute("data-zoom", "15");
  await page.getByRole("button", { name: "在地图查看汉口水塔" }).click();
  await expect(map).toHaveAttribute("data-zoom", "17");
});

async function selectAndZoom(target: Locator) {
  // Do not wait for a route transition or the SDK request to start.
  await target.evaluate((button) => {
    (button as HTMLButtonElement).click();
    const canvas = document.querySelector('[aria-label="地点地图"]')!;
    canvas.dispatchEvent(
      new WheelEvent("wheel", {
        deltaY: 120,
        cancelable: true,
        bubbles: true,
      }),
    );
  });
}

test("点击已定位标记后立即缩放会保留用户视野，再次点击仍能定位", async ({
  page,
}) => {
  const map = await openDelayedPoint(page);
  const pin = map.getByRole("button", { name: "汉口水塔" });
  await selectAndZoom(pin);
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await expect(map).toHaveAttribute("data-zoom", "14");
  await pin.click();
  await expect(map).toHaveAttribute("data-zoom", "17");
});

test("点击定位后立即滚轮缩放，在路由提交前也保留手动视野", async ({ page }) => {
  const map = await openDelayedPoint(page);
  await selectAndZoom(page.getByRole("button", { name: "在地图查看巴公房子" }));
  await expect(map).toHaveAttribute("data-zoom", "14");
  await expect(page).toHaveURL(/pin=banov-mansion/);
  await expect(page.locator("html")).toHaveAttribute(
    "data-poi-requested",
    "true",
  );
  await page.clock.runFor(5500);
  await expect(
    map.getByRole("button", { name: "巴公房子", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(map).toHaveAttribute("data-zoom", "14");
  // A repeat click is a new request even when the URL is unchanged.
  await page.getByRole("button", { name: "在地图查看巴公房子" }).click();
  await expect(map).toHaveAttribute("data-zoom", "17");
  await map.hover();
  await page.mouse.wheel(0, 120);
  await expect(map).toHaveAttribute("data-zoom", "16");
  await page.getByRole("button", { name: "在地图查看汉口水塔" }).click();
  await expect(map).toHaveAttribute("data-zoom", "17");
});
