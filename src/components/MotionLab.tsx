"use client";

import { useEffect, useMemo, useState } from "react";
import { DEMO_HTML } from "@/lib/motion-demo";
import {
  LEVELS,
  MOTION_EFFECTS,
  injectMotion,
  loadRuntime,
  localizeMotion,
  stripMotion,
  type MotionId,
  type MotionSettings,
} from "@/lib/motion";
import type { PageVersion } from "@/lib/types";

type Props = {
  motion: MotionSettings;
  onChange: (m: MotionSettings) => void;
  latest: PageVersion | undefined;
  onApply: () => void;
  generating: boolean;
};

const WEIGHT: Record<string, string> = { let: "Let", mellem: "Mellem", tung: "Tung" };

export function MotionLab({ motion, onChange, latest, onApply, generating }: Props) {
  const [runtime, setRuntime] = useState<string | null>(null);
  const [source, setSource] = useState<"demo" | "page">("demo");
  const [open, setOpen] = useState<MotionId | null>(null);
  const [replay, setReplay] = useState(0);
  const [copied, setCopied] = useState<string | null>(null);
  // Fanen vises kun i browseren (efter projektet er hentet), så window findes her.
  const [reduced] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    loadRuntime().then(setRuntime).catch(() => setRuntime(""));
  }, []);

  const base = source === "page" && latest ? stripMotion(latest.html) : DEMO_HTML;
  const srcDoc = useMemo(() => {
    if (runtime === null) return "";
    return localizeMotion(injectMotion(base, motion, runtime, { preview: true }), window.location.origin);
  }, [base, motion, runtime]);

  const toggle = (id: MotionId) =>
    onChange({
      ...motion,
      effects: motion.effects.includes(id) ? motion.effects.filter((x) => x !== id) : [...motion.effects, id],
    });

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ingen adgang
    }
    setCopied(key);
    setTimeout(() => setCopied(null), 1400);
  };

  const n = motion.effects.length;
  const latestHas = latest ? latest.html.includes("inspo-motion:start") : false;

  return (
    <div className="flex h-full min-h-0">
      <aside className="flex w-[380px] shrink-0 flex-col border-r border-neutral-800 bg-neutral-900">
        <div className="space-y-3 border-b border-neutral-800 p-5">
          <div>
            <h2 className="text-lg font-semibold text-white">Bevægelse</h2>
            <p className="mt-1 text-sm leading-snug text-neutral-400">
              Slå effekter til, og se dem med det samme. Dem, der er slået til, kommer med på din side.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-neutral-400">Styrke</span>
            <div className="flex rounded-lg bg-neutral-800 p-0.5" role="radiogroup" aria-label="Styrke">
              {LEVELS.map((l, i) => (
                <button
                  key={l.label}
                  role="radio"
                  aria-checked={motion.level === i}
                  onClick={() => onChange({ ...motion, level: i })}
                  className={`rounded-md px-2.5 py-1 ${motion.level === i ? "bg-neutral-600 text-white" : "text-neutral-400 hover:text-white"}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => onChange({ ...motion, effects: n ? [] : MOTION_EFFECTS.map((e) => e.id) })}
              className="ml-auto text-xs text-sky-400 hover:text-sky-300"
            >
              {n ? "Slå alle fra" : "Slå alle til"}
            </button>
          </div>
        </div>

        <ul className="flex-1 overflow-y-auto p-3" data-testid="motion-list">
          {MOTION_EFFECTS.map((e) => {
            const isOn = motion.effects.includes(e.id);
            const isOpen = open === e.id;
            return (
              <li key={e.id} className={`mb-1.5 rounded-xl p-3 ring-1 ${isOn ? "bg-sky-500/5 ring-sky-500/40" : "ring-transparent hover:bg-neutral-800/50"}`}>
                <div className="flex items-start gap-3">
                  <button
                    role="switch"
                    aria-checked={isOn}
                    aria-label={e.label}
                    onClick={() => toggle(e.id)}
                    className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition ${isOn ? "bg-sky-500" : "bg-neutral-700"}`}
                  >
                    <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${isOn ? "left-[18px]" : "left-0.5"}`} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-medium text-neutral-100">{e.label}</span>
                      <span className="truncate text-[11px] text-neutral-500">{e.tool}</span>
                      <span
                        className={`ml-auto shrink-0 rounded px-1.5 text-[10px] ${
                          e.weight === "tung" ? "bg-amber-500/15 text-amber-300" : "bg-neutral-800 text-neutral-400"
                        }`}
                        title="Hvor meget den belaster siden"
                      >
                        {WEIGHT[e.weight]}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[13px] leading-snug text-neutral-400">{e.what}</p>
                    <button onClick={() => setOpen(isOpen ? null : e.id)} className="mt-1 text-xs text-neutral-500 hover:text-neutral-200">
                      {isOpen ? "Skjul koden ▴" : "Se koden og lær det ▾"}
                    </button>
                    {isOpen && (
                      <div className="mt-2 space-y-2">
                        <div className="relative">
                          <pre className="overflow-x-auto rounded-lg bg-neutral-950 p-3 font-mono text-[11px] leading-relaxed text-neutral-300">{e.code}</pre>
                          <button
                            onClick={() => copy(e.code, e.id)}
                            className="absolute right-2 top-2 rounded bg-neutral-800 px-2 py-0.5 text-[10px] text-neutral-300 hover:bg-neutral-700"
                          >
                            {copied === e.id ? "Kopieret" : "Kopiér"}
                          </button>
                        </div>
                        <p className="rounded-lg bg-neutral-800/60 p-2.5 text-xs leading-relaxed text-neutral-300">
                          <span className="font-semibold text-white">Øvelse: </span>
                          {e.exercise}
                        </p>
                        <a href={e.learn.url} target="_blank" rel="noreferrer" className="inline-block text-xs text-sky-400 hover:text-sky-300">
                          Lær det: {e.learn.title} →
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="space-y-2 border-t border-neutral-800 p-4">
          <p className="text-xs leading-relaxed text-neutral-500">
            {n === 0
              ? "Ingen effekter valgt. Siden laves uden bevægelse."
              : `${n} effekt${n === 1 ? "" : "er"} valgt. De kommer automatisk med, næste gang Claude laver siden.`}
          </p>
          {latest && (
            <button
              onClick={onApply}
              disabled={generating}
              className="w-full rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-40"
            >
              {n === 0 ? (latestHas ? "Fjern bevægelse fra din side" : "Læg på din side") : "Læg på din nuværende side"}
            </button>
          )}
          {latest && <p className="text-center text-[11px] text-neutral-600">Uden AI. Bliver en ny version, som du kan downloade.</p>}
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col bg-neutral-950">
        <div className="flex items-center gap-2 border-b border-neutral-800 px-4 py-2 text-sm text-neutral-300">
          <div className="flex rounded-lg bg-neutral-800 p-0.5" role="radiogroup" aria-label="Vis på">
            <button
              role="radio"
              aria-checked={source === "demo"}
              onClick={() => setSource("demo")}
              className={`rounded-md px-2.5 py-1 ${source === "demo" ? "bg-neutral-600 text-white" : ""}`}
            >
              Demoside
            </button>
            <button
              role="radio"
              aria-checked={source === "page"}
              onClick={() => setSource("page")}
              disabled={!latest}
              title={latest ? "" : "Lav en side først"}
              className={`rounded-md px-2.5 py-1 disabled:opacity-40 ${source === "page" ? "bg-neutral-600 text-white" : ""}`}
            >
              Din side
            </button>
          </div>
          <button onClick={() => setReplay((r) => r + 1)} className="rounded-lg bg-neutral-800 px-3 py-1 hover:bg-neutral-700">
            ↻ Afspil igen
          </button>
          {reduced && (
            <span className="ml-auto text-xs text-amber-300">
              Din computer beder om mindre bevægelse. Her vises effekterne alligevel, men på siden bliver de slået fra for dig.
            </span>
          )}
        </div>
        <div className="flex-1 p-4">
          {srcDoc && (
            <iframe
              key={`${replay}-${source}`}
              title="Forhåndsvisning af bevægelse"
              srcDoc={srcDoc}
              sandbox="allow-scripts"
              className="h-full w-full rounded-lg bg-white shadow-2xl"
            />
          )}
        </div>
      </section>
    </div>
  );
}
