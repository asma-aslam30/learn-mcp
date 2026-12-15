import { McpServer } from "@modelcontextprotocol/server";
import { registerGetTime } from "./tools/get-time.ts";
import { registerGreet } from "./tools/greet.ts";

export function createServer(): McpServer {
  const server = new McpServer({
    name: "stockroom-sales-assistant",
    version: "0.1.0",
  });

  registerGreet(server);
  registerGetTime(server);

  return server;
}
