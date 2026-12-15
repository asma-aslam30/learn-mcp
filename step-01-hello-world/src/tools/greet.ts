import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const greeting = z.object({
  greeting: z.string(),
  name: z.string(),
});

export function registerGreet(server: McpServer): void {
  server.registerTool(
    "greet",
    {
      title: "Greet someone",
      description:
        "Return a friendly greeting for one person by name. Use it when the user asks you to greet, say hello to, or welcome someone. It reads nothing and changes nothing.",
      inputSchema: z.object({
        name: z
          .string()
          .min(1, "Give a name to greet")
          .max(100)
          .describe("The name of the person to greet, for example Ada"),
      }),
      outputSchema: greeting,
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ name }) => {
      const output = { greeting: `Hello, ${name}! Welcome to Stockroom.`, name };
      return {
        content: [{ type: "text", text: output.greeting }],
        structuredContent: output,
      };
    },
  );
}
