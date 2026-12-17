import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-03",
		compatibilityDate: "2026-12-16",
		entrypoint,
		env: {
			// The notes live here, not in the Worker's memory: every copy of the
			// Worker reads and writes this one namespace.
			NOTES: bindings.kv({ id: "25600afcd2b747a39e20996bf26f03dd" }),
		},
	},
});
