export function readRuntimeEnv(name: string): string | undefined {
  return process.env[name];
}

export function readRuntimeBinding<T = unknown>(_name: string): T | undefined {
  return undefined;
}

export const IS_PRODUCTION = process.env.NODE_ENV === "production";
