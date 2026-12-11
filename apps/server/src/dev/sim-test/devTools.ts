// A.22 / A.16: dev tools are on only when NODE_ENV !== "production" AND DEV_TOOLS=1.
export type DevEnv = { NODE_ENV?: string; DEV_TOOLS?: string };

export function devToolsEnabled(env: DevEnv): boolean {
  return env.NODE_ENV !== "production" && env.DEV_TOOLS === "1";
}
