import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { noteResourcesChanged } from "../change-events.ts";
import { noteKey, noteSchema } from "../notes.ts";

export function registerDeleteNote(server: McpServer, notes: KVNamespace): void {
  server.registerTool(
    "delete_note",
    {
      title: "Delete a note",
      description:
        "Permanently delete one saved note by its ID. Use it only when the user has asked to delete or remove a note. If you are unsure which note they mean, call list_notes or get_note first and confirm with the user. This cannot be undone; there is no restore.",
      inputSchema: z.object({
        id: z
          .uuid({
            error: "Give a note ID, the 36-character UUID that list_notes or create_note returns.",
          })
          .describe("The ID of the note to delete, as returned by list_notes or create_note."),
      }),
      outputSchema: z.object({ note: noteSchema }),
      // Deleting a missing note is a no-op error, so a retry is safe.
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ id }) => {
      // Read first, so the model learns what it deleted and a wrong ID is a
      // recoverable error rather than a silent no-op.
      const stored = await notes.get<z.infer<typeof noteSchema>>(noteKey(id), "json");

      if (!stored) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `No note has the ID ${id}, so nothing was deleted. It may have been deleted already, or the ID may be mistyped. Call list_notes to see the note IDs that exist.`,
            },
          ],
        };
      }

      await notes.delete(noteKey(id));

      noteResourcesChanged();

      return {
        content: [{ type: "text", text: `Deleted note "${stored.title}" (${stored.id}).` }],
        structuredContent: { note: stored },
      };
    },
  );
}
