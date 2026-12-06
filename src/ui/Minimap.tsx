import { useLocale } from "../lib/locale";
import { useEffect, useRef, useState } from "react";
import { Grip, X } from "lucide-react";
import { places, type Place } from "../data/city";

export function Minimap({ centre, visible, onVisit, onClose }: {
  centre: [number, number];
  visible: boolean;
  onVisit: (place: Place) => void;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | undefined>(undefined);
  const [point, setPoint] = useState<{ left: number; top: number }>();

  const place = (left: number, top: number) => {
    const box = panel.current?.getBoundingClientRect();
    if (!box) return;
    setPoint({
      left: Math.min(Math.max(8, left), Math.max(8, window.innerWidth - box.width - 8)),
      top: Math.min(Math.max(8, top), Math.max(8, window.innerHeight - box.height - 8)),
    });
  };
  useEffect(() => {
    const resize = () => {
      if (!panel.current?.style.left) return;
      const { left, top } = panel.current.getBoundingClientRect();
      place(left, top);
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  return (
    <div ref={panel} id="delhi-minimap" hidden={!visible} className="minimap glass" role="region" aria-label={t("Delhi overview map")}
      style={point ? { ...point, right: "auto", bottom: "auto" } : undefined}>
      <div className="minimap-header">
        <span>N ↑</span>
        <button type="button" className="minimap-grip" aria-label={t("Move minimap")} title={t("Drag or use arrow keys")}
          onPointerDown={(event) => {
            if (event.button !== 0 || !panel.current) return;
            const { left, top } = panel.current.getBoundingClientRect();
            drag.current = { x: event.clientX - left, y: event.clientY - top };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (drag.current) place(event.clientX - drag.current.x, event.clientY - drag.current.y);
          }}
          onLostPointerCapture={() => { drag.current = undefined; }}
          onKeyDown={(event) => {
            const steps: Record<string, [number, number]> = {
              ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20],
            };
            const step = steps[event.key];
            if (!step || !panel.current) return;
            event.preventDefault();
            event.stopPropagation();
            const { left, top } = panel.current.getBoundingClientRect();
            place(left + step[0], top + step[1]);
          }}>
          <Grip size={16} aria-hidden="true" />
        </button>
        <button type="button" aria-label={t("Hide minimap")} title={t("Hide minimap")} onClick={onClose}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <svg viewBox="0 0 180 125" role="group" aria-label={t("Landmarks")}>
        <path d="M98 0 Q70 30 108 65 T132 125" fill="none" stroke="#75a9b1" strokeWidth="8" />
        {places.map((item) => (
          <g key={item.name} role="button" tabIndex={0} aria-label={t("Visit {place}", { place: t(item.name) })}
            onClick={() => onVisit(item)} onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              onVisit(item);
            }}>
            <circle cx={(item.lon - 77.03) * 470} cy={(28.74 - item.lat) * 430} r="5" />
            <title>{item.name}</title>
          </g>
        ))}
        <circle className="minimap-centre" cx={(centre[0] - 77.03) * 470} cy={(28.74 - centre[1]) * 430}
          r="8" fill="none" stroke="#d67b45" strokeWidth="2" />
      </svg>
      <span>{t("Delhi NCR")}</span>
    </div>
  );
}
