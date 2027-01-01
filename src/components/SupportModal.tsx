import { useLocale } from "../lib/locale";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Heart, QrCode, X } from "lucide-react";
import { APP_CONFIG, CONTACT, httpsUrl } from "../lib/appConfig";

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog
      className="modal ui-card"
      ref={dialog}
      onClose={onClose}
      aria-labelledby={titleId}
    >
      <div className="modal__heading">
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label={t("Close dialog")}
          onClick={() => dialog.current?.close()}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function qrUrl(value?: string) {
  if (!value) return;
  if (
    /^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(value) &&
    !value.split("/").some((part) => part === "." || part === "..")
  )
    return import.meta.env.BASE_URL + value;
  return httpsUrl(value);
}

export default function SupportModal({ onClose }: { onClose: () => void }) {
  const upiId = import.meta.env.VITE_UPI_ID?.trim();
  const qr = qrUrl(import.meta.env.VITE_UPI_QR_URL);
  const international = CONTACT.buyMeACoffee ?? httpsUrl(import.meta.env.VITE_SUPPORT_URL);
  const paymentLink =
    upiId && /^[\w.-]+@[\w.-]+$/.test(upiId)
      ? "upi://pay?" +
        new URLSearchParams({ pa: upiId, pn: APP_CONFIG.APP_NAME }).toString()
      : undefined;
  const india = Boolean(qr || paymentLink);
  const [region, setRegion] = useState<"india" | "international">(india ? "india" : "international");

  return (
    <Modal title={"Support " + APP_CONFIG.APP_NAME} onClose={onClose}>
      {india && international && <div className="support__tabs" role="group" aria-label="Support region">
        <button
          type="button"
          aria-pressed={region === "india"}
          onClick={() => setRegion("india")}
        >
          India · UPI
        </button>
        <button
          type="button"
          aria-pressed={region === "international"}
          onClick={() => setRegion("international")}
        >
          International
        </button>
      </div>}
      {region === "india" ? (
        <div className="support__panel">
          {qr ? (
            <img className="support__qr" src={qr} alt="UPI payment QR code" />
          ) : (
            <span className="support__symbol">
              <QrCode size={36} aria-hidden="true" />
            </span>
          )}
          <p>
            {qr ? "Scan the QR code to send a tip." : "Open your UPI app to send a tip."}
          </p>
          {paymentLink && (
            <a className="ui-btn-primary" href={paymentLink}>
              Open UPI app
            </a>
          )}
        </div>
      ) : (
        <div className="support__panel">
          <span className="support__symbol">
            <Heart size={32} aria-hidden="true" />
          </span>
          {international ? (
            <a className="ui-btn-primary" href={international}>
              {CONTACT.buyMeACoffee ? "Buy Me a Coffee" : "Open support page"}
            </a>
          ) : <p>For support or sponsorship inquiries, <a href="/contact/#message">send a message</a>.</p>}
        </div>
      )}
    </Modal>
  );
}
