export function waitForServiceWorker(signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const finish = () => {
      window.clearTimeout(timeout);
      navigator.serviceWorker.removeEventListener("controllerchange", finish);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timeout = window.setTimeout(finish, 2400);
    navigator.serviceWorker.addEventListener("controllerchange", finish, { once: true });
    signal.addEventListener("abort", finish, { once: true });
    if (signal.aborted || navigator.serviceWorker.controller) finish();
  });
}
