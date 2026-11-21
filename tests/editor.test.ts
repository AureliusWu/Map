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
