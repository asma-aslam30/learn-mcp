# Step 03: Resources and Prompts — Notes

The step 2 notes server, now also publishing each note as a `note://{id}` resource and offering one prompt, `summarize_notes`. Deployed as `learn-mcp-step-03` with its own Workers KV namespace (`learn-mcp-step-03-notes`), so step 2's notes and server stay untouched.

## Why MCP prompts are rarely used today

A prompt is still in the 2026-07-28 spec and is not deprecated, but three things keep it from being the usual choice:

- **The host has to choose to show it.** A prompt only reaches the user if the client surfaces it, typically as a slash command or a menu. Many clients now show connectors mainly as tools, and some show prompts inconsistently or not at all, so a prompt is a feature that may be invisible depending on where you connect.
- **The user has to remember it exists.** A tool is offered to the model automatically as part of the conversation. A prompt waits for a person to pick it, and a feature nobody discovers is a feature nobody uses.
- **It only builds a message.** A prompt handler returns messages for the client to put in the chat; it does no work on the server. So a prompt cannot decide anything on its own, and the model still has to do the steps the template spells out.

MCP's maintainers say prompts have largely fallen out of use for these reasons: the mechanism is sound, but the discovery problem is real.

## How a skill served over MCP (step 10) differs

A **skill** is a set of instructions the server publishes as a resource (under `skill://`), which a client reads with `resources/read` when the model needs it. That sounds similar to a prompt, but the moving parts are different:

- **Who picks it.** A prompt is chosen by the **person**. A skill is loaded by the **model** when the task calls for it, the same way it decides to call a tool. The user does not have to know the skill exists.
- **When it loads.** A prompt is pulled in at the moment the user runs it, and its messages land in the chat once. A skill sits on the server and is read on demand, repeatedly, whenever the model judges it relevant, and its instructions shape how the model works from that point on.
- **Why it works better across clients.** A skill rides on resources, which every client already has to support to show widgets and attachments, and which are addressed by URI rather than surfaced in a per-client menu. So the same skill reaches claude.ai, Claude Desktop and ChatGPT wherever tools and resources work, while a prompt depends on each client choosing to render a prompt menu. The model loading a skill also keeps the decision where it belongs: the model, not a UI element the host may not show.

The practical rule this step leaves me with: use a prompt only when the user genuinely should choose the moment (a rare, deliberate action), and put reusable procedure into a skill (step 10) so the model can find it whenever it is needed.

## Tool, resource or prompt: the feature-by-feature decision

| Feature | Primitive | Why |
| --- | --- | --- |
| `list_notes` | Tool | The model decides when to call it, choosing `sort` and `limit`. It returns only summaries (title, date, ID), never the note body, and changes nothing. |
| `get_note` | Tool | The model picks a note ID (typically from `list_notes` results) and asks the server for that note's full text. It reads one resource and changes nothing. |
| `create_note` | Tool | Has a write side effect: it persists a new note to KV. Resources and prompts must not change state, so this belongs as a tool. |
| `delete_note` | Tool | Has a destructive side effect (permanent deletion). The `destructiveHint: true` annotation lets the host surface a confirmation risk. |
| Each note at `note://{id}` | Resource | Fixed data at a URI that the **app or user** chooses to attach to the conversation. Reading it never changes server state. |
| `summarize_notes` | Prompt | A deliberate request the **user** starts, usually from a menu or slash command, with an optional tag/focus argument. It returns messages for the client to put in chat; it does no server work itself. |

Should anything move?

- **Nothing needs to move today.** The four tools are genuine actions that write or read data, and the note resources are genuine reference data. Both sit in the right place.
- **The `summarize_notes` prompt is the weakest fit.** It is a reusable procedure, which is exactly what step 10's skills do better: the model would load a "how to summarize the notes" skill on its own rather than waiting for the user to find a slash command. I am keeping it here because this step exists to teach the prompt primitive, and because the step's own README says step 10 shows the modern replacement. If this were a production server that only had to summarize well, I would move the procedure into a skill and drop the prompt.
- **Searching the notes is a tool, not a resource.** If a later step adds "find notes mentioning a word", it belongs as a tool with a search argument the model passes, not as a `note://search/...` template: the model decides when to search and with what word.

## The `tag` argument

The brief calls it a *tag*, but notes are stored with `id`, `title`, `body` and `createdAt` only: there is no tag field, so nothing could be filtered by one. The argument is therefore a **word or phrase the model looks for in titles and bodies**, and the prompt says so. If Stockroom later wants real tags, they would become a field on the note and a filter on `list_notes`, and this argument could then be a genuine tag.

## Practice questions

Practice: (to fill in)

## Reflection

(to fill in)
