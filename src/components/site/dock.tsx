import { useEffect, useRef, useState } from "react";
import "./dock.css";

const reach = 100;
const growth = 0.4;
/** Time constant of the follow-the-pointer easing, in ms. */
const ease = 45;

export type DockApp = { name: string; icon: string; href: string };

/*
 * The swell is written straight to the DOM once per frame, and only as transforms,
 * so pointer moves never re-render React or re-lay out the page.
 */
export function Dock({ apps, label = "Apps" }: { apps: DockApp[]; label?: string }) {
  const dock = useRef<HTMLElement>(null);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    const nav = dock.current!;
    const items = [...nav.querySelectorAll("a")].map((a) => ({
      a,
      img: a.querySelector("img")!,
      tip: a.querySelector("span")!,
      centre: 0,
      scale: 1,
      target: 1,
    }));
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let left = 0;
    let frame = 0;
    let last = 0;

    function draw(now: number) {
      const step = 1 - Math.exp(-Math.min(now - last, 50) / ease);
      last = now;
      let moving = false;
      for (const item of items) {
        item.scale += (item.target - item.scale) * step;
        if (Math.abs(item.target - item.scale) < 0.002) item.scale = item.target;
        else moving = true;
      }

      const size = items[0].a.offsetWidth;
      const total = items.reduce((sum, item) => sum + (item.scale - 1) * size, 0);
      let before = 0;
      for (const item of items) {
        const extra = (item.scale - 1) * size;
        const rest = item.scale === 1 && total === 0;
        item.a.style.transform = rest ? "" : `translate3d(${before + extra / 2 - total / 2}px,0,0)`;
        item.img.style.setProperty("--dh-dock-scale", String(item.scale));
        item.tip.style.translate = `0 ${-extra}px`;
        before += extra;
      }
      nav.style.setProperty("--dh-dock-spread", `${total / 2}px`);
      frame = moving ? requestAnimationFrame(draw) : 0;
    }

    function start() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }

    // Measured once per visit of the pointer: nothing here changes the nav's own box.
    function measure() {
      left = nav.getBoundingClientRect().left;
      for (const item of items) item.centre = item.a.offsetLeft + item.a.offsetWidth / 2;
    }

    function move(event: PointerEvent) {
      if (event.pointerType !== "mouse" || still.matches) return;
      const x = event.clientX - left;
      for (const item of items) {
        const away = Math.min(Math.abs(x - item.centre) / reach, 1);
        item.target = 1 + (growth * (Math.cos(away * Math.PI) + 1)) / 2;
      }
      start();
    }

    function leave() {
      for (const item of items) item.target = 1;
      start();
    }

    nav.addEventListener("pointerenter", measure);
    nav.addEventListener("pointermove", move);
    nav.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      nav.removeEventListener("pointerenter", measure);
      nav.removeEventListener("pointermove", move);
      nav.removeEventListener("pointerleave", leave);
    };
  }, [apps]);

  return (
    <nav className="dh-dock" aria-label={label} ref={dock}>
      {apps.map((app) => {
        const external = app.href.startsWith("http");
        return (
          <a
            key={app.name}
            href={app.href}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            data-opening={opening === app.name ? "" : undefined}
            onClick={() => setOpening(app.name)}
            onAnimationEnd={() => setOpening(null)}
          >
            <img src={app.icon} alt={app.name} width="62" height="62" decoding="async" />
            <span aria-hidden="true">{app.name}</span>
          </a>
        );
      })}
    </nav>
  );
}
