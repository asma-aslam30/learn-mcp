import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { noteResourcesChanged } from "../change-events.ts";
import { noteKey, noteSchema } from "../notes.ts";

export function registerCreateNote(server: McpServer, notes: KVNamespace): void {
  server.registerTool(
    "create_note",
    {
      title: "Create a note",
      description:
        "Save a new note with a title and a body, and return it with the new ID. Use it when the user asks you to remember, record, save or jot something down. This always makes a new note; to change an existing note, ask the user before deleting and recreating it. It writes one note and changes nothing else.",
      inputSchema: z.object({
        title: z
          .string({ error: "Give the note a short title as text." })
          .min(1, "Give the note a title")
          .max(200, "Keep the title to 200 characters or fewer.")
          .describe("A short title, up to 200 characters, such as 'Call with Karachi Foods'."),
        body: z
          .string({ error: "Give the note a body of text." })
          .min(1, "Give the note some text")
          .max(
            10_000,
            "Keep the note to 10,000 characters or fewer; split it into two notes if it is longer.",
          )
          .describe("The note itself, up to 10,000 characters."),
      }),
      outputSchema: z.object({ note: noteSchema }),
      // Additive, not destructive; not repeatable, since each call adds a note.
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ title, body }) => {
      const note = {
        id: crypto.randomUUID(),
        title,
        body,
        createdAt: new Date().toISOString(),
      };

      // The title and date go in as metadata so list_notes can show them
      // without reading every note's body.
      await notes.put(noteKey(note.id), JSON.stringify(note), {
        metadata: { title: note.title, createdAt: note.createdAt },
      });

      // After the write, so a client that re-lists on the notice sees the note.
      noteResourcesChanged();

      return {
        content: [{ type: "text", text: `Saved note "${note.title}" with ID ${note.id}.` }],
        structuredContent: { note },
      };
    },
  );
}
