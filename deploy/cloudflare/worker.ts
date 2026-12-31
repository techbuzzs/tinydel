import telemetry from "../../worker/index";
import { isPickerOnlyCity } from "../../src/lib/cities";
import { contact, type ContactEnv } from "../../worker/contact";
import { shareEvents, type ShareEnv } from "../../worker/shareEvents";
import { gameDashboard } from "../../worker/gameDashboard";
import { withSharePreview } from "../../worker/sharePreview";
export { FlightSnapshot } from "../../worker/index";

type TelemetryEnv = Parameters<typeof telemetry.fetch>[1];
type Context = Parameters<typeof telemetry.fetch>[2];
type Env = TelemetryEnv & ContactEnv & ShareEnv & {
  ASSETS: NonNullable<TelemetryEnv["ASSETS"]>;
  TINYDEL_PREVIEW_KEY?: string;
};

const liveHosts = new Set(["tinydel.0040444.xyz", "tinydel.004044.xyz"]);
const apiPaths = new Set(["/api/live", "/api/telemetry", "/api/flights"]);

export default {
  async fetch(request: Request, env: Env, context: Context) {
    const url = new URL(request.url);
    if (!liveHosts.has(url.hostname)) {
      if (!env.TINYDEL_PREVIEW_KEY) {
        return new Response("Not found", { status: 404 });
      }
      const credential = "Basic " + btoa("tinydel:" + env.TINYDEL_PREVIEW_KEY);
      if (request.headers.get("Authorization") !== credential) {
        return new Response("Preview sign-in required", {
          status: 401,
          headers: {
            "WWW-Authenticate": 'Basic realm="TinyDel preview"',
            "Cache-Control": "no-store",
          },
        });
      }
    }
    if ((url.pathname === "/" || url.pathname === "/index.html") && isPickerOnlyCity(url.searchParams.get("city"))) {
      return Response.redirect(new URL("/#", url.origin), 302);
    }
    if (url.pathname === "/api/game-dashboard") return gameDashboard(request, env);
    if (url.pathname === "/api/contact") return contact(request, env);
    if (["/api/share-events", "/api/game-events"].includes(url.pathname)) return shareEvents(request, env);
    if (apiPaths.has(url.pathname)) {
      const response = await telemetry.fetch(request, env, context);
      const headers = new Headers(response.headers);
      headers.set("X-TinyDel-Hosting", "workers-assets");
      return new Response(response.body, { status: response.status, headers });
    }
    if (url.pathname.startsWith("/api/")) {
      return new Response("Not found", { status: 404 });
    }
    if (url.pathname === "/" && request.method === "GET") {
      const assetHeaders = new Headers(request.headers);
      assetHeaders.delete("If-None-Match");
      assetHeaders.delete("If-Modified-Since");
      const shell = await env.ASSETS.fetch(new Request(new URL("/", url), { headers: assetHeaders }));
      return withSharePreview(url, shell, !liveHosts.has(url.hostname));
    }
    return env.ASSETS.fetch(request);
  },
};
