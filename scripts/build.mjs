/**
 * 生产构建启动器。
 *
 * 受限沙箱无法 fork 子进程时，Next page-data collection 会报 spawn EPERM。
 * 这里在构建阶段打开 Next 的 worker threads，运行时不改变默认行为。
 */
process.env.LEE_BUILD_WORKER_THREADS = "1";
process.argv = [process.argv[0], "next", "build"];

await import("next/dist/bin/next");