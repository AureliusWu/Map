import { expect, test } from "@playwright/test";
import type { Content } from "../src/data/validate";

const editor = "http://127.0.0.1:4175";

test("编辑台可新增来源和事件，刷新后仍可审计及导出", async ({
  page,
  request,
}) => {
  await page.goto(editor);
  await expect(page.getByRole("heading", { name: "内容编辑台" })).toBeVisible();
  await expect(page.getByRole("link", { name: "查看来源与许可" })).toHaveCount(
    6,
  );

  await page.getByLabel("记录类型").selectOption("sources");
  await page.getByLabel("记录 ID").fill("editor-test-source");
  await page.getByLabel("史料标题").fill("编辑台测试来源");
  await page.getByLabel("发布机构").fill("测试机构");
  await page.getByLabel("史料链接").fill("https://example.com/");
  await page.getByLabel("访问日期").fill("2026-01-01");
  await page.getByRole("button", { name: "保存到本地" }).click();
  await expect(page.getByRole("status")).toHaveText("已保存到本地");

  await page.getByLabel("记录类型").selectOption("events");
  await page.getByLabel("记录 ID").fill("editor-test-event");
  await page.getByLabel("所属地点").selectOption("jianghan-customs-museum");
  await page.getByLabel("事件标题").fill("编辑台测试事件");
  await page.getByLabel("事件正文").fill("用于测试草稿与档案关联。");
  await page.getByLabel("史料来源").selectOption("editor-test-source");
  await page.getByRole("button", { name: "保存到本地" }).click();
  await expect(page.getByRole("status")).toHaveText("已保存到本地");
  await page.reload();
  await page.getByLabel("记录类型").selectOption("events");
  await page.getByLabel("选择记录").selectOption("editor-test-event");
  await expect(page.getByLabel("事件标题")).toHaveValue("编辑台测试事件");

  const response = await request.get(`${editor}/api/export`);
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-disposition"]).toContain(
    "chronomap-content.json",
  );
  const content: Content = await response.json();
  const place = content.places.find(
    ({ id }) => id === "jianghan-customs-museum",
  );
  expect(place?.eventIds).toContain("editor-test-event");
  expect(
    content.events.find(({ id }) => id === "editor-test-event")
      ?.verificationStatus,
  ).toBe("draft");

  const rejected = await request.put(`${editor}/api/catalog`, {
    headers: { Origin: "https://example.com" },
    data: { revision: 2, content },
  });
  expect(rejected.status()).toBe(403);
});
