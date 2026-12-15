import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-02",
		compatibilityDate: "2026-12-15",
		entrypoint,
		env: {
			// The notes live here, not in the Worker's memory: every copy of the
			// Worker reads and writes this one namespace.
			NOTES: bindings.kv({ id: "809f8d2f143140c0b8cf71d3f363d543" }),
		},
	},
});
