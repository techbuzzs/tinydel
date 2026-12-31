import games from "../pilots/games/catalog.json";
import { regionalGames } from "../pilots/games/regional";
import { cities } from "../src/lib/cities";
import { shareChannels } from "../src/lib/shareChannels";

export type ShareEnv = {
  SHARE_EVENTS?: { writeDataPoint(event: { blobs: string[]; indexes: string[] }): void };
  SHARE_LIMIT?: { limit(input: { key: string }): Promise<{ success: boolean }> };
};

export async function shareEvents(request: Request, env: ShareEnv) {
  const end = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (request.method !== "POST") return end(405);
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) return end(403);
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) return end(415);
  if (!env.SHARE_EVENTS || !env.SHARE_LIMIT) return end(503);
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  if (!(await env.SHARE_LIMIT.limit({ key: ip })).success) return end(429);
  const reader = request.body?.getReader();
  if (!reader) return end(400);
  let text = "";
  let bytes = 0;
  const decoder = new TextDecoder();
  let payload: unknown;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 256) { await reader.cancel(); return end(413); }
      text += decoder.decode(value, { stream: true });
    }
    payload = JSON.parse(text + decoder.decode());
  } catch { return end(400); }
  if (!payload || typeof payload !== "object") return end(400);
  if (url.pathname === "/api/game-events") {
    const { game, event } = payload as Record<string, unknown>;
    const validGame = typeof game === "string" && (
      (game !== "home" && game !== "late" && Object.hasOwn(games, game)) ||
      regionalGames.some(entry => entry.id === game) || /^late-d0[12]$/.test(game) ||
      (game.startsWith("city-") && Object.hasOwn(cities, game.slice(5)))
    );
    if (!validGame || (event !== "played" && event !== "completed" && event !== "shared")) return end(400);
    try {
      env.SHARE_EVENTS.writeDataPoint({ indexes: ["game:" + game], blobs: [url.hostname, "game", String(game), event] });
      return end(204);
    } catch { return end(503); }
  }
  const { city, channel, event } = payload as Record<string, unknown>;
  if (typeof city !== "string" || !Object.hasOwn(cities, city) ||
    typeof channel !== "string" || !shareChannels.some((name) => name === channel) ||
    (event !== "action" && event !== "open") || (channel === "postcard" && event === "open")) return end(400);
  try {
    env.SHARE_EVENTS.writeDataPoint({ indexes: [city], blobs: [url.hostname, city, channel, event] });
    return end(204);
  } catch { return end(503); }
}
