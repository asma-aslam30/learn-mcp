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

type Note = { id: string; title: string; body: string; createdAt: string };

async function createNote(client: Client, title: string, body: string): Promise<Note> {
  const result = await client.callTool({ name: "create_note", arguments: { title, body } });
  expect(result.isError).toBeFalsy();
  return (result.structuredContent as { note: Note }).note;
}

describe("notes as resources", () => {
  it("advertises a note://{id} template", async () => {
    const client = await connect();
    const { resourceTemplates } = await client.listResourceTemplates();

    const template = resourceTemplates.find((entry) => entry.uriTemplate === "note://{id}");
    expect(template).toBeDefined();
    expect(template?.mimeType).toBe("text/markdown");
    await client.close();
  });

  it("lists a created note without its body", async () => {
    const client = await connect();
    const note = await createNote(client, "Karachi Foods", "Wants a price list on Friday.");

    const { resources } = await client.listResources();
    const listed = resources.find((resource) => resource.uri === `note://${note.id}`);

    expect(listed).toBeDefined();
    expect(listed?.title).toBe("Karachi Foods");
    // A listing carries addresses and titles, never the note's text.
    expect(JSON.stringify(listed)).not.toContain("price list");
    await client.close();
  });

  it("returns the note text from resources/read", async () => {
    const client = await connect();
    const note = await createNote(client, "Stockroom demo", "Follow up on the pricing.");

    const { contents } = await client.readResource({ uri: `note://${note.id}` });
    const [first] = contents;

    expect(first.uri).toBe(`note://${note.id}`);
    expect(first.mimeType).toBe("text/markdown");
    if (!("text" in first)) throw new Error("expected a text resource, not a blob");
    expect(first.text).toContain("Stockroom demo");
    expect(first.text).toContain("Follow up on the pricing.");
    await client.close();
  });

  it("fails as not found for a missing, malformed or deleted note", async () => {
    const client = await connect();

    const missing = "00000000-0000-4000-8000-000000000000";
    await expect(client.readResource({ uri: `note://${missing}` })).rejects.toThrow();

    const malformed = await client
      .readResource({ uri: "note://not-a-uuid" })
      .then(() => "resolved")
      .catch(() => "rejected");
    expect(malformed).toBe("rejected");

    const note = await createNote(client, "Temporary", "Delete me.");
    await client.callTool({ name: "delete_note", arguments: { id: note.id } });
    await expect(client.readResource({ uri: `note://${note.id}` })).rejects.toThrow();

    await client.close();
  });

  it("changes nothing when a note is read", async () => {
    const client = await connect();
    const note = await createNote(client, "Read only", "Reading must not write.");

    await client.readResource({ uri: `note://${note.id}` });
    await client.readResource({ uri: `note://${note.id}` });

    const after = await client.callTool({ name: "get_note", arguments: { id: note.id } });
    expect((after.structuredContent as { note: Note }).note).toEqual(note);
    await client.close();
  });
});
