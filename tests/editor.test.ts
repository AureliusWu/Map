// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { readContentFromDisk } from "../scripts/content-io";
import { openCatalog } from "../scripts/editor/store";

it("keeps a validated SQLite draft across restarts and rejects stale updates", () => {
  const directory = mkdtempSync(join(tmpdir(), "chronomap-editor-"));
  const path = join(directory, "draft.sqlite");
  const root = fileURLToPath(new URL("../", import.meta.url));
  const seed = () => readContentFromDisk(root);
  try {
    const writer = openCatalog(path, seed);
    const reader = openCatalog(path, seed);
    try {
      const { revision, content } = reader.read();
      expect(revision).toBe(0);
      const update = structuredClone(content);
      update.sources[0]!.notes = "测试保存";
      expect(writer.save(revision, update)).toBe(1);
      expect(reader.save(revision, content)).toBeNull();
      const invalid = structuredClone(content);
      invalid.media[0]!.author = null;
      expect(() => writer.save(1, invalid)).toThrow("可重用媒体须记录");
      expect(reader.read()).toEqual({ revision: 1, content: update });
    } finally {
      reader.close();
      writer.close();
    }
    const reopened = openCatalog(path, () => {
      throw new Error("已有草稿时无需重新初始化");
    });
    try {
      expect(reopened.read().content.sources[0]?.notes).toBe("测试保存");
    } finally {
      reopened.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it("records moderation history and rejects duplicate or stale decisions", () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const catalog = openCatalog(":memory:", () => readContentFromDisk(root));
  const packet = {
    version: 1,
    id: "e3758ec6-cd01-4bd4-8bea-479ddc8c541e",
    placeId: "dazhimen-station",
    kind: "correction",
    message: "测试投稿",
    sourceUrl: "https://example.org/archive",
  } as const;
  try {
    const { inbox } = catalog;
    expect(inbox.add(packet)).toBe(true);
    expect(inbox.add(packet)).toBe(false);
    expect(
      inbox.decide(packet.id, {
        revision: 0,
        decision: "accepted",
        note: "核对通过",
      }),
    ).toBe("ok");
    expect(
      inbox.decide(packet.id, {
        revision: 0,
        decision: "declined",
        note: "旧窗口的决定",
      }),
    ).toBe("conflict");
    expect(
      inbox.decide(packet.id, {
        revision: 1,
        decision: "withdrawn",
        note: "撤回申请",
      }),
    ).toBe("ok");
    expect(
      inbox.decide(packet.id, {
        revision: 2,
        decision: "accepted",
        note: "重复审核",
      }),
    ).toBe("conflict");
    expect(inbox.list()[0]).toMatchObject({
      contribution: packet,
      status: "withdrawn",
      revision: 2,
      reviews: [{ decision: "accepted" }, { decision: "withdrawn" }],
    });
  } finally {
    catalog.close();
  }
});
