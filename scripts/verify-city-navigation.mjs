import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch({ channel: "chrome", args: ["--disable-webgl"] });
try {
  const origin = process.argv[2] ?? "http://127.0.0.1:4271";
  for (const leave of ["another city", "browser back"]) {
    const page = await browser.newPage({ serviceWorkers: "block" });
    try {
      page.setDefaultTimeout(10_000);
      await page.addInitScript(() => {
        const fetchOriginal = window.fetch.bind(window);
        window.fetch = (input, init) => {
          if (typeof input === "string" && input.startsWith("/cities/patna/starter-")) {
            document.documentElement.dataset.stalledStarter = "pending";
            return new Promise((_, reject) => {
              init?.signal?.addEventListener("abort", () => {
                document.documentElement.dataset.stalledStarter = "aborted";
                reject(init.signal.reason);
              }, { once: true });
            });
          }
          return fetchOriginal(input, init);
        };
      });
      const choose = async (name) => {
        await page.getByRole("button", { name: "Change city" }).click();
        await page.getByRole("region", { name: "Cities and downloads" }).getByRole("button", { name }).click();
      };
      await page.goto(origin);
      await choose(/^Patna /);
      await expect(page.locator("html")).toHaveAttribute("data-stalled-starter", "pending");

      if (leave === "another city") {
        await choose(/^Pune /);
        await page.waitForFunction(() => performance.getEntriesByName("miniature:pune:opening-map").length > 0);
      } else {
        await page.goBack();
        await page.frameLocator('iframe[src="/maps/delhi-2d-v1.html"]').getByRole("img").waitFor();
      }
      await expect(page.locator("html")).toHaveAttribute("data-stalled-starter", "aborted");
      console.log(`Leaving an in-progress starter via ${leave} aborts its request.`);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
