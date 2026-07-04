export type AppRuntime = "api" | "demo";

export const resolveAppRuntime = (value?: string | null): AppRuntime =>
  value?.trim().toLowerCase() === "demo" ? "demo" : "api";

export const getAppRuntime = (): AppRuntime =>
  resolveAppRuntime(
    process.env.NEXT_PUBLIC_APP_RUNTIME ?? process.env.APP_RUNTIME,
  );

export const isDemoRuntime = (): boolean => getAppRuntime() === "demo";
