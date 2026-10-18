import { readRuntimeBinding } from "@/lib/runtime-env";

const FILE_STORAGE_WRITES_ENABLED = false;

type ObjectBucket = {
  put(key: string, value: Uint8Array): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream<Uint8Array> } | null>;
  delete(key: string): Promise<void>;
};

function requireBucket(): ObjectBucket {
  const bucket = readRuntimeBinding<ObjectBucket>("UPLOADS");
  if (!bucket) throw new Error("Cloudflare Worker 缺少 UPLOADS R2 binding");
  return bucket;
}

export async function saveStoredFile(key: string, bytes: Uint8Array): Promise<void> {
  if (!FILE_STORAGE_WRITES_ENABLED) throw new Error("文件上传、替换暂时不可用");
  await requireBucket().put(key, bytes);
}

export async function readStoredFile(key: string): Promise<ReadableStream<Uint8Array>> {
  const object = await requireBucket().get(key);
  if (!object) throw new Error("存储对象不存在");
  return object.body;
}

export async function deleteStoredFile(key: string): Promise<void> {
  await requireBucket().delete(key);
}
