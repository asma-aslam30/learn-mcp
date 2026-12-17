import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/server";

// The argument is called "tag" to match the step's brief, but notes have no
// tags in the data model. It is a word or phrase the model looks for in
// titles and bodies, so the prompt says what to search rather than filter.
export function registerSummarizeNotes(server: McpServer): void {
  server.registerPrompt(
    "summarize_notes",
    {
      title: "Summarize my notes",
      description:
        "A ready-made request to summarize the saved notes, optionally focusing on one tag, topic or word such as a company or product name.",
      argsSchema: z.object({
        tag: z
          .string()
          .max(100, "Keep the tag to 100 characters or fewer.")
          .optional()
          .describe(
            "Optional word or phrase to focus the summary on, such as 'Karachi' or 'pricing'. Leave it out to summarize every note.",
          ),
      }),
    },
    ({ tag }) => {
      const focus = tag?.trim();
      const scope = focus
        ? `The user is interested in notes about "${focus}".`
        : "The user has not named a topic, so cover all of their notes.";

      return {
        messages: [
          {
            role: "user" as const,
            content: {
              type: "text" as const,
              text: [
                "Summarize my saved notes.",
                "",
                scope,
                "Work only from the notes the server holds; do not invent notes, titles or amounts.",
                "",
                "1. Call the `list_notes` tool to see which notes exist. It returns titles, dates and IDs, not the text.",
                "2. Read the notes that matter in full: either call the `get_note` tool with a note's ID, or read the `note://{id}` resource for it when you already have the URI.",
                "3. If the tag is given, keep only notes whose title or body mentions it. If no note matches, say so plainly and list the titles that do exist instead of guessing.",
                "4. Write the summary as short bullets grouped by theme. Name each note you used by its title, and say when a note was created.",
                "5. Finish with one line naming any notes you did not read, so the user knows what the summary leaves out.",
              ].join("\n"),
            },
          },
        ],
      };
    },
  );
}
