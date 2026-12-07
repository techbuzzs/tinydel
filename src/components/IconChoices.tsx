import { useLocale } from "../lib/locale";
import { useEffect, useId, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";

export function IconChoices<T extends string>({ label, choices, value, onChange, disabled }: {
  label: string;
  disabled?: boolean;
  choices: readonly { value: T; label: string; Icon: LucideIcon }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const current = choices.find((choice) => choice.value === value) ?? choices[0];

  useEffect(() => {
    if (!open) return;
    wrapper.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrapper.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div className="icon-choices" ref={wrapper} onKeyDown={(event) => {
      if (event.key === "Escape" && open) {
        event.stopPropagation();
        close();
      }
    }} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button type="button" ref={trigger} className="glass utility-icon" aria-label={t(label)}
        title={t(label) + " · " + t(current.label)} aria-expanded={open} aria-controls={id} disabled={disabled}
        onClick={() => setOpen(!open)}>
        <current.Icon size={19} aria-hidden="true" />
      </button>
      {open && (
        <div className="icon-choice-menu glass" id={id} role="group" aria-label={t("{label} choices", { label: t(label) })}>
          {choices.map(({ value: option, label: title, Icon }) => (
            <button key={option} type="button" aria-label={t(title)} aria-pressed={option === value}
              onClick={() => { onChange(option); close(); }}>
              <Icon size={19} aria-hidden="true" />
              <span aria-hidden="true" className="icon-choice-tooltip">{t(title)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
