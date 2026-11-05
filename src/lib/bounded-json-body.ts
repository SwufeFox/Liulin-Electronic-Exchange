/** 声明长度只用于提前拒绝；读取时按实际字节数限制请求体大小。 */
export async function readBoundedJsonBody(
  request: Request,
  maxBytes: number,
): Promise<{ body: string; status?: never } | { body?: never; status: number }> {
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    return { status: 415 };
  }
  const length = request.headers.get("content-length");
  if (length !== null) {
    if (!/^\d+$/.test(length)) return { status: 400 };
    const declaredBytes = Number(length);
    if (!Number.isSafeInteger(declaredBytes) || declaredBytes > maxBytes) return { status: 413 };
  }
  if (!request.body) return { status: 400 };

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { status: 413 };
      }
      body += decoder.decode(value, { stream: true });
    }
    return { body: body + decoder.decode() };
  } catch {
    return { status: 400 };
  } finally {
    reader.releaseLock();
  }
}
