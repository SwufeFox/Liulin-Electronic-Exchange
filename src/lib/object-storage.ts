import { readRuntimeBinding } from "@/lib/runtime-env";

export const FILE_STORAGE_WRITES_ENABLED = false;

function assertFileStorageWritesEnabled(): void {
  if (!FILE_STORAGE_WRITES_ENABLED) {
    throw new Error("文件保存暂时不可用");
  }
}

export interface ObjectBucket {
  put(key: string, value: ArrayBuffer | ArrayBufferView | Blob | ReadableStream): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream; size?: number } | null>;
  delete(key: string): Promise<void>;
}

function bucket(): ObjectBucket | undefined {
  return readRuntimeBinding<ObjectBucket>("UPLOADS");
}

export async function saveStoredFile(key: string, bytes: Uint8Array): Promise<void> {
  assertFileStorageWritesEnabled();
  const r2 = bucket();
  if (r2) {
    await r2.put(key, bytes);
    return;
  }

  const [{ mkdir, writeFile }, path] = await Promise.all([
    import("node:fs/promises"),
    import("node:path"),
  ]);
  const destination = resolveLocalPath(key, path);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
}

export async function readStoredFile(key: string): Promise<ReadableStream | Uint8Array> {
  const r2 = bucket();
  if (r2) {
    const object = await r2.get(key);
    if (!object) throw new Error("存储对象不存在");
    return object.body;
  }
  const [{ readFile }, path] = await Promise.all([
    import("node:fs/promises"),
    import("node:path"),
  ]);
  return readFile(resolveLocalPath(key, path));
}

export async function deleteStoredFile(key: string): Promise<void> {
  const r2 = bucket();
  if (r2) return r2.delete(key);
  const [{ rm }, path] = await Promise.all([
    import("node:fs/promises"),
    import("node:path"),
  ]);
  await rm(resolveLocalPath(key, path), { force: true });
}

function resolveLocalPath(key: string, path: typeof import("node:path")): string {
  const root = path.resolve(process.cwd(), process.env.STORAGE_DIR ?? "storage");
  const resolved = path.resolve(root, key);
  if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
    throw new Error("非法存储路径");
  }
  return resolved;
}
