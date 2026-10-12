/// <reference types="vite/client" />

import { env as workerBindings } from "cloudflare:workers";

export function readRuntimeEnv(name: string): string | undefined {
  const value = (workerBindings as Record<string, unknown>)[name];
  return typeof value === "string" ? value : undefined;
}

export function readRuntimeBinding<T = unknown>(name: string): T | undefined {
  return (workerBindings as Record<string, unknown>)[name] as T | undefined;
}

export const IS_PRODUCTION = import.meta.env.PROD;
