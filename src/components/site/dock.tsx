import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import "./dock.css";

const reach = 100;
const growth = 0.4;

export type DockApp = { name: string; icon: string; href?: string; running?: boolean };

export function Dock({ apps, label = "Apps", onOpen }: { apps: DockApp[]; label?: string; onOpen?: (app: DockApp) => void }) {
  const dock = useRef<HTMLElement>(null);
  const centres = useRef<number[]>([]);
  const width = useRef(0);
  const [scales, setScales] = useState<number[] | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  function measure(nav: HTMLElement) {
    centres.current = ([...nav.children] as HTMLElement[]).map((app) => app.offsetLeft + app.offsetWidth / 2);
    width.current = nav.offsetWidth;
  }

  function move(event: PointerEvent) {
    const nav = dock.current;
    if (!nav || event.pointerType !== "mouse") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!scales) measure(nav);
    const box = nav.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * width.current;
    setScales(
      centres.current.map((centre) => {
        const away = Math.min(Math.abs(x - centre) / reach, 1);
        return 1 + (growth * (Math.cos(away * Math.PI) + 1)) / 2;
      }),
    );
  }

  return (
    <nav
      className="dh-dock"
      aria-label={label}
      ref={dock}
      data-near={scales ? "" : undefined}
      onPointerMove={move}
      onPointerLeave={() => setScales(null)}
    >
      {apps.map((app, index) => (
        <a
          key={app.name}
          href={app.href ?? "#"}
          target={app.href?.startsWith("http") ? "_blank" : undefined}
          rel={app.href?.startsWith("http") ? "noopener noreferrer" : undefined}
          data-running={app.running ? "" : undefined}
          data-opening={opening === app.name ? "" : undefined}
          style={scales ? ({ "--dh-dock-scale": scales[index].toFixed(3) } as CSSProperties) : undefined}
          onClick={(event) => {
            if (!app.href) event.preventDefault();
            setOpening(app.name);
            onOpen?.(app);
          }}
          onAnimationEnd={() => setOpening(null)}
        >
          <img src={app.icon} alt={app.name} width="44" height="44" />
          <span aria-hidden="true">{app.name}</span>
        </a>
      ))}
    </nav>
  );
}
