import { openDB, type IDBPDatabase } from "idb";
import {
  createDemoSeed,
  DEMO_SCHEMA_VERSION,
  normalizeSeededTemplatePreviews,
  type DemoState,
} from "@/lib/demo/seed";
import { resetWelcomeSequenceDemo } from "@/lib/demo/welcomeSequenceStore";

const DATABASE_NAME = "kit-builders-demo";
const STORE_NAME = "session";
const STATE_KEY = "current";
const DATABASE_OPEN_TIMEOUT_MS = 1_500;

type DemoDatabase = IDBPDatabase<unknown>;

let databasePromise: Promise<DemoDatabase> | null = null;
let databaseOutcome: Promise<DemoDatabase | null> | null = null;
let activeDatabase: DemoDatabase | null = null;
let memoryState: DemoState | null = null;
let memoryOnly = false;

const activateMemoryStore = () => {
  memoryOnly = true;
  activeDatabase?.close();
  activeDatabase = null;
};

const getDatabase = async (): Promise<DemoDatabase | null> => {
  if (memoryOnly) return null;

  if (!databaseOutcome) {
    let resolveBlocked: (database: null) => void = () => undefined;
    let timeoutId: ReturnType<typeof setTimeout>;
    const blocked = new Promise<null>((resolve) => {
      resolveBlocked = resolve;
    });

    // The record schema is versioned independently. Opening the existing
    // database at its current version prevents an old tab from blocking a
    // record-only schema migration.
    databasePromise = Promise.resolve().then(() =>
      openDB(DATABASE_NAME, undefined, {
        upgrade(database) {
          if (!database.objectStoreNames.contains(STORE_NAME)) {
            database.createObjectStore(STORE_NAME);
          }
        },
        blocked() {
          activateMemoryStore();
          resolveBlocked(null);
        },
      }),
    );
    void databasePromise
      .then((database) => {
        if (memoryOnly) database.close();
      })
      .catch(() => undefined);

    const timedOut = new Promise<null>((resolve) => {
      timeoutId = setTimeout(() => resolve(null), DATABASE_OPEN_TIMEOUT_MS);
    });

    databaseOutcome = Promise.race([databasePromise, blocked, timedOut])
      .then((database) => {
        clearTimeout(timeoutId);
        if (!database) {
          activateMemoryStore();
          return null;
        }
        activeDatabase = database;
        return database;
      })
      .catch(() => {
        clearTimeout(timeoutId);
        activateMemoryStore();
        return null;
      });
  }

  return databaseOutcome;
};

const isCurrentState = (value: unknown): value is DemoState => {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<DemoState>;
  return (
    candidate.schemaVersion === DEMO_SCHEMA_VERSION &&
    Boolean(candidate.dashboard) &&
    Array.isArray(candidate.subscribers) &&
    Array.isArray(candidate.broadcasts) &&
    Array.isArray(candidate.sequences) &&
    Array.isArray(candidate.integrations) &&
    Array.isArray(candidate.webhookEndpoints) &&
    Array.isArray(candidate.tags) &&
    Array.isArray(candidate.segments) &&
    Array.isArray(candidate.notifications) &&
    Boolean(candidate.subscriberAnalytics) &&
    Boolean(candidate.activationExperiment) &&
    Boolean(candidate.activationReadout)
  );
};

export const updateDemoState = async (
  updater: (state: DemoState) => DemoState,
): Promise<DemoState> => {
  const database = await getDatabase();
  let updated: DemoState | undefined;
  if (database) {
    let updaterFailed = false;
    try {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      void transaction.done.catch(() => undefined);
      const stored = await transaction.store.get(STATE_KEY);
      const current = isCurrentState(stored) ? normalizeSeededTemplatePreviews(stored) : createDemoSeed();
      try {
        updated = updater(current);
      } catch (error) {
        updaterFailed = true;
        await transaction.done.catch(() => undefined);
        throw error;
      }
      await Promise.all([transaction.store.put(updated, STATE_KEY), transaction.done]);
      dispatchDemoEvent("kit-demo-state-change");
      return updated;
    } catch (error) {
      if (updaterFailed) throw error;
      activateMemoryStore();
    }
  }
  memoryState = updated ?? updater(isCurrentState(memoryState) ? normalizeSeededTemplatePreviews(memoryState) : createDemoSeed());
  dispatchDemoEvent("kit-demo-state-change");
  return memoryState;
};

export const getDemoState = async (): Promise<DemoState> => {
  const database = await getDatabase();

  if (database) {
    try {
      const stored = await database.get(STORE_NAME, STATE_KEY);
      if (isCurrentState(stored)) return normalizeSeededTemplatePreviews(stored);
      return (memoryState ??= createDemoSeed());
    } catch {
      activateMemoryStore();
    }
  }

  if (isCurrentState(memoryState)) return normalizeSeededTemplatePreviews(memoryState);

  const seed = createDemoSeed();
  memoryState = seed;
  return seed;
};

export const resetDemoState = async (): Promise<DemoState> => {
  const seed = createDemoSeed();
  await persistDemoState(seed);
  await resetWelcomeSequenceDemo();
  dispatchDemoEvent("kit-demo-reset");
  return seed;
};

export const recordDemoExperimentExposure = async (assignmentId: string) => {
  let recorded = false;
  const state = await updateDemoState((current) => {
    const assignment = current.activationExperiment.assignment;
    if (!assignment || assignment.id !== assignmentId) {
      throw new Error("Demo experiment assignment not found");
    }
    if (assignment.exposed_at) return current;
    recorded = true;
    return {
      ...current,
      activationExperiment: {
        ...current.activationExperiment,
        assignment: { ...assignment, exposed_at: "2026-07-03T12:00:00.000Z" },
      },
    };
  });

  return {
    assignment_id: assignmentId,
    recorded,
    active: true,
    reason: null,
    exposed_at: state.activationExperiment.assignment?.exposed_at ?? null,
  };
};

export const closeDemoStore = async () => {
  const pendingDatabase = databasePromise;
  activeDatabase?.close();
  activeDatabase = null;
  databasePromise = null;
  databaseOutcome = null;
  memoryState = null;
  memoryOnly = false;

  if (pendingDatabase) {
    void pendingDatabase
      .then((database) => database.close())
      .catch(() => undefined);
  }
};

const persistDemoState = async (state: DemoState) => {
  const database = await getDatabase();
  if (database) {
    try {
      await database.put(STORE_NAME, state, STATE_KEY);
      return;
    } catch {
      activateMemoryStore();
    }
  }
  memoryState = state;
};

const dispatchDemoEvent = (eventName: string) => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(eventName));
  }
};
