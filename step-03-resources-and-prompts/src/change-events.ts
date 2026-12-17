import type { ServerNotifier } from "@modelcontextprotocol/server";

// The handler owns the subscriptions/listen bus, so tools reach it through
// this one module-level seam. `src/index.ts` sets it once at startup.
let notifier: ServerNotifier | undefined;

export function setNotifier(next: ServerNotifier | undefined): void {
  notifier = next;
}

export function noteResourcesChanged(): void {
  notifier?.resourcesChanged();
}