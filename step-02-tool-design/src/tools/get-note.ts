import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { noteKey, noteSchema } from "../notes.ts";

export function registerGetNote(server: McpServer, notes: KVNamespace): void {
  server.registerTool(
    "get_note",
    {
      title: "Get a note",
      description:
        "Return one saved note in full: its ID, title, body and creation date. Use it when you already have a note's ID and need what the note says. If you only know roughly what the note is about, call list_notes first to find its ID. It reads the note and changes nothing.",
      inputSchema: z.object({
        id: z
          .uuid({
            error: "Give a note ID, the 36-character UUID that list_notes or create_note returns.",
          })
          .describe("The note's ID, as returned by list_notes or create_note."),
      }),
      outputSchema: z.object({ note: noteSchema }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ id }) => {
      const stored = await notes.get<z.infer<typeof noteSchema>>(noteKey(id), "json");

      if (!stored) {
        // A tool error, not a throw: the model can read this and try list_notes.
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `No note has the ID ${id}. It may have been deleted, or the ID may be mistyped. Call list_notes to see the note IDs that exist, then call get_note with one of them.`,
            },
          ],
        };
      }

      return {
        content: [{ type: "text", text: `# ${stored.title}\n\n${stored.body}` }],
        structuredContent: { note: stored },
      };
    },
  );
}
