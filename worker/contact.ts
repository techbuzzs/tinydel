export type ContactEnv = {
  CONTACT_MAIL?: {
    send(message: {
      to: string;
      from: string;
      replyTo: string;
      subject: string;
      text: string;
    }): Promise<unknown>;
  };
  CONTACT_FROM?: string;
  CONTACT_TO?: string;
  CONTACT_LIMIT?: { limit(input: { key: string }): Promise<{ success: boolean }> };
};

const maxBody = 16_384;
const reply = (status: number, result: Record<string, boolean>) =>
  Response.json(result, { status, headers: { "Cache-Control": "no-store" } });

async function readFields(request: Request): Promise<Record<string, unknown>> {
  const reader = request.body?.getReader();
  if (!reader) return {};
  const decoder = new TextDecoder();
  let body = "";
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBody) {
        await reader.cancel();
        return {};
      }
      body += decoder.decode(value, { stream: true });
    }
    const fields: unknown = JSON.parse(body + decoder.decode());
    return fields && typeof fields === "object"
      ? Object.fromEntries(Object.entries(fields))
      : {};
  } catch {
    return {};
  } finally {
    reader.releaseLock();
  }
}

export async function contact(request: Request, env: ContactEnv) {
  const { CONTACT_MAIL, CONTACT_FROM, CONTACT_TO, CONTACT_LIMIT } = env;
  const available = Boolean(CONTACT_MAIL && CONTACT_FROM && CONTACT_TO && CONTACT_LIMIT);
  if (request.method === "GET") return reply(200, { available });
  const url = new URL(request.url);
  if (request.method !== "POST") return reply(405, { sent: false });
  if (request.headers.get("Origin") !== url.origin) return reply(403, { sent: false });
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json")
    return reply(415, { sent: false });
  if (!CONTACT_MAIL || !CONTACT_FROM || !CONTACT_TO || !CONTACT_LIMIT)
    return reply(503, { sent: false });
  const fields = await readFields(request);
  const { from, subject, message } = fields;
  if (
    typeof from !== "string" || from.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(from.trim()) ||
    typeof subject !== "string" || !subject.trim() || subject.length > 120 || /[\r\n]/.test(subject) ||
    typeof message !== "string" || !message.trim() || message.length > 3000
  ) return reply(400, { sent: false });
  try {
    const limit = await CONTACT_LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") ?? "local" });
    if (!limit.success) return reply(429, { sent: false });
    await CONTACT_MAIL.send({
      to: CONTACT_TO,
      from: CONTACT_FROM,
      replyTo: from.trim(),
      subject: subject.trim(),
      text: message.trim(),
    });
    return reply(200, { sent: true });
  } catch {
    return reply(502, { sent: false });
  }
}
