import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { App } from "../src/app/App";
import { loadRepository } from "../src/data/content";
import { Explore } from "../src/features/explore/Explore";
import { createMapAdapter } from "../src/map/adapter";

const placeCount = loadRepository().listPlaces().length;

function go(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe("档案页面", () => {
  it("只切换定位时复用筛选结果，查询变化后重新搜索", async () => {
    const repository = loadRepository();
    const search = vi.spyOn(repository, "searchPlaces");
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/?q=黎黄陂路"]}>
        <Link to="/?q=黎黄陂路&pin=lihuangpi-road">切换定位</Link>
        <Link to="/?q=汉口水塔">切换查询</Link>
        <Link to="/?q=汉口水塔&images=1">切换影像筛选</Link>
        <Explore repository={repository} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("article")).toBeVisible();
    const before = search.mock.calls.length;
    expect(before).toBeGreaterThan(0);
    await user.click(screen.getByRole("link", { name: "切换定位" }));
    expect(search).toHaveBeenCalledTimes(before);
    await user.click(screen.getByRole("link", { name: "切换查询" }));
    expect(search).toHaveBeenCalledTimes(before + 1);
    expect(
      within(screen.getByRole("article")).getByRole("link", {
        name: "汉口水塔",
      }),
    ).toBeVisible();
    await user.click(screen.getByRole("link", { name: "切换影像筛选" }));
    expect(search).toHaveBeenCalledTimes(before + 2);
    expect(search).toHaveBeenLastCalledWith("汉口水塔", { withImages: true });
  });

  it("无地图服务时提供全部地点档案链接", async () => {
    go("/");
    expect(
      await screen.findByText(
        "当前以列表模式展示，仍可搜索地点、浏览档案和影像。",
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(placeCount);
    for (const name of ["江汉关博物馆", "汉口水塔", "黎黄陂路街区"]) {
      expect(screen.getByRole("link", { name })).toHaveAttribute(
        "href",
        expect.stringMatching(/^\/place\//),
      );
    }
  });

  it("搜索名称和旧称，展示无结果并清空搜索", async () => {
    const user = userEvent.setup();
    go("/?q=夷玛街");
    const input = await screen.findByRole("searchbox", {
      name: "搜索地点、旧称或事件",
    });
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(
      screen.getByRole("link", { name: "黎黄陂路街区" }),
    ).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, "missing");
    expect(screen.getByText("没有找到匹配的地点")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "清空搜索" }));
    expect(screen.getAllByRole("article")).toHaveLength(placeCount);
    expect(input).toHaveFocus();
  });

  it("详情展示时间轴、年代待核实和可回查出处", async () => {
    go("/place/lihuangpi-road");
    expect(
      await screen.findByRole("heading", { name: "黎黄陂路街区" }),
    ).toBeVisible();
    expect(screen.getByText("年代待核实")).toBeVisible();
    const timeline = screen.getByRole("region", { name: "历史时间轴" });
    expect(
      within(timeline).getByRole("heading", { name: "定名黎黄陂路" }),
    ).toBeVisible();
    expect(
      screen.getByRole("img", { name: "2011 年的黎黄陂路街景" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "CC BY-SA 3.0" })).toHaveAttribute(
      "href",
      "https://creativecommons.org/licenses/by-sa/3.0/",
    );
    const sources = screen.getByRole("region", { name: "资料来源" });
    expect(within(sources).getAllByRole("link")).toHaveLength(5);
    expect(screen.getByText("参考点 ·")).toBeVisible();
  });

  it("未收录地点显示 404 和返回入口", async () => {
    go("/place/inexistent");
    expect(
      await screen.findByRole("heading", { name: "这处地点尚未收录" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "返回探索" })).toHaveAttribute(
      "href",
      "/",
    );
  });
});

describe("地图适配器", () => {
  it("缺失或无效的地图配置返回列表模式", () => {
    for (const serviceHost of [
      "",
      "https://[::1",
      "//other.example/_AMapService",
      "https://example.com",
      "/_AMapService?jscode=bad",
    ]) {
      expect(createMapAdapter({ webKey: "test", serviceHost })).toEqual({
        mode: "list-only",
      });
    }
    expect(createMapAdapter({ serviceHost: "/_AMapService" })).toEqual({
      mode: "list-only",
    });
  });

  it("仅在挂载时设置代理地址，不写入浏览器安全码", async () => {
    const adapter = createMapAdapter({
      webKey: "test",
      serviceHost: "/_AMapService",
    });
    if (adapter.mode !== "map") throw new Error("地图未启用");
    expect(document.querySelector("script[src*='webapi.amap.com']")).toBeNull();
    const pending = adapter.mount(
      document.createElement("div"),
      () => {},
      new AbortController().signal,
    );
    expect(window._AMapSecurityConfig).toEqual({
      serviceHost: window.location.origin + "/_AMapService",
    });
    const script = document.querySelector<HTMLScriptElement>(
      "script[src*='webapi.amap.com']",
    );
    expect(script).not.toBeNull();
    script?.dispatchEvent(new Event("error"));
    await expect(pending).rejects.toThrow("地图脚本加载失败");
    delete window._AMapSecurityConfig;
  });

  it("启用配置后仅在挂载地图时加载 SDK", () => {
    const adapter = createMapAdapter({
      webKey: "test",
      serviceHost: "/_AMapService",
    });
    expect(adapter.mode).toBe("map");
    expect(document.querySelector("script[src*='webapi.amap.com']")).toBeNull();
  });
});
