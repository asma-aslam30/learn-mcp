import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { listSummaries, summarySchema } from "../notes.ts";

export function registerListNotes(server: McpServer, notes: KVNamespace): void {
  server.registerTool(
    "list_notes",
    {
      title: "List notes",
      description:
        "List the notes you have saved, newest first by default, with only each note's title, date and ID — never its full text. Use it to answer questions like what notes exist, or to find a note's ID before calling get_note or delete_note. It reads nothing else and changes nothing.",
      inputSchema: z.object({
        sort: z
          .enum(["newest", "oldest", "title"], { error: "Use one of newest, oldest or title." })
          .default("newest")
          .describe("Order of the results: newest first, oldest first, or alphabetically by title."),
        limit: z
          .number({ error: "Ask for a whole number of notes, from 1 to 50." })
          .int({ error: "Ask for a whole number of notes, from 1 to 50." })
          .min(1, { error: "Ask for at least 1 note." })
          .max(50, { error: "Ask for at most 50 notes at a time." })
          .default(20)
          .describe("How many notes to return, from 1 to 50. Defaults to 20."),
      }),
      outputSchema: z.object({
        notes: z.array(summarySchema),
        total: z.number(),
      }),
      // Every hint is set: an omitted one falls back to the host's cautious
      // default (destructive and open-world are true when unset).
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ sort, limit }) => {
      const { summaries, total } = await listSummaries(notes, sort, limit);

      if (summaries.length === 0) {
        return {
          content: [{ type: "text", text: "No notes yet. Create one with create_note." }],
          structuredContent: { notes: [], total: 0 },
        };
      }

      // Say when the list is short of the total, so the model knows to page
      // or narrow instead of assuming it has seen every note.
      const shown = `Showing ${summaries.length} of ${total} notes.`;
      const more = summaries.length < total ? " Ask for more or use a different sort to see the rest." : "";
      const lines = summaries.map((note) => `- ${note.title} (${note.id}), ${note.createdAt}`);

      return {
        content: [{ type: "text", text: `${shown}${more}\n${lines.join("\n")}` }],
        structuredContent: { notes: summaries, total },
      };
    },
  );
}
