import type { DatabaseSync } from "node:sqlite";
import type { Contribution, Decision } from "../../src/domain/contribution.ts";

type Review = Omit<Decision, "revision"> & { at: string };

interface Row {
  id: string;
  packet: string;
  received_at: string;
  reviews: string;
}

function read(row: Row) {
  const reviews = JSON.parse(row.reviews) as Review[];
  return {
    contribution: JSON.parse(row.packet) as Contribution,
    receivedAt: row.received_at,
    reviews,
    status: reviews.at(-1)?.decision ?? "pending",
    revision: reviews.length,
  };
}

export function openInbox(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS contribution_inbox (
      id TEXT PRIMARY KEY,
      packet TEXT NOT NULL,
      received_at TEXT NOT NULL,
      reviews TEXT NOT NULL DEFAULT '[]'
    ) STRICT;
  `);
  const byId = db.prepare("SELECT * FROM contribution_inbox WHERE id = ?");
  return {
    list: () =>
      (
        db
          .prepare(
            "SELECT * FROM contribution_inbox ORDER BY received_at DESC, id",
          )
          .all() as unknown as Row[]
      ).map(read),
    add(contribution: Contribution) {
      return Boolean(
        db
          .prepare(
            "INSERT INTO contribution_inbox (id, packet, received_at) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING",
          )
          .run(
            contribution.id,
            JSON.stringify(contribution),
            new Date().toISOString(),
          ).changes,
      );
    },
    decide(id: string, { revision, decision, note }: Decision) {
      const row = byId.get(id) as unknown as Row | undefined;
      if (!row) return "missing";
      const current = read(row);
      if (
        revision !== current.revision ||
        current.status === "withdrawn" ||
        (current.status !== "pending" && decision !== "withdrawn")
      ) {
        return "conflict";
      }
      current.reviews.push({ decision, note, at: new Date().toISOString() });
      const result = db
        .prepare(
          "UPDATE contribution_inbox SET reviews = ? WHERE id = ? AND reviews = ?",
        )
        .run(JSON.stringify(current.reviews), id, row.reviews);
      return result.changes ? "ok" : "conflict";
    },
  };
}
