import { createMcpHandler } from "agents/mcp/server";
import { setNotifier } from "./change-events.ts";
import { createServer } from "./server.ts";

// Module scope holds the handler and nothing about any request. `createServer`
// runs per request, so no tool call can see another caller's data.
const handler = createMcpHandler(createServer, { route: "/mcp" });

// The handler owns the subscriptions/listen bus; the per-request servers do
// not, so tools publish change notices through this one reference.
setNotifier(handler.notify);

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/mcp") {
      return handler(request, env, ctx);
    }
    return Promise.resolve(new Response("Not found. The MCP endpoint is at /mcp.", { status: 404 }));
  },
} satisfies ExportedHandler<Env>;
