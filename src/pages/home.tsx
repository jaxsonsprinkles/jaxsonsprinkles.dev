import { RiArrowRightLine, RiArrowRightUpLine } from "@remixicon/react";
import { useEffect, useRef, useState } from "react";
import { Layout } from "@/components/site/layout";
import { SectionLabel } from "@/components/site/section-label";
import { GithubGraph } from "@/components/site/github-graph";
import { LinkPreview } from "@/components/site/link-preview";
import { Hint } from "@/components/site/hint";
import { Dock } from "@/components/site/dock";
import { LinkButton } from "@/components/base/buttons/link-button";
import { posts } from "@/content/posts";

const devicon = (n: string) => `https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/${n}/${n}-original.svg`;
const simple = (n: string, color: string) => `https://cdn.simpleicons.org/${n}/${color}`;

const stack = [
  { name: "JavaScript", src: devicon("javascript") },
  { name: "TypeScript", src: devicon("typescript") },
  { name: "Python", src: devicon("python") },
  { name: "React", src: devicon("react") },
  { name: "Next.js", src: devicon("nextjs") },
  { name: "Tailwind CSS", src: devicon("tailwindcss") },
  { name: "shadcn/ui", src: simple("shadcnui", "111110") },
  { name: "Git", src: devicon("git") },
  { name: "GitHub", src: simple("github", "111110") },
  { name: "Node.js", src: devicon("nodejs") },
  { name: "Claude Code", src: simple("claude", "E8631A") },
  { name: "Convex", src: simple("convex", "111110") },
  { name: "PyTorch", src: devicon("pytorch") },
  { name: "NumPy", src: devicon("numpy") },
];

const work = [
  { name: "dx", href: "https://dxmcp.com", domain: "dxmcp.com", icon: "/dx.svg", desc: "AI social media manager for Reels and TikTok" },
  { name: "Cadence", href: "https://cadencelabs.tech", domain: "cadencelabs.tech", icon: "/cadence.png", desc: "Pressure-sensing insoles that flag injury risk in runners" },
  { name: "Mochi", href: "https://mochitext.com", domain: "mochitext.com", desc: "Calorie tracking via iMessage: just text a meal" },
  { name: "Avian", href: "https://avian.sh", domain: "avian.sh", desc: "AI outreach research: turn any name into a conversation" },
];

const contacts = [
  { name: "Email", icon: "/blocks/dock-email.png", href: "mailto:jaxsonsprinkles@gmail.com" },
  { name: "X", icon: "/blocks/dock-x.png", href: "https://x.com/jaxsonsprinkles" },
  { name: "LinkedIn", icon: "/blocks/dock-linkedin.png", href: "https://linkedin.com/in/jaxsonsprinkles" },
  { name: "GitHub", icon: "/blocks/dock-github.png", href: "https://github.com/jaxsonsprinkles" },
  { name: "Cal.com", icon: "/blocks/dock-cal.png", href: "https://cal.com/jaxsonsprinkles" },
  { name: "Instagram", icon: "/blocks/dock-instagram.png", href: "https://instagram.com/jaxsonsprinkles" },
];

// Draws once, when first scrolled to. Looping it kept the whole page busy.
function Signature() {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold: 0.4 });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <div ref={box} className="signature">
      {seen && <dotlottie-wc src="/signature.json" className="signature" autoplay={animate} speed="1.5" />}
    </div>
  );
}

function Footer() {
  return (
    <footer className="px-0 pt-8 pb-6 text-center text-caption-1-medium text-text-tertiary">
      <Signature />
      design inspired by{" "}
      <LinkButton href="https://tanvir.io" target="_blank" rel="noopener noreferrer" variant="secondary" size="xs" className="underline">
        tanvir.io
      </LinkButton>
    </footer>
  );
}

export function HomePage() {
  // The page renders after load, so the browser can't jump to #contact by itself.
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <Layout footer={<Footer />}>
      <section className="hero">
        <h1 className="hero-text">
          Hi, I'm{" "}
          <LinkPreview href="https://linkedin.com/in/jaxsonsprinkles" src="/previews/jaxson.jpg" size={240} className="hero-link hero-name-link">
            <img src="/IMG_0730.jpg" alt="" className="hero-avatar" />
            Jaxson Sprinkles
            <span className="hero-hover-hint" aria-hidden>
              <svg viewBox="0 0 80 44" width="80" height="44" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M76 8 C58 -2 44 2 44 10 C44 16 52 14 50 8 C48 4 30 6 12 34" />
                <path d="M5 22 L11 35 L24 31" />
              </svg>
              hover me
            </span>
          </LinkPreview>
          , a high school founder building{" "}
          <LinkPreview href="https://cadencelabs.tech" src="/previews/cadence.png" className="hero-link">
            <img src="/cadence.png" alt="" className="hero-logo" />
            Cadence
          </LinkPreview>{" "}
          for runners and{" "}
          <LinkPreview href="https://dxmcp.com" src="/previews/dx.png" className="hero-link">
            <img src="/dx.svg" alt="" className="hero-logo" />
            dx
          </LinkPreview>{" "}
          for other creators.
        </h1>
      </section>

      <section>
        <SectionLabel first>Stack</SectionLabel>
        <div className="stack-marquee-wrap">
          <div className="stack-marquee-track">
            {[0, 1].flatMap((copy) =>
              stack.map((s) => (
                <Hint key={`${copy}-${s.name}`} label={s.name}>
                  <img className="stack-logo" src={s.src} alt={copy === 0 ? s.name : ""} aria-hidden={copy === 1} />
                </Hint>
              )),
            )}
          </div>
        </div>
      </section>

      <section>
        <SectionLabel>Work</SectionLabel>
        <div className="row-list">
          {work.map((w) => (
            <a key={w.name} href={w.href} target="_blank" rel="noopener noreferrer" className="work-item">
              <img
                className="work-favicon"
                src={w.icon ?? `https://www.google.com/s2/favicons?domain=${w.domain}&sz=32`}
                alt=""
                aria-hidden
                onError={(e) => (e.currentTarget.style.display = "none")}
              />
              <span className="work-name">{w.name}</span>
              <span className="work-desc">{w.desc}</span>
              <RiArrowRightUpLine className="row-arrow size-4" aria-hidden />
            </a>
          ))}
        </div>
      </section>

      <section>
        <SectionLabel>Activity</SectionLabel>
        <div className="gh-chart-wrap">
          <GithubGraph />
        </div>
      </section>

      <section>
        <SectionLabel more={{ href: "/blog.html", label: "all posts" }}>Writing</SectionLabel>
        <div className="row-list">
          {posts.map((p) => (
            <a key={p.slug} href={`/blog/${p.slug}.html`} className="writing-item">
              <span className="row-date">{p.shortDate}</span>
              <span className="row-title">{p.title}</span>
              <RiArrowRightLine className="row-arrow size-4" aria-hidden />
            </a>
          ))}
        </div>
      </section>

      <section id="contact" className="scroll-mt-13">
        <SectionLabel>Contact</SectionLabel>
        <p className="page-sub mb-5">
          Always open to interesting conversations: project ideas, collaborations, or just to say hi.
        </p>
        <div className="flex justify-center pt-8">
          <Dock apps={contacts} label="Contact links" />
        </div>
      </section>
    </Layout>
  );
}
