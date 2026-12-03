import { api } from "@/lib/api";
import { createDemoWelcomeSequenceRepository } from "@/lib/demo/welcomeSequence";
import { isDemoRuntime } from "@/lib/runtime";
import type {
  IntegrationHealthWorkflow,
  WelcomeSequenceRepository,
} from "@/lib/welcomeSequenceHealth";

export function createIntegrationHealthRepository(
  workflow: IntegrationHealthWorkflow,
): WelcomeSequenceRepository {
  if (isDemoRuntime())
    return createDemoWelcomeSequenceRepository(Date.now, workflow);
  return {
    get: (cursor, includeOperations) =>
      api.getIntegrationHealth(workflow, cursor, includeOperations),
    run: (command, cursor) =>
      api.runIntegrationHealthCommand(workflow, command, cursor),
  };
}
