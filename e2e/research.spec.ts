import { expect, test } from "@playwright/test";
import { readCityPackage } from "../scripts/content-io";
import { createResearchData } from "../src/data/research";

test("手机端跨地点研究、核查出处并直达候车厅事件", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "主导航" })
    .getByRole("link", { name: "史料研究" })
    .click();
  await expect(page).toHaveTitle("武汉史料研究 · 时光地图");
  await page
    .getByRole("searchbox", { name: "关键词与年份" })
    .fill("长江大桥 1957");
  await page.getByRole("button", { name: "检索", exact: true }).click();
  const results = page.getByRole("region", { name: "检索结果" });
  await expect(results.getByRole("link")).toHaveCount(3);
  await results.getByRole("link", { name: /事件.*武汉长江大桥通车/ }).click();
  const network = page.getByRole("region", { name: "关联图谱" });
  const related = network.getByRole("region", { name: "关联事件" });
  await expect(
    related.getByRole("link", { name: "武汉长江大桥建成通车 65 周年" }),
  ).toHaveAttribute(
    "href",
    "https://www.wuhan.gov.cn/sy/kwh/202210/t20221016_2059302.shtml",
  );
  await related.getByRole("link", { name: "候车厅的建造年代" }).click();
  await expect(
    network.getByRole("heading", { name: "候车厅的建造年代", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/record=dazhimen-station-waiting-hall/);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.reload();
  await network.getByRole("link", { name: "打开档案" }).click();
  await expect(page).toHaveURL(
    /\/place\/dazhimen-station#event-dazhimen-station-waiting-hall$/,
  );
  await expect(
    page.locator("#event-dazhimen-station-waiting-hall"),
  ).toBeFocused();
  await page.getByRole("link", { name: "返回史料研究" }).click();
  await expect(
    network.getByRole("heading", { name: "候车厅的建造年代", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("searchbox", { name: "关键词与年份" }),
  ).toHaveValue("长江大桥 1957");
});

test("从档案照片可到影像原图和馆藏档号，研究 JSON 匹配站点数据", async ({
  page,
  request,
}) => {
  await page.goto("/research?q=大智门%201911&type=image");
  const results = page.getByRole("region", { name: "检索结果" });
  await expect(results.getByRole("link")).toHaveCount(1);
  const network = page.getByRole("region", { name: "关联图谱" });
  await expect(
    network.getByRole("heading", { name: "1911 年 11 月的汉口火车站" }),
  ).toBeVisible();
  const download = page.getByRole("link", { name: "下载关系数据（JSON）" });
  await expect(download).toHaveAttribute(
    "href",
    "/data/wuhan/research-v1.json",
  );
  const response = await request.get("/data/wuhan/research-v1.json");
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("application/json");
  const { city, content } = readCityPackage(process.cwd());
  expect(await response.json()).toEqual(createResearchData(city, content));
  await network.getByRole("link", { name: "打开档案" }).click();
  const media = page.locator("#media-dazhimen-station-1911-archive");
  await expect(media).toBeFocused();
  await expect(media.getByText(/WS01-062/)).toBeVisible();
  await expect(
    media.getByRole("link", { name: "到来源站查看原图" }),
  ).toHaveAttribute("href", "https://hpcbristol.net/visual/ws01-062");
});
