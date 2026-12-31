import catalog from "../pilots/games/catalog.json";
import { regionalGames } from "../pilots/games/regional";
import { cities } from "../src/lib/cities";
import type { ShareEnv } from "./shareEvents";

const path = "/api/game-dashboard";
const events = ["played", "completed", "shared"] as const;
const windows = ["1", "7", "30", "90"];
const games = Object.entries(catalog).flatMap(([id, label]) => {
  if (id === "home") return [];
  if (id === "late") return ["01", "02"].map(set => ({ id: "late-d" + set, label: label + " · Set " + Number(set), city: cities.delhi.name }));
  const city = id === "trail" ? cities.mumbai.name : ["impostor", "duel", "kite"].includes(id) ? "Multiple cities / general" : cities.delhi.name;
  return [{ id, label, city }];
}).concat(Object.entries(cities).map(([id, city]) => ({
  id: "city-" + id, label: city.name + " landmark quiz", city: city.name,
})), regionalGames.map(game => ({ id: game.id, label: game.title, city: game.city })));
const gameIds = new Set(games.map(game => game.id));
const labels = [...new Set(games.map(game => game.city))].sort();
type Counts = Record<typeof events[number], number>;

function page(content: string, status = 200) {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>TinyDel game dashboard</title>
<style>
body{font:1rem/1.5 system-ui,sans-serif;background:#faf7ee;color:#21372e;max-width:55rem;margin:2rem auto;padding:0 1rem}
h1{line-height:1.1} a{color:#215849} form,section{background:white;border:1px solid #b6c5bd;border-radius:.6rem;padding:1rem;margin:1rem 0}
label{display:block;margin:.75rem 0} input,select,button{font:inherit;padding:.45rem;max-width:100%;box-sizing:border-box}
input{display:block;width:25rem}button{background:#215849;color:white;border:0;border-radius:.3rem;cursor:pointer}
.table{overflow:auto}table{border-collapse:collapse;width:100%;text-align:left}
th,td{border-bottom:1px solid #dae2dd;padding:.45rem;text-align:right;font-variant-numeric:tabular-nums}th:first-child{text-align:left}
</style><main><h1>TinyDel game dashboard</h1>${content}</main></html>`, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

function form(message = "", status = 200) {
  return page(`${message ? `<p role="alert">${message}</p>` : ""}
<p>Read private game counts using your Cloudflare account ID and an account-scoped Analytics Read token.</p>
<form method="post" action="${path}" autocomplete="off">
<label>Cloudflare account ID<input name="account" required pattern="[a-fA-F0-9]{32}" maxlength="32" spellcheck="false"></label>
<label>Analytics Read token<input name="token" type="password" required maxlength="256"></label>
<label>Reporting period <select name="days">${windows.map(days => `<option value="${days}"${days === "7" ? " selected" : ""}>Last ${days} days</option>`).join("")}</select></label>
<button>View counts</button></form>`, status);
}

type Totals = Map<string, Counts>;
const columns = "<th scope=\"col\">Played</th><th scope=\"col\">Completed</th><th scope=\"col\">Shared</th>";
const cells = (counts?: Counts) => events.map(event => `<td>${(counts?.[event] ?? 0).toLocaleString("en-IN")}</td>`).join("");
function results(days: string, totals: Totals) {
  const byCity = new Map(labels.map(city => [city, { played: 0, completed: 0, shared: 0 }]));
  for (const { id, city } of games) {
    const total = byCity.get(city)!;
    for (const event of events) total[event] += totals.get(id)?.[event] ?? 0;
  }
  const cityRows = [...byCity].map(([city, total], i) =>
    `<tr><th scope="row"><a href="#city-${i}">${city}</a></th>${cells(total)}</tr>`).join("");
  const detail = labels.map((city, i) => {
    const rows = games.filter(game => game.city === city).map(game =>
      `<tr><th scope="row">${game.label}</th>${cells(totals.get(game.id))}</tr>`).join("");
    return `<section id="city-${i}"><h2>${city}</h2><div class="table"><table><thead><tr><th scope="col">Game</th>${columns}</tr></thead><tbody>${rows}</tbody></table></div></section>`;
  }).join("");
  return page(`<p>Last ${days} days across both TinyDel domains. <a href="${path}">Run another report</a></p>
<p>City means the geography featured in the game. Counts represent play sessions, completions and share actions. WhatsApp delivery is unavailable.</p>
<section><h2>City totals</h2><div class="table"><table><thead><tr><th scope="col">Game city</th>${columns}</tr></thead><tbody>${cityRows}</tbody></table></div></section>${detail}`);
}

async function fields(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return new URLSearchParams(text + decoder.decode());
    bytes += value.byteLength;
    if (bytes > 2048) { await reader.cancel(); return; }
    text += decoder.decode(value, { stream: true });
  }
}

export async function gameDashboard(request: Request, env: ShareEnv) {
  if (request.method === "GET") return form();
  if (request.method !== "POST") return page("<p>Method unavailable.</p>", 405);
  if (request.headers.get("Origin") !== new URL(request.url).origin) return page("<p>Open the dashboard directly and try again.</p>", 403);
  if (!request.headers.get("Content-Type")?.startsWith("application/x-www-form-urlencoded")) return form("Submit the dashboard form.", 415);
  try {
    const input = await fields(request);
    const account = input?.get("account")?.trim() ?? "";
    const token = input?.get("token")?.trim() ?? "";
    const days = input?.get("days") ?? "";
    if (!/^[a-f0-9]{32}$/i.test(account) || !/^[A-Za-z0-9_-]{20,256}$/.test(token) || !windows.includes(days)) {
      return form("Check the account ID, token and reporting period.", 400);
    }
    if (!env.SHARE_LIMIT) return form("The dashboard is temporarily unavailable.", 503);
    const limit = await env.SHARE_LIMIT.limit({ key: "dashboard:" + (request.headers.get("CF-Connecting-IP") ?? "unknown") });
    if (!limit.success) return form("Too many requests. Try again in a minute.", 429);
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`, {
      method: "POST",
      headers: { Authorization: "Bearer " + token },
      redirect: "error",
      body: `SELECT blob3 AS game, blob4 AS event, SUM(_sample_interval) AS total
FROM miniature_share_events
WHERE timestamp >= NOW() - INTERVAL '${days}' DAY AND blob2 = 'game'
GROUP BY game, event FORMAT JSON`,
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 401 || response.status === 403) return form("Cloudflare denied access. Check the account and Analytics Read permission.", 403);
    if (!response.ok) return form("Cloudflare could not load counts. Check the account or try again shortly.", 502);
    const { data } = await response.json() as { data: Array<{game: string; event: string; total: number | string}> };
    const totals: Totals = new Map();
    for (const row of data) {
      const event = events.find(name => name === row.event);
      const count = Number(row.total);
      if (!gameIds.has(row.game) || !event || !Number.isFinite(count) || count < 0) continue;
      const total = totals.get(row.game) ?? { played: 0, completed: 0, shared: 0 };
      total[event] = count;
      totals.set(row.game, total);
    }
    return results(days, totals);
  } catch {
    return form("The report could not be loaded. Try again shortly.", 502);
  }
}
