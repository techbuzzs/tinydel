import { useLocale } from "../lib/locale";
import { Camera, Clipboard, Linkedin, MessageCircle, Send, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Modal } from "./SupportModal";
import { cities, type CityId } from "../lib/cities";
import { trackShare } from "../lib/shareAnalytics";
import type { ShareChannel } from "../lib/shareChannels";

function XIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-5-7.6L5.2 22H2l7.5-8.6L.8 2h6.5l4.5 6.9L18.9 2Zm-1.1 18h1.8L6.2 4H4.4L17.8 20Z" /></svg>;
}

const networks = [
  { channel: "x", label: "X", Icon: XIcon, base: "https://twitter.com/intent/tweet", fields: (url: string, text: string) => ({ url, text }) },
  { channel: "linkedin", label: "LinkedIn", Icon: Linkedin, base: "https://www.linkedin.com/sharing/share-offsite/", fields: (url: string) => ({ url }) },
  { channel: "whatsapp", label: "WhatsApp", Icon: MessageCircle, base: "https://wa.me/", fields: (url: string, text: string) => ({ text: `${text}\n${url}` }) },
  { channel: "telegram", label: "Telegram", Icon: Send, base: "https://t.me/share/url", fields: (url: string, text: string) => ({ url, text }) },
] as const;

export function ShareView({ city, note, setNote, makeUrl, savePostcard, close }: {
  city: CityId;
  note: string;
  setNote: (note: string) => void;
  makeUrl: (note: string) => string;
  savePostcard?: () => Promise<boolean>;
  close: () => void;
}) {
  const { t } = useLocale();
  const [status, setStatus] = useState("");
  const [showManualLink, setShowManualLink] = useState(false);
  const manualInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (showManualLink) manualInput.current?.focus();
  }, [showManualLink]);
  const title = t("{city} in Miniature", { city: t(cities[city].name) });
  const text = note.trim() || t("Explore {title}", { title });
  function link(channel: ShareChannel) {
    const url = new URL(makeUrl(note));
    url.searchParams.set("via", channel);
    return url.href;
  }
  function destination(network: typeof networks[number]) {
    const target = new URL(network.base);
    for (const [key, value] of Object.entries(network.fields(link(network.channel), text))) {
      target.searchParams.set(key, value);
    }
    return target.href;
  }
  function rememberView() {
    history.replaceState(history.state, "", makeUrl(note));
  }
  async function copy() {
    const url = link("copy");
    rememberView();
    try {
      await navigator.clipboard.writeText(url);
      trackShare(city, "copy", "action");
      setShowManualLink(false);
      setStatus("View link copied");
    } catch {
      setShowManualLink(true);
      setStatus("Select and copy this link.");
    }
  }

  return <Modal title={t("Share this view")} onClose={close}>
    <label className="share-note">{t("Share note")}
      <textarea rows={3} maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
    </label>
    <div className="share-networks" aria-label={t("Share destinations")}>
      {networks.map((network) => <a key={network.channel} href={destination(network)} target="_blank" rel="noopener noreferrer"
        onClick={(event) => {
          event.currentTarget.href = destination(network);
          rememberView();
          trackShare(city, network.channel, "action");
        }} onAuxClick={(event) => {
          if (event.button === 1) trackShare(city, network.channel, "action");
        }}><network.Icon size={16} aria-hidden="true" />{network.label}</a>)}
    </div>
    <div className="share-actions">
      <button className="ui-btn-primary" onClick={copy}><Clipboard size={16} aria-hidden="true" />{t("Copy view link")}</button>
      {typeof navigator.share === "function" && <button onClick={async () => {
        const url = link("native");
        rememberView();
        try { await navigator.share({ title, text, url }); trackShare(city, "native", "action"); }
        catch (error) { if (!(error instanceof Error) || error.name !== "AbortError") setStatus("Use Copy view link to share this view."); }
      }}><Share2 size={16} aria-hidden="true" />{t("More apps")}</button>}
      <button disabled={!savePostcard} onClick={async () => {
        try {
          if (!await savePostcard?.()) throw new Error("Postcard unavailable");
          trackShare(city, "postcard", "action");
          setStatus("Postcard saved");
        } catch { setStatus("Could not save the postcard"); }
      }}><Camera size={16} aria-hidden="true" />{t("PNG postcard")}</button>
    </div>
    {showManualLink && <input ref={manualInput} className="share-manual-link" readOnly value={link("copy")} aria-label={t("View link")} onFocus={(event) => event.target.select()} />}
    {status && <p role="status">{t(status)}</p>}
  </Modal>;
}
