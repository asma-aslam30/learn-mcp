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
  const client = new Client({ name: "step-03-test", version: "0.1.0" }, { capabilities: {} });
  const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), { fetch: clientFetch });
  await client.connect(transport);
  return client;
}

function textOf(result: Awaited<ReturnType<Client["callTool"]>>): string {
  const first = result.content?.[0];
  return first?.type === "text" ? first.text : "";
}

type Note = { id: string; title: string; body: string; createdAt: string };

async function createNote(client: Client, title: string, body: string): Promise<Note> {
  const result = await client.callTool({ name: "create_note", arguments: { title, body } });
  expect(result.isError).toBeFalsy();
  return (result.structuredContent as { note: Note }).note;
}

describe("the notes tools", () => {
  it("lists the four notes tools", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "create_note",
      "delete_note",
      "get_note",
      "list_notes",
    ]);
    await client.close();
  });

  it("declares a title and every annotation on every tool", async () => {
    const client = await connect();
    const { tools } = await client.listTools();

    for (const tool of tools) {
      // An unset hint is not "no": the host assumes worst case (destructive
      // and open-world), which would make a read tool ask for confirmation.
      expect(tool.title, tool.name).toBeTruthy();
      expect(tool.annotations?.readOnlyHint, tool.name).toBeTypeOf("boolean");
      expect(tool.annotations?.destructiveHint, tool.name).toBeTypeOf("boolean");
      expect(tool.annotations?.idempotentHint, tool.name).toBeTypeOf("boolean");
      expect(tool.annotations?.openWorldHint, tool.name).toBe(false);
    }

    const byName = Object.fromEntries(tools.map((tool) => [tool.name, tool.annotations]));
    expect(byName.list_notes?.readOnlyHint).toBe(true);
    expect(byName.get_note?.readOnlyHint).toBe(true);
    expect(byName.create_note?.readOnlyHint).toBe(false);
    expect(byName.delete_note?.readOnlyHint).toBe(false);
    expect(byName.delete_note?.destructiveHint).toBe(true);
    expect(byName.list_notes?.destructiveHint).toBe(false);
    expect(byName.get_note?.destructiveHint).toBe(false);
    await client.close();
  });

  it("returns a text summary and matching structured content for every tool", async () => {
    const client = await connect();

    const created = await client.callTool({
      name: "create_note",
      arguments: { title: "Both halves", body: "Check the text and the structure." },
    });
    const id = (created.structuredContent as { note: Note }).note.id;

    const calls = [
      { name: "create_note", arguments: { title: "Second", body: "Another note." } },
      { name: "list_notes", arguments: {} },
      { name: "get_note", arguments: { id } },
      { name: "delete_note", arguments: { id } },
    ];

    // The output schema is what a client validates structuredContent against,
    // so its absence would leave the structure unchecked.
    const { tools } = await client.listTools();

    for (const call of calls) {
      const result = await client.callTool(call);
      expect(result.isError, call.name).toBeFalsy();
      expect(textOf(result).length, call.name).toBeGreaterThan(0);
      expect(result.structuredContent, call.name).toBeDefined();
      expect(tools.find((tool) => tool.name === call.name)?.outputSchema, call.name).toBeDefined();
    }
    await client.close();
  });

  it("creates a note and returns it with a new ID", async () => {
    const client = await connect();
    const note = await createNote(client, "Call with Karachi Foods", "Wants a price list on Friday.");

    expect(note.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(note.title).toBe("Call with Karachi Foods");
    expect(note.body).toBe("Wants a price list on Friday.");
    expect(Date.parse(note.createdAt)).not.toBeNaN();
    await client.close();
  });

  it("gets a created note back in full", async () => {
    const client = await connect();
    const created = await createNote(client, "Stockroom", "Follow up on the demo.");

    const result = await client.callTool({ name: "get_note", arguments: { id: created.id } });
    expect(result.isError).toBeFalsy();
    expect((result.structuredContent as { note: Note }).note).toEqual(created);
    expect(textOf(result)).toContain("Follow up on the demo.");
    await client.close();
  });

  it("lists summaries without note bodies, newest first", async () => {
    const client = await connect();
    const first = await createNote(client, "First note", "Body of the first note.");
    const second = await createNote(client, "Second note", "Body of the second note.");

    const result = await client.callTool({
      name: "list_notes",
      arguments: { sort: "newest", limit: 10 },
    });
    const { notes, total } = result.structuredContent as {
      notes: { id: string; title: string; createdAt: string }[];
      total: number;
    };

    expect(result.isError).toBeFalsy();
    expect(total).toBeGreaterThanOrEqual(2);
    const titles = notes.map((note) => note.title);
    expect(titles.indexOf(second.title)).toBeLessThan(titles.indexOf(first.title));
    // A summary carries no body, so listing cannot flood the model's context.
    expect(notes[0]).not.toHaveProperty("body");
    expect(textOf(result)).toContain("Showing");
    await client.close();
  });

  it("sorts by title when asked", async () => {
    const client = await connect();
    await createNote(client, "Zebra", "Last alphabetically.");
    await createNote(client, "Apple", "First alphabetically.");

    const result = await client.callTool({
      name: "list_notes",
      arguments: { sort: "title", limit: 50 },
    });
    const titles = (result.structuredContent as { notes: { title: string }[] }).notes.map(
      (note) => note.title,
    );
    expect(titles.indexOf("Apple")).toBeLessThan(titles.indexOf("Zebra"));
    await client.close();
  });

  it("deletes a note and then cannot get it", async () => {
    const client = await connect();
    const note = await createNote(client, "Temporary", "Delete me.");

    const deleted = await client.callTool({ name: "delete_note", arguments: { id: note.id } });
    expect(deleted.isError).toBeFalsy();
    expect(textOf(deleted)).toContain("Deleted note");

    const after = await client.callTool({ name: "get_note", arguments: { id: note.id } });
    expect(after.isError).toBe(true);
    await client.close();
  });

  it("gives a recoverable error for a note ID that does not exist", async () => {
    const client = await connect();
    const missing = "00000000-0000-4000-8000-000000000000";

    for (const name of ["get_note", "delete_note"]) {
      const result = await client.callTool({ name, arguments: { id: missing } });
      const text = textOf(result);

      expect(result.isError).toBe(true);
      // The model needs the ID it sent, why it failed, and the next call.
      expect(text).toContain(missing);
      expect(text).toContain("list_notes");
    }

    const deleteResult = await client.callTool({ name: "delete_note", arguments: { id: missing } });
    expect(textOf(deleteResult)).toContain("nothing was deleted");
    await client.close();
  });

  it("says what to send instead when an input is invalid", async () => {
    const client = await connect();
    const calls = [
      { call: { name: "get_note", arguments: { id: "note-1" } }, expect: "36-character UUID" },
      { call: { name: "get_note", arguments: {} }, expect: "36-character UUID" },
      { call: { name: "delete_note", arguments: { id: "not-a-uuid" } }, expect: "36-character UUID" },
      {
        call: { name: "list_notes", arguments: { sort: "recent" } },
        expect: "one of newest, oldest or title",
      },
      { call: { name: "list_notes", arguments: { limit: 0 } }, expect: "at least 1 note" },
      { call: { name: "list_notes", arguments: { limit: 99 } }, expect: "at most 50 notes" },
      {
        call: { name: "create_note", arguments: { title: "x".repeat(201), body: "Body" } },
        expect: "200 characters or fewer",
      },
      {
        call: { name: "create_note", arguments: { title: "Title", body: "x".repeat(10_001) } },
        expect: "10,000 characters or fewer",
      },
    ];

    for (const { call, expect: hint } of calls) {
      const result = await client.callTool(call);
      expect(result.isError, call.name).toBe(true);
      // A tool error the model can act on, not a JSON-RPC protocol error and
      // not the runtime's raw wording.
      expect(textOf(result), call.name).toContain(hint);
    }
    await client.close();
  });

  it("keeps notes in KV between separate requests, not in one copy's memory", async () => {
    // Each connect() is a fresh request that the Worker may serve from a
    // different copy. The note must still be there, which is only true
    // because it lives in the NOTES namespace.
    const writer = await connect();
    const note = await createNote(writer, "Shared across copies", "Written on one connection.");
    await writer.close();

    const reader = await connect();
    const result = await reader.callTool({ name: "get_note", arguments: { id: note.id } });
    expect(result.isError).toBeFalsy();
    expect((result.structuredContent as { note: Note }).note).toEqual(note);
    await reader.close();
  });
});
