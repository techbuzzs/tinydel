import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch({ channel: "chrome", args: ["--disable-webgl"] });
try {
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(10_000);
  await page.route("**/api/share-events", (route) => route.fulfill({ status: 204 }));
  await page.addInitScript(() => {
    let attempts = 0;
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText() {
          if (++attempts === 1) throw new DOMException("Clipboard denied", "NotAllowedError");
        },
      },
    });
  });
  const origin = process.argv[2] ?? "http://127.0.0.1:4271";
  await page.goto(origin + "/?city=pune");
  const trigger = page.getByRole("button", { name: "Share view", exact: true });
  await trigger.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Share this view" });
  const copy = dialog.getByRole("button", { name: "Copy view link" });
  await copy.press("Enter");

  const manualLink = dialog.getByRole("textbox", { name: "View link" });
  await expect(manualLink).toBeFocused();
  assert.ok(await manualLink.evaluate((input) => input.selectionStart === 0 && input.selectionEnd === input.value.length));
  await dialog.getByRole("textbox", { name: "Share note" }).fill("Edited after clipboard denial");
  const shared = new URL(await manualLink.inputValue());
  assert.equal(new URLSearchParams(shared.hash.slice(1)).get("note"), "Edited after clipboard denial");

  await copy.press("Enter");
  await expect(manualLink).toBeHidden();
  await expect(dialog.getByRole("status")).toHaveText("View link copied");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  console.log("Keyboard share, clipboard fallback and dialog focus passed.");
} finally {
  await browser.close();
}
