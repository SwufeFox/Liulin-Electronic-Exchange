export function readRuntimeEnv(name: string): string | undefined {
  return process.env[name];
}

export const IS_PRODUCTION = process.env.NODE_ENV === "production";
