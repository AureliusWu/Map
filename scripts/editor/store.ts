import { DatabaseSync } from "node:sqlite";
import { openInbox } from "./inbox.ts";
import { validateContent, type RawContent } from "../../src/data/validate.ts";

export function openCatalog(path: string, seed: () => RawContent) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS catalog (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      revision INTEGER NOT NULL,
      content TEXT NOT NULL
    ) STRICT;
  `);

  if (!db.prepare("SELECT 1 FROM catalog WHERE id = 1").get()) {
    db.prepare("INSERT OR IGNORE INTO catalog VALUES (1, 0, ?)").run(
      JSON.stringify(validateContent(seed())),
    );
  }

  return {
    inbox: openInbox(db),
    read() {
      const row = db
        .prepare("SELECT revision, content FROM catalog WHERE id = 1")
        .get() as { revision: number; content: string };
      return {
        revision: row.revision,
        content: validateContent(JSON.parse(row.content)),
      };
    },
    save(revision: number, raw: RawContent): number | null {
      const content = validateContent(raw);
      const result = db
        .prepare(
          "UPDATE catalog SET revision = revision + 1, content = ? WHERE id = 1 AND revision = ?",
        )
        .run(JSON.stringify(content), revision);
      return result.changes ? revision + 1 : null;
    },
    close: () => db.close(),
  };
}
