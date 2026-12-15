# Step 00: Readiness Check Notes

## Tool versions

| Tool | Version |
| --- | --- |
| `node` | v26.15.0 |
| `npm` | 11.17.0 |
| `git` | 2.54.0.windows.1 |
| `npx cf` | 1.1.0 |

Node.js v26.15.0 is later than the v24.22.1 minimum the check asks for, so the MCP Inspector has nothing to complain about. `cf` 1.1.0 is the current Cloudflare CLI release, installed on demand by `npx cf`.

## The seven checks

| Check | Passed? | What I read |
| --- | --- | --- |
| 1. Git and GitHub | Yes | Forked & cloned via GitHub Desktop; verified diff, commit, tag, and push workflow |
| 2. The terminal | Yes | Verified PowerShell navigation, tool versions, and session-scoped `$env:` variables |
| 3. Reading TypeScript | Yes | Verified Zod schema `.int()` validation, `async/await` with `fetch`, and `!res.ok` error handling |
| 4. HTTP, JSON and APIs | Yes | Tested `curl.exe -i` on GitHub API (200 OK, `application/json`, `default_branch: main`, 404 on missing) |
| 5. SQL basics | Yes | Traced `JOIN`, `WHERE o.total > 100`, and `GROUP BY` output (`Karachi Foods \| 500`) |
| 6. Keeping secrets safe | Yes | Checked `.gitignore` for `.dev.vars`, `cf workers secrets update`, and immediate key rotation on leak |
| 7. Working with Claude in a Claude project | Yes | Configured Claude Code with `@AGENTS.md` + local rules, verified bootcamp skills, and tested `build-mcp-server` |

## Reflection

**What I learned:** Setting up Claude Code with project-level guardrails (`AGENTS.md` and my own custom rules) and proving the baseline MCP toolchain works before writing a single line of code.

**What was hard and how I got past it:** Spotting that my installed Node.js was slightly below the v24.22.1 minimum the MCP Inspector needs, and upgrading it — it now reports v26.15.0.

**What I will learn next on my own:** Deepening my understanding of Cloudflare Workers with the `cf` CLI, then building my first remote HTTP MCP server in Step 01.