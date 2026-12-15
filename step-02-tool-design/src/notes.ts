import { z } from "zod";

// One note, as it is stored and as every tool returns it.
export const noteSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  body: z.string(),
  createdAt: z.string(),
});

export type Note = z.infer<typeof noteSchema>;

// What list_notes returns: enough to choose a note, without its body.
export const summarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  createdAt: z.string(),
});

export type NoteSummary = z.infer<typeof summarySchema>;

// The details list_notes needs (title, date) are stored as KV metadata, so
// listing notes costs one KV call and never reads a body.
type NoteMetadata = { title: string; createdAt: string };

export function noteKey(id: string): string {
  return `note:${id}`;
}

export function summaryOf(note: Note): NoteSummary {
  return { id: note.id, title: note.title, createdAt: note.createdAt };
}

// KV lists keys in lexicographic order and cannot list newest first, so the
// one place that needs "newest" reads every key page, sorts in memory, and
// slices. The cap is well above a notes demo and keeps the call bounded.
const MAX_KEYS = 1_000;

export async function listSummaries(
  notes: KVNamespace,
  sort: "newest" | "oldest" | "title",
  limit: number,
): Promise<{ summaries: NoteSummary[]; total: number }> {
  const summaries: NoteSummary[] = [];
  let cursor: string | undefined;

  do {
    const page = await notes.list<NoteMetadata>({ prefix: "note:", cursor, limit: 1_000 });
    for (const key of page.keys) {
      summaries.push({
        id: key.name.slice("note:".length),
        title: key.metadata?.title ?? "(untitled)",
        createdAt: key.metadata?.createdAt ?? "",
      });
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor && summaries.length < MAX_KEYS);

  summaries.sort((a, b) => {
    if (sort === "title") return a.title.localeCompare(b.title);
    const order = a.createdAt.localeCompare(b.createdAt);
    return sort === "oldest" ? order : -order;
  });

  return { summaries: summaries.slice(0, limit), total: summaries.length };
}
