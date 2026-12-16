https://learn-mcp-step-02.inventory-mcp.workers.dev/mcp

# Step 02: Designing Good Tools — Notes

Four notes tools on Cloudflare Workers, stored in one Workers KV namespace (`NOTES`) so every copy of the Worker reads the same data. This step replaces the step 1 demo tools.

## Run it, test it, deploy it

```bash
cd step-02-tool-design
npm install
npm run dev        # local Worker; the MCP endpoint is the printed URL + /mcp
npm test           # 13 tests over a real MCP client
npm run deploy     # cf deploy, to learn-mcp-step-02
```

**The `NOTES` namespace.** Create it once, then put its ID in `cloudflare.config.ts`:

```bash
npx cf kv namespaces create --title learn-mcp-step-02-notes
```

```ts
// cloudflare.config.ts
env: {
  NOTES: bindings.kv({ id: "<namespace-id>" }),
},
```

The ID is not a secret, so it is safe to commit. `cf workers types` generates `env.NOTES` from that binding, and `src/server.ts` reads it per request.

**Why KV and not memory:** Cloudflare runs many copies of a Worker and recycles them, so notes in a module-level variable vanish or go missing depending on which copy answers. KV is shared, so they persist.

## Bad vs. good design

`BAD-DESIGN.md` compares the deployed `list_notes` with a deliberately bad version in `src/tools/notes-query-bad.ts` (never registered in the live server) and explains why the good one is picked more often.

## Practice questions

Practice: 1 B, 2 A, 3 C, 4 D, 5 A, 6 B, 7 D, 8 A, 9 C, 10 D, 11 A, 12 C, 13 D, 14 C, 15 B

## Reflection

What I learned: designing focused CRUD tools (`list_notes`, `get_note`, `create_note`, `delete_note`) with strict Zod schemas, `structuredContent`, safety annotations (`readOnlyHint`, `destructiveHint`), and recoverable errors backed by Workers KV.
What was hard and how I got past it: understanding that hosts use tool names and description openings as search keys, and wiring the `NOTES` KV binding into `cloudflare.config.ts` so state persists across Worker isolates.
What I will learn next on my own: adding MCP Resources and Prompts in Step 03 to expose read-only context and reusable workflow templates alongside tools.
