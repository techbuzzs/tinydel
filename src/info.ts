import { CONTACT } from "./lib/appConfig";
import "./styles/themes.css";
import "./styles/info.css";

for (const key of ["x", "linkedIn", "github", "buyMeACoffee", "email"] as const) {
  const link = document.querySelector<HTMLAnchorElement>(`[data-contact="${key}"]`);
  const href = CONTACT[key];
  if (link && href) {
    link.href = href;
    link.hidden = false;
  }
}
