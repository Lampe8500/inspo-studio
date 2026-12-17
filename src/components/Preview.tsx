"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildReactFiles, downloadBlob, extractTokens, slug, zip } from "@/lib/export";
import { localizeMotion } from "@/lib/motion";
import { blockElements, describeBlock, pickerScript } from "@/lib/sections";
import type { PageVersion, Palette } from "@/lib/types";

type Props = {
  versions: PageVersion[];
  currentId: string | null;
  onSelect: (id: string) => void;
  generating: boolean;
  streamText: string;
  error: string | null;
  onRefine: (instruction: string, section?: { index: number; html: string }) => void;
  onStop: () => void;
  canGenerate: boolean;
  onGenerate: () => void;
  projectName: string;
  palette: Palette;
  onDeleteVersion: (id: string) => void;
};

/** Lægger sektion-vælgeren ind lige før </body>. */
const withPicker = (html: string) => {
  const i = html.toLowerCase().lastIndexOf("</body>");
  return i < 0 ? html + pickerScript() : html.slice(0, i) + pickerScript() + html.slice(i);
};

export function Preview({
  versions,
  currentId,
  onSelect,
  generating,
  streamText,
  error,
  onRefine,
  onStop,
  canGenerate,
  onGenerate,
  projectName,
  palette,
  onDeleteVersion,
}: Props) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [showCode, setShowCode] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [picking, setPicking] = useState(false);
  const [section, setSection] = useState<{ index: number; label: string; html: string } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const current = versions.find((v) => v.id === currentId) ?? versions[versions.length - 1];

  const srcDoc = useMemo(
    () => (current ? withPicker(localizeMotion(current.html, typeof window === "undefined" ? "" : window.location.origin)) : ""),
    [current],
  );

  // Ny version: glem den valgte sektion.
  const [shownId, setShownId] = useState(current?.id);
  if (shownId !== current?.id) {
    setShownId(current?.id);
    setSection(null);
    setPicking(false);
  }

  // Fortæl iframen, om vi vælger sektion, og hvilken der er valgt.
  const sendPickState = () =>
    frameRef.current?.contentWindow?.postMessage({ type: "inspo-pick", on: picking, mark: section?.index }, "*");
  useEffect(() => {
    frameRef.current?.contentWindow?.postMessage({ type: "inspo-pick", on: picking, mark: section?.index }, "*");
  }, [picking, section]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow || e.data?.type !== "inspo-section" || !current) return;
      const doc = new DOMParser().parseFromString(current.html, "text/html");
      const el = blockElements(doc)[e.data.index as number];
      if (!el) return;
      setSection({ index: e.data.index, label: describeBlock(el, e.data.index), html: el.outerHTML });
      setPicking(false);
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [current]);

  useEffect(() => {
    if (!exportOpen) return;
    const close = () => setExportOpen(false);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [exportOpen]);

  const name = slug(projectName);
  const exports = current
    ? [
        {
          label: "HTML-fil",
          hint: "Én fil, der virker alene",
          run: () => downloadBlob(new Blob([current.html], { type: "text/html" }), `${name}.html`),
        },
        {
          label: "Next.js-projekt (.zip)",
          hint: "Sider, komponenter, CSS og tokens",
          run: () => downloadBlob(zip(buildReactFiles(current.html, palette, projectName)), `${name}-nextjs.zip`),
        },
        {
          label: "Designtokens (JSON)",
          hint: "W3C-format til Figma Tokens m.fl.",
          run: () =>
            downloadBlob(new Blob([extractTokens(current.html, palette).json], { type: "application/json" }), `${name}-tokens.json`),
        },
        {
          label: "CSS-variabler + Tailwind-tema",
          hint: ":root og @theme",
          run: () => {
            const t = extractTokens(current.html, palette);
            downloadBlob(new Blob([t.css + "\n" + t.theme], { type: "text/css" }), `${name}-tokens.css`);
          },
        },
      ]
    : [];

  const openTab = () => {
    if (!current) return;
    // Siden åbnes i en sandkasse-iframe, så dens scripts ikke kører med appens rettigheder.
    const esc = current.html.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    const wrapper =
      '<!doctype html><meta charset="utf-8"><title>Inspo Studio – forhåndsvisning</title>' +
      '<style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%}</style>' +
      `<iframe sandbox="allow-scripts" srcdoc="${esc}"></iframe>`;
    const url = URL.createObjectURL(new Blob([wrapper], { type: "text/html" }));
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const idx = current ? versions.indexOf(current) : -1;

  return (
    <div className="flex h-full flex-col bg-neutral-950">
      <div className={`${versions.length === 0 ? "hidden" : "flex"} flex-wrap items-center gap-2 border-b border-neutral-800 px-4 py-2 text-sm text-neutral-300`}>
        <select value={current?.id} onChange={(e) => onSelect(e.target.value)} aria-label="Version" className="max-w-[260px] rounded bg-neutral-800 px-2 py-1">
          {versions.map((v, i) => (
            <option key={v.id} value={v.id}>
              Version {i + 1}
              {v.instruction ? ` – ${v.instruction.slice(0, 40)}` : ""}
            </option>
          ))}
        </select>
        {current && versions.length > 1 && (
          <button
            onClick={() => onDeleteVersion(current.id)}
            title="Slet denne version"
            aria-label={`Slet version ${idx + 1}`}
            className="rounded px-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-red-400"
          >
            ✕
          </button>
        )}
        <div className="flex rounded bg-neutral-800 p-0.5">
          {(["desktop", "mobile"] as const).map((d) => (
            <button key={d} onClick={() => setDevice(d)} className={`rounded px-2 py-0.5 ${device === d ? "bg-neutral-600 text-white" : ""}`}>
              {d === "desktop" ? "Desktop" : "Mobil"}
            </button>
          ))}
        </div>
        <div className="ml-auto flex gap-2">
          <button onClick={openTab} disabled={!current} className="rounded bg-neutral-800 px-3 py-1 hover:bg-neutral-700 disabled:opacity-40">
            Åbn i ny fane
          </button>
          <div className="relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setExportOpen((v) => !v);
              }}
              disabled={!current}
              aria-haspopup="menu"
              aria-expanded={exportOpen}
              className="rounded bg-neutral-100 px-3 py-1 font-medium text-neutral-900 hover:bg-white disabled:opacity-40"
            >
              Eksportér ▾
            </button>
            {exportOpen && (
              <div role="menu" className="absolute right-0 top-full z-30 mt-1 w-72 rounded-xl border border-neutral-800 bg-neutral-900 p-1.5 shadow-2xl">
                {exports.map((x) => (
                  <button
                    key={x.label}
                    role="menuitem"
                    onClick={() => {
                      x.run();
                      setExportOpen(false);
                    }}
                    className="block w-full rounded-lg px-3 py-2 text-left hover:bg-neutral-800"
                  >
                    <span className="block text-sm text-neutral-100">{x.label}</span>
                    <span className="block text-xs text-neutral-500">{x.hint}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden">
        {generating ? (
          <div className="flex h-full flex-col items-center justify-center gap-5 px-6 text-center">
            <span className="h-10 w-10 animate-spin rounded-full border-[3px] border-sky-400 border-t-transparent" />
            <div>
              <p className="text-lg font-medium text-white">
                {streamText.length === 0 ? "Claude kigger på dine valg …" : "Claude bygger din side …"}
              </p>
              <p className="mt-1 text-sm text-neutral-400">
                {streamText.length === 0
                  ? "Først samles farver, skrifttyper og afstande til ét design."
                  : "Det tager typisk 1-3 minutter. Du kan godt kigge på lærredet imens."}
              </p>
            </div>
            <div className="flex gap-2 text-sm">
              <button onClick={onStop} className="rounded-lg bg-neutral-800 px-3 py-1.5 text-neutral-200 hover:bg-neutral-700">
                Stop
              </button>
              {streamText.length > 0 && (
                <button onClick={() => setShowCode((v) => !v)} className="rounded-lg px-3 py-1.5 text-neutral-500 hover:text-neutral-200">
                  {showCode ? "Skjul koden" : "Vis koden"}
                </button>
              )}
            </div>
            {showCode && (
              <pre className="max-h-64 w-full max-w-3xl overflow-hidden whitespace-pre-wrap rounded-lg bg-neutral-900 p-4 text-left font-mono text-[11px] leading-relaxed text-neutral-500">
                {streamText.slice(-3000)}
              </pre>
            )}
          </div>
        ) : current ? (
          <div className="flex h-full justify-center overflow-auto bg-neutral-900 p-4">
            <iframe
              ref={frameRef}
              key={current.id}
              title="Forhåndsvisning af den genererede side"
              srcDoc={srcDoc}
              sandbox="allow-scripts"
              onLoad={sendPickState}
              className={`h-full rounded bg-white shadow-2xl ${picking ? "ring-4 ring-sky-500" : ""}`}
              style={{ width: device === "desktop" ? "100%" : 390, maxWidth: 1440 }}
            />
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <p className="text-lg font-medium text-white">Du har ikke lavet en side endnu</p>
            <p className="max-w-sm text-sm text-neutral-400">
              {canGenerate
                ? "Tryk på knappen, så laver Claude siden ud fra dine valg og din stil."
                : "Gå tilbage til lærredet og klik på de dele af siderne, du kan lide, eller vælg farver og fonte."}
            </p>
            {canGenerate && (
              <button onClick={onGenerate} className="rounded-xl bg-sky-500 px-5 py-2.5 font-semibold text-white hover:bg-sky-400">
                Lav siden
              </button>
            )}
          </div>
        )}
        {picking && !generating && (
          <div className="absolute left-1/2 top-6 -translate-x-1/2 rounded-full bg-sky-500 px-4 py-1.5 text-sm font-medium text-white shadow-lg">
            Klik på den sektion, du vil rette ·{" "}
            <button onClick={() => setPicking(false)} className="underline">
              Annullér
            </button>
          </div>
        )}
        {error && (
          <div className="absolute left-1/2 top-4 max-w-lg -translate-x-1/2 rounded-lg bg-red-950 px-4 py-3 text-sm text-red-200 shadow-lg ring-1 ring-red-800">
            {error}
          </div>
        )}
      </div>

      <form
        className={`${versions.length === 0 ? "hidden" : "flex"} items-center gap-2 border-t border-neutral-800 p-3`}
        onSubmit={(e) => {
          e.preventDefault();
          if (!instruction.trim()) return;
          onRefine(instruction, section ? { index: section.index, html: section.html } : undefined);
          setInstruction("");
        }}
      >
        {section ? (
          <span className="flex max-w-[260px] shrink-0 items-center gap-1.5 rounded-lg bg-emerald-400/15 px-2.5 py-2 text-xs text-emerald-200 ring-1 ring-emerald-400/40">
            <span className="truncate">Kun: {section.label}</span>
            <button type="button" onClick={() => setSection(null)} aria-label="Ret hele siden i stedet" className="hover:text-white">
              ✕
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setPicking((v) => !v)}
            disabled={!current || generating}
            title="Vælg én sektion, så rettes kun den"
            className={`shrink-0 rounded-lg px-3 py-2 text-sm ${picking ? "bg-sky-500 text-white" : "bg-neutral-800 text-neutral-200 hover:bg-neutral-700"} disabled:opacity-40`}
          >
            ⌖ Vælg sektion
          </button>
        )}
        <input
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          disabled={!current || generating}
          aria-label="Hvad skal ændres?"
          placeholder={section ? `Hvad skal ændres i “${section.label}”?` : "Skriv hvad der skal ændres, fx “gør overskriften større og knapperne grønne”"}
          className="min-w-0 flex-1 rounded-lg bg-neutral-800 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 disabled:opacity-50"
        />
        <button
          disabled={!current || generating || !instruction.trim()}
          className="shrink-0 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-40"
        >
          {section ? "Ret sektionen" : "Ret siden"}
        </button>
      </form>
    </div>
  );
}
