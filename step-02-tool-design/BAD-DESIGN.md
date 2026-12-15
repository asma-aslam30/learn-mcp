# Why the good tool gets called correctly

`src/tools/notes-query-bad.ts` is a deliberately badly designed stand-in for `list_notes`. It is never registered in `src/server.ts`, so it is not deployed; `test/bad-design.test.ts` builds a scratch server around it so the flaws below stay true if the file changes.

The model never reads your code. It reads three things per tool: the **name**, the **description** and the **input schema**. Annotations are a fourth signal, read by the host rather than the model. The bad tool gets all four wrong.

## Side by side

| | `list_notes` (good) | `query` (bad) |
|---|---|---|
| Name | matches the user's words | matches nothing |
| Title | `List notes` | absent |
| Description | says what it does, what it returns, what it doesn't, and when to call it | absent |
| Input | `sort` enum + `limit` 1–50 | `filter`, free text |
| Annotations | all four declared | absent |
| Returns | summaries, paged, with a total | every full body, unpaged |

## 1. The name is a search key

Some clients, claude.ai among them, load a connector's tools on demand: they search the tool list for words from the user's request and show the model only the matches. A user says *"show me my notes"*, *"what notes do I have"*, *"did I write anything about Karachi Foods"*. Nothing in that request matches `query`, so the tool may never be offered to the model at all — it cannot be picked if it is not on the list. `list_notes` contains the word the user actually used, twice.

## 2. The description is the contract

`list_notes` tells the model what it returns (*titles, dates and IDs — never full text*), when to use it (*to find an ID before `get_note`*), and what it changes (*nothing*). `query` has no description and no title, so the model's entire basis for choosing it is one noun wide enough to mean anything.

## 3. A loose schema moves the failure to run time

What each tool advertises to the client:

```json
{ "sort":  { "type": "string", "enum": ["newest", "oldest", "title"], "default": "newest" },
  "limit": { "type": "integer", "minimum": 1, "maximum": 50, "default": 20 } }
```

```json
{ "filter": { "type": "string", "description": "Filter" } }
```

With the good schema, a model that tries `sort: "recent"` is refused before the handler runs and gets back *"Use one of newest, oldest or title"*. With the bad one, any string is accepted. The server can only ignore it or guess, and the model gets no signal that it guessed wrong. A free-text parameter also invites the model to invent a syntax — `"newest first"`, `"karachi"`, `"limit=5"` — none of which the tool promised to understand.

## 4. No annotations means the host assumes the worst

An omitted hint is not neutral. The spec's defaults are `destructiveHint: true`, `openWorldHint: true` and `readOnlyHint: false`, so a host that never hears otherwise treats `query` as a tool that may delete data and reach outside the server. Read tools declared this way lose the auto-approval that makes them pleasant to use — a person is asked to confirm a read.

## What a wrong call costs

| | good | bad |
|---|---|---|
| Wrong `sort` value | refused, with the valid options | silently ignored |
| Which note is which | every row carries an ID, so the next call can name one | no IDs at all, so the model cannot reach `get_note` or `delete_note` |
| Large result | 20 summaries by default, with "Showing 20 of 47 notes" | every note's full body, once |
| Host confirmation | none, it is read-only | a prompt for a read |

The pattern is the same in every row: the good tool either prevents the wrong call or answers it with something the model can act on. The bad tool accepts everything and answers nothing usefully, so the model retries blindly or gives up and tells the user it could not help.

## Try it

Ask the model for a "query" in a scratch chat and see what it uses instead. Then register `registerBadQuery` in `src/server.ts` temporarily, deploy, and repeat step 7's prompts: the notes that used to reach `list_notes` will start failing or landing on the wrong tool. Remove the registration afterwards — this file is for comparison, not for shipping.

## What to take into step 3 and beyond

- Name tools with the words users say, not with database words.
- Write the description for the model: what it does, what it returns, what it does not do, when to call it.
- Put every constraint you can into the schema: enums for choices, whole-number bounds for counts, lengths for text.
- Declare all four annotations on every tool, even the ones you think are obvious.
- Return small, paged results with a total, so the model knows what it has not seen.
