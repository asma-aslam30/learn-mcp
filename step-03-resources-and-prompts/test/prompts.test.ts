/// <reference types="@cloudflare/vitest-plugin/types" />
import { exports } from "cloudflare:workers";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { describe, expect, it } from "vite-plus/test";

const MCP_URL = "https://example.com/mcp";

const clientFetch: typeof fetch = (input, init) => {
  const request = input instanceof Request ? input : new Request(input, init);
  const url = new URL(request.url);
  return exports.default.fetch(new Request(`${MCP_URL}${url.search}`, request));
};

async function connect(): Promise<Client> {
  const client = new Client({ name: "step-03-test", version: "0.1.0" }, { capabilities: {} });
  const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), { fetch: clientFetch });
  await client.connect(transport);
  return client;
}

function textOf(result: Awaited<ReturnType<Client["getPrompt"]>>): string {
  return result.messages
    .map((message) => (message.content.type === "text" ? message.content.text : ""))
    .join("\n");
}

describe("the summarize_notes prompt", () => {
  it("is listed with an optional tag argument", async () => {
    const client = await connect();
    const { prompts } = await client.listPrompts();

    const prompt = prompts.find((entry) => entry.name === "summarize_notes");
    expect(prompt).toBeDefined();

    const tag = prompt?.arguments?.find((argument) => argument.name === "tag");
    expect(tag).toBeDefined();
    // Optional, so a client can run the prompt with no arguments at all.
    expect(tag?.required).toBeFalsy();
    await client.close();
  });

  it("returns a user message that sends the model to the notes tools and resources", async () => {
    const client = await connect();
    const text = textOf(await client.getPrompt({ name: "summarize_notes" }));

    expect(text).toContain("list_notes");
    expect(text).toContain("get_note");
    expect(text).toContain("note://{id}");
    // The model must not make notes up when nothing matches.
    expect(text).toContain("do not invent");
    await client.close();
  });

  it("focuses on the tag when one is given, and on every note otherwise", async () => {
    const client = await connect();

    const focused = textOf(
      await client.getPrompt({ name: "summarize_notes", arguments: { tag: "Karachi" } }),
    );
    expect(focused).toContain('"Karachi"');

    const everything = textOf(await client.getPrompt({ name: "summarize_notes" }));
    expect(everything).toContain("all of their notes");
    expect(everything).not.toContain('"Karachi"');
    await client.close();
  });

  it("refuses a tag longer than 100 characters", async () => {
    const client = await connect();
    const outcome = await client
      .getPrompt({ name: "summarize_notes", arguments: { tag: "x".repeat(101) } })
      .then(() => "resolved")
      .catch(() => "rejected");

    expect(outcome).toBe("rejected");
    await client.close();
  });
});
