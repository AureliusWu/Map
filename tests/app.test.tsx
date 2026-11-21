import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { App } from "../src/app/App";
import { createMapAdapter } from "../src/map/adapter";

function go(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe("R1 页面", () => {
  it("无地图服务时提供三个可访问的档案链接", async () => {
    go("/");
    expect(
      await screen.findByText("地图需配置高德 Key，当前展示地点列表。"),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(3);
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
      name: "搜索地点或旧称",
    });
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(
      screen.getByRole("link", { name: "黎黄陂路街区" }),
    ).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, "missing");
    expect(screen.getByText("没有找到匹配的地点")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "清空搜索" }));
    expect(screen.getAllByRole("article")).toHaveLength(3);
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
    expect(screen.getByText("资料图片待补充")).toBeVisible();
    const sources = screen.getByRole("region", { name: "资料来源" });
    expect(within(sources).getAllByRole("link")).toHaveLength(3);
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
  it("无配置和配置不全时返回可渲染的降级状态", () => {
    expect(createMapAdapter({})).toEqual({
      mode: "list-only",
      reason: "missing-config",
    });
    expect(createMapAdapter({ webKey: "fixture" })).toEqual({
      mode: "list-only",
      reason: "missing-config",
    });
    expect(
      createMapAdapter({ webKey: " ", serviceHost: "https://example.com" }),
    ).toEqual({ mode: "list-only", reason: "missing-config" });
  });

  it("配置完整时说明 SDK 留待 R2", () => {
    expect(
      createMapAdapter({
        webKey: "fixture",
        serviceHost: "https://example.com",
      }),
    ).toEqual({ mode: "list-only", reason: "provider-pending" });
  });
});
