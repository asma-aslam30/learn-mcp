import { McpServer } from "@modelcontextprotocol/server";
import { env } from "cloudflare:workers";
import { registerCreateNote } from "./tools/create-note.ts";
import { registerDeleteNote } from "./tools/delete-note.ts";
import { registerGetNote } from "./tools/get-note.ts";
import { registerListNotes } from "./tools/list-notes.ts";
import { registerNoteResource } from "./note-resource.ts";
import { registerSummarizeNotes } from "./prompts/summarize-notes.ts";

export function createServer(): McpServer {
  const server = new McpServer({
    name: "stockroom-sales-assistant",
    version: "0.3.0",
  });

  const notes = env.NOTES;
  registerNoteResource(server, notes);
  registerListNotes(server, notes);
  registerGetNote(server, notes);
  registerCreateNote(server, notes);
  registerDeleteNote(server, notes);
  registerSummarizeNotes(server);

  return server;
}
