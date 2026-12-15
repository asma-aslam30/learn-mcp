import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const clock = z.object({
  time: z.string(),
  timezone: z.string(),
});

export function registerGetTime(server: McpServer): void {
  server.registerTool(
    "get_time",
    {
      title: "Get the current time",
      description:
        "Return the current date and time as an ISO 8601 timestamp, in UTC or in a named timezone. Use it for questions about what the time or date is now. It reads the clock and changes nothing.",
      inputSchema: z.object({
        timezone: z
          .string()
          .max(64)
          .regex(/^[A-Za-z_]+(\/[A-Za-z0-9_+\-]+)*$/, "Use an IANA timezone name, for example Asia/Karachi")
          .optional()
          .describe(
            "An IANA timezone name such as Asia/Karachi or America/New_York. Leave it out for UTC.",
          ),
      }),
      outputSchema: clock,
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ timezone }) => {
      const zone = timezone ?? "UTC";
      if (!isRealZone(zone)) {
        // A tool error, not a throw: the model can read this and retry.
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `"${zone}" is not a real IANA timezone. Try one such as Asia/Karachi, America/New_York or Europe/London, or leave timezone out for UTC.`,
            },
          ],
        };
      }
      const time = isoInZone(new Date(), zone);
      const output = { time, timezone: zone };
      return {
        content: [{ type: "text", text: time }],
        structuredContent: output,
      };
    },
  );
}

// Returns e.g. 2026-12-15T15:25:26+05:00 for Asia/Karachi. Intl gives no
// offset name on some platforms, so fall back to Z.
// The regex in the schema only proves the shape is timezone-like. Only the
// runtime's ICU data can say whether the zone exists, so ask it here rather
// than let Intl throw an opaque "Invalid time zone" later.
function isRealZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

function isoInZone(now: Date, zone: string): string {
  const dateTime = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(now);

  const offset = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" })
    .formatToParts(now)
    .find((part) => part.type === "timeZoneName")?.value;

  const [date, time] = dateTime.split(", ");
  const suffix = !offset || offset === "GMT" ? "Z" : offset.replace("GMT", "");
  return `${date}T${time}${suffix}`;
}
