function gameEvents(game) {
  const submitted = new Set();
  return event => {
    if (submitted.has(event) || !/^https?:$/.test(location.protocol)) return;
    submitted.add(event);
    void fetch("/api/game-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ game, event }),
      credentials: "omit",
      keepalive: true,
    }).catch(() => {});
  };
}
