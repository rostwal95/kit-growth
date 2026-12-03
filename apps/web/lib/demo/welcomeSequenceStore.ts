import type { IntegrationHealthWorkflow } from "@/lib/welcomeSequenceHealth";

const storageKeys: Record<IntegrationHealthWorkflow, string> = {
  "welcome-sequence-health": "kit.demo.welcome-sequence-health.v1",
  "purchase-to-tag-health": "kit.demo.purchase-to-tag-health.v1",
};

const memory = new Map<IntegrationHealthWorkflow, string | null>();
const memoryOnly = new Set<IntegrationHealthWorkflow>();
const transactions = new Map<IntegrationHealthWorkflow, Promise<unknown>>();

export function readWelcomeSequenceDemo(workflow: IntegrationHealthWorkflow) {
  if (memoryOnly.has(workflow)) return memory.get(workflow) ?? null;
  try {
    return window.localStorage.getItem(storageKeys[workflow]);
  } catch {
    memoryOnly.add(workflow);
    return memory.get(workflow) ?? null;
  }
}

export function writeWelcomeSequenceDemo(
  workflow: IntegrationHealthWorkflow,
  value: string | null,
) {
  memory.set(workflow, value);
  if (memoryOnly.has(workflow)) return;
  try {
    const storageKey = storageKeys[workflow];
    if (value === null) window.localStorage.removeItem(storageKey);
    else window.localStorage.setItem(storageKey, value);
  } catch {
    memoryOnly.add(workflow);
  }
}

export function transactWelcomeSequenceDemo<T>(
  workflow: IntegrationHealthWorkflow,
  work: () => Promise<T>,
): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks) {
    return navigator.locks.request(storageKeys[workflow], work);
  }
  const next = (transactions.get(workflow) ?? Promise.resolve()).then(work);
  transactions.set(
    workflow,
    next.catch(() => undefined),
  );
  return next;
}

export async function resetWelcomeSequenceDemo() {
  const workflows = Object.keys(storageKeys) as IntegrationHealthWorkflow[];
  await Promise.all(
    workflows.map((workflow) =>
      transactWelcomeSequenceDemo(workflow, async () =>
        writeWelcomeSequenceDemo(workflow, null),
      ),
    ),
  );
}
