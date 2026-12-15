/// <reference types="@cloudflare/vitest-plugin/types" />
import { exports } from "cloudflare:workers";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { describe, expect, it } from "vite-plus/test";

const MCP_URL = "https://example.com/mcp";

const clientFetch: typeof fetch = (input, init) => {
  const request = input instanceof Request ? input : new Request(input, init);
  const url = new URL(request.url);
  return exports.default.fetch(
    new Request(`${MCP_URL}${url.search}`, request),
  );
};

async function connect(): Promise<Client> {
  const client = new Client({ name: "step-01-test", version: "0.1.0" }, { capabilities: {} });
  const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), { fetch: clientFetch });
  await client.connect(transport);
  return client;
}

function textOf(result: Awaited<ReturnType<Client["callTool"]>>): string {
  const first = result.content?.[0];
  return first?.type === "text" ? first.text : "";
}

describe("the MCP endpoint", () => {
  it("lists the two tools", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(["get_time", "greet"]);
    await client.close();
  });

  it("answers a greet call with a greeting and structured content", async () => {
    const client = await connect();
    const result = await client.callTool({ name: "greet", arguments: { name: "Ada" } });
    expect(result.isError).toBeFalsy();
    expect(textOf(result)).toContain("Ada");
    expect(result.structuredContent).toEqual({
      greeting: "Hello, Ada! Welcome to Stockroom.",
      name: "Ada",
    });
    await client.close();
  });

  it("answers get_time with an ISO timestamp in the requested zone", async () => {
    const client = await connect();
    const result = await client.callTool({
      name: "get_time",
      arguments: { timezone: "Asia/Karachi" },
    });
    const structured = result.structuredContent as { time: string; timezone: string };
    expect(result.isError).toBeFalsy();
    expect(structured.timezone).toBe("Asia/Karachi");
    expect(structured.time).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/);
    expect(Date.parse(structured.time)).not.toBeNaN();
    // Karachi is UTC+5 all year, so the offset tells us the zone was applied.
    expect(structured.time.endsWith("+05:00")).toBe(true);
    await client.close();
  });

  it("rejects a timezone that is not an IANA name", async () => {
    const client = await connect();
    const result = await client.callTool({
      name: "get_time",
      arguments: { timezone: "not a zone" },
    });
    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain("IANA timezone name");
    await client.close();
  });

  it("gives a recoverable error for a well-shaped zone that does not exist", async () => {
    const client = await connect();
    const result = await client.callTool({
      name: "get_time",
      arguments: { timezone: "Asia/Nowhere" },
    });
    expect(result.isError).toBe(true);
    const text = textOf(result);
    expect(text).toContain("Asia/Nowhere");
    expect(text).toContain("leave timezone out for UTC");
    // The model must not be handed the runtime's raw Intl wording.
    expect(text).not.toContain("Invalid time zone specified");
    await client.close();
  });

  it("defaults to UTC when no timezone is given", async () => {
    const client = await connect();
    const result = await client.callTool({ name: "get_time", arguments: {} });
    const structured = result.structuredContent as { time: string; timezone: string };
    expect(result.isError).toBeFalsy();
    expect(structured.timezone).toBe("UTC");
    await client.close();
  });

  it("keeps no state between 20 concurrent calls", async () => {
    const client = await connect();
    const names = Array.from({ length: 20 }, (_, index) => `caller-${index}`);

    const results = await Promise.all(
      names.map((name) => client.callTool({ name: "greet", arguments: { name } })),
    );

    results.forEach((result, index) => {
      expect(textOf(result)).toBe(`Hello, ${names[index]}! Welcome to Stockroom.`);
      expect(result.structuredContent).toEqual({
        greeting: `Hello, ${names[index]}! Welcome to Stockroom.`,
        name: names[index],
      });
    });
    await client.close();
  });
});
