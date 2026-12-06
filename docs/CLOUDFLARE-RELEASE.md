# TinyDel on Cloudflare Workers

Cloudflare Workers Static Assets serves the Vite build on both TinyDel hostnames. The Cloudflare Worker keeps the existing Custom Domains and invokes its API handler for `/api/live` and `/api/telemetry`. The name `tinydel-z4` identifies the existing Worker to Cloudflare. The production configuration has an `ASSETS` binding and no origin-server binding.

## Release

Use the Cloudflare account that owns both Custom Domains. Set `CLOUDFLARE_ACCOUNT_ID` to its confirmed account ID before deployment. Wrangler uploads only `dist/` and the bundled Worker.

```powershell
npx tsc --noEmit
npm run build
node scripts/verify-worker.mjs
npx wrangler deploy --dry-run --config wrangler.jsonc
npx wrangler deploy --config wrangler.jsonc
```

For a protected preview, deploy with `deploy/cloudflare/preview.jsonc`. That configuration invokes the Worker before serving any asset. Set `TINYDEL_PREVIEW_KEY` as a preview Worker secret and authenticate with username `tinydel`. Keep the secret out of the build, command history and version control.

The deployment configuration keeps the existing share-link origins and `/sw.js` scope. The browser installs the offline cache after drawing the opening map. API credentials are optional and configured on the production Worker as described in [inputs.md](../inputs.md).

Cloudflare rejected creation of the Pages project with error 8000027 because the account had reached its Pages project limit. The approved Workers Static Assets migration reused the production Worker's existing domain bindings. The previous production version `1543a8be-6c55-490a-872f-ca172fdac77f` used the former Z4 origin. After retiring that origin, rollbacks must use a Worker version that includes static assets.
