https://learn-mcp-step-01.inventory-mcp.workers.dev/mcp

# Step 01: Hello World Notes

A remote MCP server on Cloudflare Workers: two read-only tools, `greet` and `get_time`, served over Streamable HTTP at `/mcp`. No auth, no database, nothing kept in memory between requests.

## How it is put together

| File | What it does |
| --- | --- |
| `src/index.ts` | Creates the `createMcpHandler` handler once at module scope and exports the Worker's `fetch` |
| `src/server.ts` | The factory: builds a new `McpServer` and registers the tools |
| `src/tools/greet.ts` | The `greet` tool, with its input and output schemas |
| `src/tools/get-time.ts` | The `get_time` tool, plus the small date helpers it needs |
| `test/stateless.test.ts` | 7 tests over a real MCP client, including 20 concurrent calls |

The handler is module scope because it holds nothing about any request. Everything that knows about a request is built inside `createServer`, which runs once per request. That split is the whole design.

## Run it locally

```bash
npm install
npm run dev
```

`cf dev` prints a local URL. The MCP endpoint is at that URL plus `/mcp`. To try it without an AI app, point the MCP Inspector at the URL `cf dev` prints and call `greet` and `get_time` from there.

## Test it

```bash
npm test          # 7 tests in the Workers runtime
npm run typecheck # cf workers types && tsc
```

The tests connect a real MCP client to the Worker through `exports.default.fetch`, so they exercise the actual transport rather than calling the tool functions directly. The concurrency test sends 20 different names at once and checks each reply carries its own name: if the `McpServer` were ever hoisted to module scope, that test is what would fail.

## Deploy it

```bash
npm run deploy
```

The Worker is named `learn-mcp-step-01` in `cloudflare.config.ts`, so it deploys beside any later step rather than replacing it. The deploy prints the public URL; the MCP endpoint is that URL plus `/mcp`. Nothing secret is involved yet, so there are no `cf workers secrets update` commands and no `.dev.vars`.

## Connect it

Add `https://learn-mcp-step-01.inventory-mcp.workers.dev/mcp` as a custom connector on the Claude account (once, under **Customize → Connectors**), which makes it available in claude.ai, Claude Desktop and the mobile apps. In ChatGPT, add it as a custom MCP server. A prompt like "Say hello to Ada" should make the model call `greet`.

## Reflection

**What I learned:** How a stateless MCP server is structured on Workers, and why the handler lives at module scope while the `McpServer` is rebuilt on every request.

**What was hard and how I got past it:** Seeing that `get_time` needs the time zone validated twice, once as a shape in the schema and once against the runtime's data, because a well-formed name like `Asia/Nowhere` still isn't a real zone.

**What I will learn next on my own:** Designing tool names, descriptions and schemas so the model picks the right tool, which is step 2.
