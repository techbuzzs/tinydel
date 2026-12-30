const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_ANALYTICS_TOKEN;
const days = Number(process.argv[2] ?? 7);
if (!/^[a-f0-9]{32}$/i.test(account ?? "") || !token || !Number.isInteger(days) || days < 1 || days > 90) {
  throw new Error("Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_ANALYTICS_TOKEN, then pass 1–90 days (default 7).");
}
const games = process.argv[3] === "--games";
const query = games ? `SELECT blob3 AS game,
  SUM(IF(blob4 = 'played', _sample_interval, 0)) AS played,
  SUM(IF(blob4 = 'completed', _sample_interval, 0)) AS completed,
  SUM(IF(blob4 = 'shared', _sample_interval, 0)) AS shared
  FROM miniature_share_events
  WHERE timestamp >= NOW() - INTERVAL '${days}' DAY AND blob2 = 'game'
  GROUP BY game ORDER BY played DESC FORMAT JSON` : `SELECT blob1 AS hostname, blob2 AS city, blob3 AS channel, blob4 AS event,
  SUM(_sample_interval) AS total
  FROM miniature_share_events
  WHERE timestamp >= NOW() - INTERVAL '${days}' DAY AND blob2 != 'game'
  GROUP BY hostname, city, channel, event
  ORDER BY total DESC
  FORMAT JSON`;
const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`, {
  method: "POST",
  headers: { Authorization: `Bearer ${token}` },
  body: query,
  signal: AbortSignal.timeout(12000),
});
if (!response.ok) throw new Error(`Cloudflare rejected the analytics query (HTTP ${response.status}): ${await response.text()}`);
const result = await response.json();
console.table(result.data);
