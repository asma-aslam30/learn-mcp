import { ResourceNotFoundError, ResourceTemplate } from "@modelcontextprotocol/server";
import type { McpServer } from "@modelcontextprotocol/server";
import { listSummaries, noteKey, noteSchema, type Note } from "./notes.ts";

export function noteUri(id: string): string {
  return `note://${id}`;
}

// The SDK merges a template's listed resources into resources/list, but drops
// the callback's nextCursor. The list is therefore capped, and the template
// still reaches every note by ID. A model that needs more than this should
// search with the notes tools; this list is for browsing.
const MAX_LISTED = 100;

export function registerNoteResource(server: McpServer, notes: KVNamespace): void {
  server.registerResource(
    "Note",
    new ResourceTemplate("note://{id}", {
      list: async () => {
        const { summaries } = await listSummaries(notes, "newest", MAX_LISTED);
        return {
          resources: summaries.map((summary) => ({
            uri: noteUri(summary.id),
            name: summary.title,
            title: summary.title,
            description: `A saved note from ${summary.createdAt}.`,
            mimeType: "text/markdown",
            annotations: { lastModified: summary.createdAt },
          })),
        };
      },
    }),
    {
      title: "Note",
      description: "A saved note, as Markdown, that the user can attach to a conversation.",
      mimeType: "text/markdown",
    },
    async (uri, variables) => {
      const value = variables.id;
      const id = Array.isArray(value) ? value[0] : value;
      const valid = noteSchema.shape.id.safeParse(id);

      // A malformed or missing note is a resource that does not exist, so the
      // client gets -32602 rather than an empty contents array.
      if (!valid.success) {
        throw new ResourceNotFoundError(uri.href);
      }

      const note = await notes.get<Note>(noteKey(valid.data), "json");
      if (!note) {
        throw new ResourceNotFoundError(uri.href);
      }

      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text: `# ${note.title}\n\n${note.body}`,
          },
        ],
      };
    },
  );
}
