/// <reference types="@cloudflare/vitest-plugin/types" />
import { env } from "cloudflare:workers";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { McpServer } from "@modelcontextprotocol/server";
import { describe, expect, it } from "vite-plus/test";
import { registerBadQuery } from "../src/tools/notes-query-bad.ts";

// The bad tool is never registered in src/server.ts, so this file builds a
// scratch server holding only that tool and talks to it over a linked pair.
async function connectToBadTool(): Promise<Client> {
  const server = new McpServer({ name: "bad-design-scratch", version: "0.1.0" });
  registerBadQuery(server, env.NOTES);

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);

  const client = new Client({ name: "bad-design-test", version: "0.1.0" }, { capabilities: {} });
  await client.connect(clientTransport);
  return client;
}

describe("the deliberately bad tool", () => {
  it("advertises the flaws BAD-DESIGN.md describes", async () => {
    const client = await connectToBadTool();
    const { tools } = await client.listTools();
    const [tool] = tools;

    expect(tool.name).toBe("query");
    expect(tool.title).toBeUndefined();
    expect(tool.description).toBeUndefined();
    expect(tool.annotations).toBeUndefined();
    expect(tool.outputSchema).toBeUndefined();

    // A free-text filter: no enum, no format, no length limit, so the server
    // has nothing to refuse and the model has nothing to aim at.
    const filter = tool.inputSchema.properties?.filter as Record<string, unknown>;
    expect(filter.type).toBe("string");
    expect(filter.enum).toBeUndefined();
    expect(filter.format).toBeUndefined();
    expect(filter.maxLength).toBeUndefined();

    await client.close();
  });

  it("returns every note's full body in one call", async () => {
    const client = await connectToBadTool();

    const result = await client.callTool({ name: "query", arguments: { filter: "anything" } });
    const text = result.content?.[0]?.type === "text" ? result.content[0].text : "";

    // No pagination and no summary: whatever notes exist, their whole text
    // arrives together. Empty here, but the shape is the point.
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toBeUndefined();
    expect(typeof text).toBe("string");

    await client.close();
  });
});
