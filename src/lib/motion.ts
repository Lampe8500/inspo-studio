// Bevægelses-effekter: katalog med forklaring, kode og øvelse, og indsættelse i en HTML-side.
// Selve effekterne ligger i public/motion-runtime.js og virker på en almindelig HTML-side.

export type MotionId =
  | "smooth"
  | "split"
  | "reveal"
  | "parallax"
  | "magnetic"
  | "tilt"
  | "spotlight"
  | "images"
  | "counter"
  | "progress"
  | "marquee"
  | "pin"
  | "cursor"
  | "particles";

export type MotionSettings = { effects: MotionId[]; level: number };

export type MotionEffect = {
  id: MotionId;
  label: string;
  what: string;
  tool: string;
  /** Hvor tungt det er: let = ren CSS/JS, mellem = GSAP, tung = WebGL */
  weight: "let" | "mellem" | "tung";
  code: string;
  learn: { title: string; url: string };
  exercise: string;
  /** Hint til Claude: hvilke data-attributter siden skal have */
  hook?: string;
};

export const MOTION_EFFECTS: MotionEffect[] = [
  {
    id: "smooth",
    label: "Blød scroll",
    what: "Siden glider i stedet for at hakke, når du scroller.",
    tool: "Lenis",
    weight: "let",
    code: `const lenis = new Lenis({ lerp: 0.09 });
function raf(t) {
  lenis.raf(t);
  requestAnimationFrame(raf);
}
requestAnimationFrame(raf);`,
    learn: { title: "Lenis på GitHub", url: "https://github.com/darkroomengineering/lenis" },
    exercise: "Skift lerp mellem 0.03 og 0.3. Hvornår føles det lækkert, og hvornår føles det tungt?",
  },
  {
    id: "split",
    label: "Animeret overskrift",
    what: "Bogstaverne i den store overskrift vipper ind ét ad gangen.",
    tool: "GSAP",
    weight: "mellem",
    code: `// Del overskriften op i bogstaver
const h1 = document.querySelector("h1");
h1.innerHTML = [...h1.textContent]
  .map((c) => \`<span style="display:inline-block">\${c === " " ? "&nbsp;" : c}</span>\`)
  .join("");

gsap.from("h1 span", {
  yPercent: 90, rotateX: -70, opacity: 0,
  duration: 0.9, ease: "back.out(1.7)", stagger: 0.03,
});`,
    learn: { title: "gsap.from og stagger", url: "https://gsap.com/docs/v3/Staggers/" },
    exercise: "Lav den samme effekt pr. ord i stedet for pr. bogstav. Prøv ease: \"expo.out\".",
  },
  {
    id: "reveal",
    label: "Scroll-reveal",
    what: "Overskrifter, tekst og kort glider ind, når du scroller hen til dem.",
    tool: "GSAP ScrollTrigger",
    weight: "mellem",
    code: `gsap.registerPlugin(ScrollTrigger);
gsap.set(".reveal", { opacity: 0, y: 36 });
ScrollTrigger.batch(".reveal", {
  start: "top 90%",
  once: true,
  onEnter: (els) =>
    gsap.to(els, { opacity: 1, y: 0, stagger: 0.08, ease: "power3.out" }),
});`,
    learn: { title: "ScrollTrigger", url: "https://gsap.com/docs/v3/Plugins/ScrollTrigger/" },
    exercise: "Lav den uden GSAP med IntersectionObserver og en CSS-klasse, der sættes på.",
  },
  {
    id: "parallax",
    label: "Parallax-lag",
    what: "Figurer og billeder i toppen flytter sig i hver sin fart, når du scroller og bevæger musen.",
    tool: "GSAP ScrollTrigger",
    weight: "mellem",
    code: `document.querySelectorAll("[data-speed]").forEach((el) => {
  gsap.to(el, {
    y: () => -innerHeight * 0.35 * el.dataset.speed,
    ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
  });
});`,
    learn: { title: "scrub i ScrollTrigger", url: "https://gsap.com/docs/v3/Plugins/ScrollTrigger/#scrub" },
    exercise: "Giv tre lag data-speed 0.2, 0.5 og 0.9. Lav det bagefter med ren CSS: animation-timeline: scroll().",
    hook: 'data-speed="0.2" til "1" på dekorative lag i hero (figurer, billeder, SVG)',
  },
  {
    id: "magnetic",
    label: "Magnetiske knapper",
    what: "Knapperne trækkes mod musen og fjedrer tilbage.",
    tool: "GSAP",
    weight: "mellem",
    code: `btn.addEventListener("pointermove", (e) => {
  const r = btn.getBoundingClientRect();
  gsap.to(btn, {
    x: (e.clientX - r.left - r.width / 2) * 0.35,
    y: (e.clientY - r.top - r.height / 2) * 0.45,
  });
});
btn.addEventListener("pointerleave", () =>
  gsap.to(btn, { x: 0, y: 0, ease: "elastic.out(1, 0.35)", duration: 0.7 }));`,
    learn: { title: "Easing i GSAP", url: "https://gsap.com/docs/v3/Eases/" },
    exercise: "Lad teksten i knappen bevæge sig dobbelt så meget som selve knappen.",
  },
  {
    id: "tilt",
    label: "3D-tilt på kort",
    what: "Kortene vipper efter musen, som om de lå i hånden.",
    tool: "CSS 3D + JavaScript",
    weight: "let",
    code: `card.addEventListener("pointermove", (e) => {
  const r = card.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5;
  const y = (e.clientY - r.top) / r.height - 0.5;
  card.style.transform =
    \`perspective(900px) rotateX(\${-y * 12}deg) rotateY(\${x * 12}deg)\`;
});
card.addEventListener("pointerleave", () => (card.style.transform = ""));`,
    learn: { title: "perspective på MDN", url: "https://developer.mozilla.org/docs/Web/CSS/perspective" },
    exercise: "Giv billedet i kortet transform: translateZ(40px) og forælderen transform-style: preserve-3d.",
    hook: "data-card på hvert kort",
  },
  {
    id: "spotlight",
    label: "Lys der følger musen",
    what: "Et blødt lys glider hen over kortet, hvor musen er.",
    tool: "CSS-variabler",
    weight: "let",
    code: `card.addEventListener("pointermove", (e) => {
  const r = card.getBoundingClientRect();
  card.style.setProperty("--mx", e.clientX - r.left + "px");
  card.style.setProperty("--my", e.clientY - r.top + "px");
});
/* CSS */
.card::after {
  content: ""; position: absolute; inset: 0;
  background: radial-gradient(320px circle at var(--mx) var(--my),
    rgb(255 255 255 / .18), transparent 60%);
}`,
    learn: { title: "CSS custom properties", url: "https://developer.mozilla.org/docs/Web/CSS/Using_CSS_custom_properties" },
    exercise: "Brug lyset på kortets kant i stedet: læg gradienten på en border med mask.",
    hook: "data-card på hvert kort",
  },
  {
    id: "images",
    label: "Billeder folder sig ud",
    what: "Billeder åbner sig fra midten, når de kommer ind på skærmen, og zoomer let ved hover.",
    tool: "IntersectionObserver + clip-path",
    weight: "let",
    code: `const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) e.target.classList.add("is-in");
}, { threshold: 0.2 });
document.querySelectorAll("img").forEach((img) => io.observe(img));
/* CSS */
img { clip-path: inset(12% round 16px); transition: clip-path 1.1s; }
img.is-in { clip-path: inset(0); }`,
    learn: { title: "clip-path på MDN", url: "https://developer.mozilla.org/docs/Web/CSS/clip-path" },
    exercise: "Lad billedet åbne sig fra venstre mod højre i stedet: inset(0 100% 0 0).",
  },
  {
    id: "counter",
    label: "Tal der tæller op",
    what: "Store tal (fx 12.000 gæster) tæller op, når de kommer frem.",
    tool: "JavaScript",
    weight: "let",
    code: `function countUp(el, to, ms = 1400) {
  const t0 = performance.now();
  requestAnimationFrame(function tick(now) {
    const p = Math.min(1, (now - t0) / ms);
    el.textContent = Math.round(to * (1 - (1 - p) ** 3)).toLocaleString("da-DK");
    if (p < 1) requestAnimationFrame(tick);
  });
}`,
    learn: { title: "requestAnimationFrame", url: "https://developer.mozilla.org/docs/Web/API/Window/requestAnimationFrame" },
    exercise: "Start først optællingen, når tallet er synligt (IntersectionObserver).",
    hook: "data-counter på store tal",
  },
  {
    id: "progress",
    label: "Statuslinje",
    what: "En tynd linje øverst viser, hvor langt du er nået ned ad siden. Ren CSS.",
    tool: "CSS animation-timeline",
    weight: "let",
    code: `.progress {
  position: fixed; inset: 0 0 auto; height: 4px;
  transform-origin: left; background: var(--accent);
  animation: grow linear both;
  animation-timeline: scroll(root);
}
@keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }`,
    learn: { title: "Scroll-drevne animationer", url: "https://developer.mozilla.org/docs/Web/CSS/animation-timeline" },
    exercise: "Brug animation-timeline: view() til at lade hvert kort zoome ind, mens det passerer.",
  },
  {
    id: "marquee",
    label: "Løbebånd",
    what: "Et bånd med store ord, der glider uendeligt forbi under toppen.",
    tool: "CSS",
    weight: "let",
    code: `.band { overflow: hidden; white-space: nowrap; }
.band > div {
  display: inline-block;
  animation: slide 28s linear infinite;
}
@keyframes slide { to { transform: translateX(-50%); } }
/* Teksten skal stå to gange efter hinanden, så den ikke hopper */`,
    learn: { title: "@keyframes på MDN", url: "https://developer.mozilla.org/docs/Web/CSS/@keyframes" },
    exercise: "Lad båndet køre hurtigere, mens man scroller (læs scrollY og ændr animation-duration).",
    hook: "data-marquee på et bånd med korte ord",
  },
  {
    id: "pin",
    label: "Fastgjort sektion",
    what: "En sektion står fast, og kortene kører sidelæns, mens du scroller.",
    tool: "GSAP ScrollTrigger",
    weight: "mellem",
    code: `const dist = () => track.scrollWidth - section.clientWidth;
gsap.to(track, {
  x: () => -dist(),
  ease: "none",
  scrollTrigger: {
    trigger: section, start: "top top",
    end: () => "+=" + dist(),
    pin: true, scrub: 0.6, invalidateOnRefresh: true,
  },
});`,
    learn: { title: "pin i ScrollTrigger", url: "https://gsap.com/docs/v3/Plugins/ScrollTrigger/#pin" },
    exercise: "Lav det samme med position: sticky og en høj forælder uden GSAP.",
    hook: "data-horizontal på rækken af kort, der skal køre sidelæns",
  },
  {
    id: "cursor",
    label: "Egen markør",
    what: "En prik og en ring følger musen og vokser over links og kort.",
    tool: "JavaScript",
    weight: "let",
    code: `let x = 0, y = 0, rx = 0, ry = 0;
addEventListener("pointermove", (e) => { x = e.clientX; y = e.clientY; });
(function loop() {
  rx += (x - rx) * 0.16;   // ringen halter lidt efter
  ry += (y - ry) * 0.16;
  ring.style.transform = \`translate(\${rx}px, \${ry}px)\`;
  requestAnimationFrame(loop);
})();`,
    learn: { title: "pointermove på MDN", url: "https://developer.mozilla.org/docs/Web/API/Element/pointermove_event" },
    exercise: "Brug mix-blend-mode: difference på ringen, så den skifter farve over tekst.",
  },
  {
    id: "particles",
    label: "3D-partikler",
    what: "Et bølgende hav af partikler bag toppen af siden. Tungest, men flottest.",
    tool: "Three.js",
    weight: "tung",
    code: `import * as THREE from "three";
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(55, w / h, 0.1, 100);
const geo = new THREE.BufferGeometry();
geo.setAttribute("position", new THREE.BufferAttribute(points, 3));
scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.06 })));
// Hver frame: y = sin(x + tid) + cos(z + tid)`,
    learn: { title: "Three.js – første scene", url: "https://threejs.org/docs/#manual/en/introduction/Creating-a-scene" },
    exercise: "Byt partiklerne ud med en drejende terning, og lad den følge musen.",
  },
];

export const LEVELS = [
  { k: 0.6, label: "Rolig" },
  { k: 1, label: "Normal" },
  { k: 1.6, label: "Vild" },
];

export const defaultMotion = (): MotionSettings => ({ effects: [], level: 1 });

const CDN = {
  gsap: "https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js",
  scrollTrigger: "https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js",
  lenis: "https://cdn.jsdelivr.net/npm/lenis@1.1.20/dist/lenis.min.js",
  three: "https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.min.js",
};
const LOCAL_PATH = { gsap: "gsap", scrollTrigger: "scrolltrigger", lenis: "lenis", three: "three" } as const;

const START = "<!-- inspo-motion:start -->";
const END = "<!-- inspo-motion:end -->";

export const stripMotion = (html: string) =>
  html.replace(new RegExp(`\\s*${START}[\\s\\S]*?${END}`, "g"), "");

export const hasMotion = (html: string) => html.includes(START);

/** Sætter bevægelse ind lige før </body>. Bruger CDN-links, så den downloadede side virker alene. */
export function injectMotion(html: string, m: MotionSettings, runtime: string, opts: { preview?: boolean } = {}) {
  const clean = stripMotion(html);
  if (m.effects.length === 0) return clean;
  const k = LEVELS[m.level]?.k ?? 1;
  const block =
    `\n${START}\n<script>window.__MOTION=${JSON.stringify({ effects: m.effects, k, libs: CDN, ...(opts.preview ? { ignoreReducedMotion: true } : {}) })};</script>\n` +
    `<script>\n${runtime.replace(/<\/script/gi, "<\\/script")}\n</script>\n${END}\n`;
  const i = clean.toLowerCase().lastIndexOf("</body>");
  return i < 0 ? clean + block : clean.slice(0, i) + block + clean.slice(i);
}

/** Til forhåndsvisning: hent bibliotekerne fra appen selv i stedet for CDN. */
export function localizeMotion(html: string, origin: string) {
  let out = html;
  for (const [key, url] of Object.entries(CDN)) {
    out = out.split(url).join(`${origin}/api/vendor/${LOCAL_PATH[key as keyof typeof CDN]}`);
  }
  return out;
}

let runtimePromise: Promise<string> | null = null;
export function loadRuntime() {
  runtimePromise ??= fetch("/motion-runtime.js").then((r) => {
    if (!r.ok) throw new Error("Kunne ikke hente bevægelses-scriptet");
    return r.text();
  });
  runtimePromise.catch(() => (runtimePromise = null));
  return runtimePromise;
}

/** Prompt-tekst: hvilke hooks Claude skal sætte på siden, så effekterne rammer rigtigt. */
export function motionPromptLines(ids: string[]) {
  const chosen = MOTION_EFFECTS.filter((e) => ids.includes(e.id));
  if (!chosen.length) return [];
  const hooks = [...new Set(chosen.map((e) => e.hook).filter(Boolean))];
  return [
    "<bevaegelse>",
    `Brugeren har valgt disse effekter: ${chosen.map((e) => `${e.label} (${e.what})`).join("; ")}.`,
    "Du skal IKKE selv programmere effekterne eller hente GSAP, Lenis eller Three.js. De lægges automatisk på bagefter.",
    "Design siden, så de får noget at arbejde med, og sæt disse data-attributter:",
    ...hooks.map((h) => `- ${h}`),
    "Indhold skal være synligt uden JavaScript (ingen opacity: 0 i CSS). Lav selv kun små CSS-overgange på hover og fokus.",
    "</bevaegelse>",
  ];
}
