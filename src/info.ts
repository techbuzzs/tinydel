import { CONTACT } from "./lib/appConfig";
import { cities, type CityId } from "./lib/cities";
import "./styles/themes.css";
import "./styles/info.css";

for (const key of ["x", "linkedIn", "github", "buyMeACoffee"] as const) {
  const link = document.querySelector<HTMLAnchorElement>(`[data-contact="${key}"]`);
  const href = CONTACT[key];
  if (link && href) {
    link.href = href;
    link.hidden = false;
  }
}

const form = document.querySelector<HTMLFormElement>(".contact-form");
if (form) {
  const params = new URLSearchParams(location.search);
  const request = params.get("request");
  const originCity = params.get("fromCity") ?? "";
  const name = Object.hasOwn(cities, originCity) ? cities[originCity as CityId].name : "";
  if (request === "city" || request === "feature") {
    const subject = form.elements.namedItem("subject") as HTMLInputElement;
    const message = form.elements.namedItem("message") as HTMLTextAreaElement;
    form.querySelector("h2")!.textContent = request === "city" ? "Request a city" : "Request a feature";
    subject.value = request === "city" ? "City request" : "Feature request" + (name ? " · " + name : "");
    message.placeholder = request === "city" ? "Which city should we map? Tell us about landmarks or transport you’d like to see."
      : "What would you like to add, and how would you use it?";
    if (name && originCity !== "delhi") {
      document.querySelector<HTMLAnchorElement>('.site-bar nav a[href="/"]')?.setAttribute("href", `/?city=${originCity}`);
    }
  }
  const status = form.querySelector<HTMLElement>("#contact-status")!;
  const copy = form.querySelector<HTMLButtonElement>("#copy-message")!;
  const send = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  let ready = false;
  copy.hidden = false;
  const unavailable = "Online sending is unavailable. Save a copy or get in touch via X or LinkedIn below.";
  void fetch(form.action, { cache: "no-store", signal: AbortSignal.timeout(5000) })
    .then(async (response) => {
      const result = response.ok ? await response.json() : null;
      ready = result?.available === true;
      send.hidden = !ready;
      if (!ready) status.textContent = unavailable;
    })
    .catch(() => { status.textContent = unavailable; });

  copy.addEventListener("click", async () => {
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    try {
      await navigator.clipboard.writeText(
        "From: " + data.get("from") +
        "\nSubject: " + data.get("subject") + "\n\n" + data.get("message"),
      );
      status.textContent = "Message copied.";
    } catch {
      status.textContent = "Clipboard unavailable. Select and copy your message from the fields.";
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!ready || send.disabled) return;
    const body = JSON.stringify(Object.fromEntries(new FormData(form)));
    send.disabled = true;
    status.textContent = "Sending…";
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(12000),
      });
      const result = response.ok ? await response.json() : null;
      if (result?.sent === true) {
        form.reset();
        status.textContent = "Message sent.";
      } else {
        status.textContent = response.status === 429
          ? "Too many messages. Try again in a minute."
          : "Could not send your message. Try again or copy it.";
      }
    } catch {
      status.textContent = "Could not confirm delivery. Your message is still in the form.";
    } finally {
      send.disabled = false;
    }
  });
}
