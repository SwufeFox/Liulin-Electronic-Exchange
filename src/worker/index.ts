import vinext from "vinext/server/fetch-handler";
import { createGuardedFetch, type WorkerGuardEnv } from "./request-guard";

// 保留 Vinext 的命名导出及未来新增的 Worker 入口。
export * from "vinext/server/fetch-handler";

declare const __WORKER_GUARD_LOCAL_DEV__: boolean;

type VinextEnv = NonNullable<Parameters<typeof vinext.fetch>[1]>;
type VinextContext = Parameters<typeof vinext.fetch>[2];

const worker = {
  ...vinext,
  fetch: createGuardedFetch<WorkerGuardEnv & VinextEnv, VinextContext>(
    (request, env, context) => vinext.fetch(request, env, context),
    { localDev: __WORKER_GUARD_LOCAL_DEV__ },
  ),
};

export default worker;
