import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// Teaching material for step 2, not part of the deployed server. It is never
// registered from src/server.ts: a vague tool name in the live tool list can
// steal calls from the well-described ones. BAD-DESIGN.md explains each flaw.
export function registerBadQuery(server: McpServer, notes: KVNamespace): void {
  server.registerTool(
    // 1. The name shares no word with how people ask for notes ("show my
    //    notes", "what notes do I have"), so a client that searches tool
    //    names on demand has nothing to match.
    "query",
    {
      // 2. No title and no description. The model's only input when choosing
      //    a tool is the name, description and schema, and one of the three
      //    is a single vague word.
      inputSchema: z.object({
        // 3. A free-text filter instead of sort and limit: the model cannot
        //    know the syntax, and the server cannot refuse a wrong value.
        filter: z.string().optional().describe("Filter"),
      }),
      // 4. No annotations, so the host assumes the worst case: not read-only,
      //    destructive and open-world.
    },
    async () => {
      // 5. Returns every note with its full body: one call fills the model's
      //    context with text it did not ask for.
      const page = await notes.list({ prefix: "note:" });
      const lines: string[] = [];
      for (const key of page.keys) {
        const note = await notes.get<{ title: string; body: string }>(key.name, "json");
        if (note) lines.push(`${note.title}: ${note.body}`);
      }
      return { content: [{ type: "text", text: lines.join("\n") }] };
    },
  );
}
