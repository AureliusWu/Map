import { expect, test } from "@playwright/test";
import type { Content } from "../src/data/validate";

const editor = "http://127.0.0.1:4175";

test("编辑台可新增来源和事件，刷新后仍可审计及导出", async ({
  page,
  request,
}) => {
  await page.goto(editor);
  const records = page.getByRole("region", { name: "档案记录" });
  await expect(page.getByRole("heading", { name: "内容编辑台" })).toBeVisible();
  const initialResponse = await request.get(`${editor}/api/export`);
  expect(initialResponse.ok()).toBe(true);
  const initialContent: Content = await initialResponse.json();
  await expect(page.getByRole("link", { name: "查看来源与许可" })).toHaveCount(
    initialContent.media.length,
  );

  await page.getByLabel("记录类型").selectOption("sources");
  await page.getByLabel("记录 ID").fill("editor-test-source");
  await page.getByLabel("史料标题").fill("编辑台测试来源");
  await page.getByLabel("发布机构").fill("测试机构");
  await page.getByLabel("史料链接").fill("https://example.com/");
  await page.getByLabel("访问日期").fill("2026-01-01");
  await page.getByRole("button", { name: "保存到本地" }).click();
  await expect(records.getByRole("status")).toHaveText("已保存到本地");

  await page.getByLabel("记录类型").selectOption("events");
  await page.getByLabel("记录 ID").fill("editor-test-event");
  await page.getByLabel("所属地点").selectOption("jianghan-customs-museum");
  await page.getByLabel("事件标题").fill("编辑台测试事件");
  await page.getByLabel("事件正文").fill("用于测试草稿与档案关联。");
  await page.getByLabel("史料来源").selectOption("editor-test-source");
  await page.getByRole("button", { name: "保存到本地" }).click();
  await expect(records.getByRole("status")).toHaveText("已保存到本地");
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

test("投稿文件可以离线交给编辑，人工通过和撤回后保留历史", async ({
  page,
  request,
}) => {
  await page.goto("/place/dazhimen-station");
  await page.getByText("提交纠错或补充", { exact: true }).click();
  await page.getByLabel("说明", { exact: true }).fill("测试用纠错说明");
  await page.getByLabel("公开资料链接").fill("https://example.org/archive");
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "下载投稿文件" }).click();
  const file = await (await downloaded).path();

  await page.goto(editor);
  const review = page.getByRole("region", { name: "投稿审核" });
  const upload = review.getByLabel("选择投稿 JSON");
  await upload.setInputFiles(file);
  await review.getByRole("button", { name: "导入待审" }).click();
  await expect(
    review.getByRole("heading", { name: "待审核 · 纠错" }),
  ).toBeVisible();
  await upload.setInputFiles(file);
  await review.getByRole("button", { name: "导入待审" }).click();
  await expect(review.getByRole("status")).toHaveText("这份投稿已经导入");

  await review.getByLabel("审核意见").fill("编辑复核完成");
  await review.getByRole("button", { name: "通过", exact: true }).click();
  await expect(
    review.getByRole("heading", { name: "审核通过 · 纠错" }),
  ).toBeVisible();
  await review.getByLabel("审核意见").fill("测试撤回");
  await review.getByRole("button", { name: "撤回", exact: true }).click();
  await expect(
    review.getByRole("heading", { name: "已撤回 · 纠错" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    review.getByRole("heading", { name: "已撤回 · 纠错" }),
  ).toBeVisible();
  await expect(review.getByText(/编辑复核完成/)).toBeVisible();
  await expect(review.getByText(/测试撤回/)).toBeVisible();
  const response = await request.get(`${editor}/api/export`);
  expect(await response.text()).not.toContain("测试用纠错说明");
});
