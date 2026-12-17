"use client";

import { useEffect, useMemo, useState } from "react";
import { uid } from "@/lib/client";
import { extractPalette, loadFontPreview, paletteAsCss, readableOn } from "@/lib/palette";
import type { CaptureMeta, Library, Project, SavedColor, SavedFont } from "@/lib/types";

type Props = {
  project: Project;
  library: Library;
  metas: Record<string, CaptureMeta>;
  sourceId: string | null;
  onSourceChange: (id: string) => void;
  onChange: (fn: (p: Project) => Project) => void;
  onLibraryChange: (fn: (l: Library) => Library) => void;
  withUndo: (label: string, apply: () => void) => void;
};

const COLOR_ROLES = ["Baggrund", "Flade", "Tekst", "Accent"];

const sameFont = (a: { family: string; role: string }, b: { family: string; role: string }) =>
  a.family === b.family && a.role === b.role;

/** Grupperer bibliotekets farver og fonte efter den side, de kom fra. */
function bySource(lib: Library) {
  const groups = new Map<string, { colors: SavedColor[]; fonts: SavedFont[] }>();
  const get = (k: string) => {
    let g = groups.get(k);
    if (!g) groups.set(k, (g = { colors: [], fonts: [] }));
    return g;
  };
  lib.colors.forEach((c) => get(c.from || "Ukendt").colors.push(c));
  lib.fonts.forEach((f) => get(f.from || "Ukendt").fonts.push(f));
  return [...groups.entries()];
}

export function PalettePanel({ project, library, metas, sourceId, onSourceChange, onChange, onLibraryChange, withUndo }: Props) {
  const [copied, setCopied] = useState<string | null>(null);
  const boards = project.boards.filter((b) => metas[b.captureId]);
  const source = metas[sourceId ?? ""] ?? metas[boards[0]?.captureId ?? ""];
  const found = useMemo(() => (source ? extractPalette(source) : null), [source]);
  const used = project.palette;
  const groups = useMemo(() => bySource(library), [library]);

  useEffect(() => {
    found?.fonts.forEach((f) => loadFontPreview(f.family));
    library.fonts.forEach((f) => loadFontPreview(f.family));
    used.fonts.forEach((f) => loadFontPreview(f.family));
  }, [found, library.fonts, used.fonts]);

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ingen adgang til udklipsholder
    }
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1400);
  };

  const usesColor = (hex: string) => used.colors.some((c) => c.hex === hex);
  const usesFont = (f: { family: string; role: string }) => used.fonts.some((x) => sameFont(x, f));

  /* Projektets stil */
  const toggleColorInProject = (c: SavedColor) =>
    onChange((p) => ({
      ...p,
      palette: {
        ...p.palette,
        colors: p.palette.colors.some((x) => x.hex === c.hex)
          ? p.palette.colors.filter((x) => x.hex !== c.hex)
          : [...p.palette.colors, c],
      },
    }));
  const toggleFontInProject = (f: SavedFont) =>
    onChange((p) => ({
      ...p,
      palette: {
        ...p.palette,
        fonts: p.palette.fonts.some((x) => sameFont(x, f))
          ? p.palette.fonts.filter((x) => !sameFont(x, f))
          : [...p.palette.fonts.filter((x) => x.role !== f.role), f],
      },
    }));

  /* Gem fra en side: lægges i biblioteket og bruges i projektet */
  const saveColor = (hex: string, role: string) => {
    if (!source) return;
    const existing = library.colors.find((x) => x.hex === hex);
    const item: SavedColor = existing ?? { id: uid(), hex, role, from: source.host };
    if (!existing) onLibraryChange((l) => ({ ...l, colors: [...l.colors, item] }));
    toggleColorInProject(item);
  };
  const saveFont = (f: { family: string; role: string; size: string; weight: string }) => {
    if (!source) return;
    const existing = library.fonts.find((x) => sameFont(x, f));
    const item: SavedFont = existing ?? { id: uid(), ...f, from: source.host };
    if (!existing) onLibraryChange((l) => ({ ...l, fonts: [...l.fonts, item] }));
    toggleFontInProject(item);
  };
  const saveAll = () => {
    if (!found || !source) return;
    const newColors: SavedColor[] = found.colors
      .filter((c) => !library.colors.some((x) => x.hex === c.hex))
      .map((c) => ({ id: uid(), hex: c.hex, role: c.role, from: source.host }));
    const newFonts: SavedFont[] = found.fonts
      .filter((f) => !library.fonts.some((x) => sameFont(x, f)))
      .map((f) => ({ id: uid(), family: f.family, role: f.role, size: f.size, weight: f.weight, from: source.host }));
    onLibraryChange((l) => ({ colors: [...l.colors, ...newColors], fonts: [...l.fonts, ...newFonts] }));
  };

  const applyGroupColors = (colors: SavedColor[]) => onChange((p) => ({ ...p, palette: { ...p.palette, colors } }));
  const applyGroupFonts = (fonts: SavedFont[]) => onChange((p) => ({ ...p, palette: { ...p.palette, fonts } }));
  const deleteFromLibrary = (kind: "colors" | "fonts", id: string) =>
    withUndo(kind === "colors" ? "Farven er slettet fra biblioteket." : "Fonten er slettet fra biblioteket.", () =>
      onLibraryChange((l) => ({ ...l, [kind]: (l[kind] as { id: string }[]).filter((x) => x.id !== id) })),
    );
  const deleteGroup = (host: string) =>
    withUndo(`Alt fra ${host} er slettet fra biblioteket.`, () =>
      onLibraryChange((l) => ({
        colors: l.colors.filter((c) => (c.from || "Ukendt") !== host),
        fonts: l.fonts.filter((f) => (f.from || "Ukendt") !== host),
      })),
    );
  /** Ret en farves rolle – både i projektet og i biblioteket. */
  const setColorRole = (hex: string, role: string) => {
    onChange((p) => ({ ...p, palette: { ...p.palette, colors: p.palette.colors.map((c) => (c.hex === hex ? { ...c, role } : c)) } }));
    onLibraryChange((l) => ({ ...l, colors: l.colors.map((c) => (c.hex === hex ? { ...c, role } : c)) }));
  };

  const fromSiteFonts = found ? found.fonts : [];

  return (
    <div className="flex-1 space-y-6 overflow-y-auto px-5 pb-6">
      {/* 1. Det projektet bruger */}
      <section data-testid="project-style">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Dette projekt bruger</h3>
          {used.colors.length + used.fonts.length > 0 && (
            <button
              onClick={() => copy(paletteAsCss(used.colors, used.fonts), "css")}
              className="text-xs text-sky-400 hover:text-sky-300"
            >
              {copied === "css" ? "Kopieret ✓" : "Kopiér som CSS"}
            </button>
          )}
        </div>
        {used.colors.length + used.fonts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-neutral-700 p-3 text-center text-xs leading-relaxed text-neutral-500">
            Ingen valgt endnu. Uden farver og fonte bruger Claude dem fra dine udklip.
          </p>
        ) : (
          <div className="space-y-2 rounded-xl bg-neutral-950/60 p-2.5 ring-1 ring-neutral-800">
            {used.colors.length > 0 ? (
              <div className="grid grid-cols-4 gap-1.5">
                {used.colors.map((c) => (
                  <div key={c.hex} className="group relative">
                    <div
                      className="flex h-9 items-end justify-center rounded-md pb-0.5 font-mono text-[9px] ring-1 ring-white/10"
                      style={{ background: c.hex, color: readableOn(c.hex) }}
                      title={`${c.hex} fra ${c.from}`}
                    >
                      {c.hex.slice(1)}
                    </div>
                    <button
                      onClick={() => withUndo("Farven er fjernet fra projektet.", () => toggleColorInProject(c))}
                      aria-label={`Fjern ${c.hex} fra projektet`}
                      className="absolute -right-1 -top-1 hidden h-4 w-4 items-center justify-center rounded-full bg-neutral-200 text-[9px] text-neutral-900 group-hover:flex focus:flex"
                    >
                      ✕
                    </button>
                    <select
                      value={c.role}
                      onChange={(e) => setColorRole(c.hex, e.target.value)}
                      aria-label={`Rolle for ${c.hex}`}
                      title="Ret rollen, hvis den er gættet forkert"
                      className="mt-1 w-full cursor-pointer appearance-none rounded bg-transparent text-center text-[10px] text-neutral-400 hover:bg-neutral-800 hover:text-white"
                    >
                      {COLOR_ROLES.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-neutral-500">Farver: fra udklippene</p>
            )}
            {used.fonts.length > 0 ? (
              used.fonts.map((f) => (
                <div key={f.role + f.family} className="group flex items-baseline gap-2">
                  <span className="truncate text-base text-neutral-100" style={{ fontFamily: `"${f.family}", sans-serif` }}>
                    {f.family}
                  </span>
                  <span className="shrink-0 text-xs text-neutral-500">
                    {f.role} · {f.from}
                  </span>
                  <button
                    onClick={() => withUndo("Fonten er fjernet fra projektet.", () => toggleFontInProject(f))}
                    className="ml-auto text-xs text-neutral-600 opacity-0 hover:text-red-400 group-hover:opacity-100 focus:opacity-100"
                    aria-label={`Fjern ${f.family} fra projektet`}
                  >
                    ✕
                  </button>
                </div>
              ))
            ) : (
              <p className="text-xs text-neutral-500">Fonte: fra udklippene</p>
            )}
          </div>
        )}
      </section>

      {/* 2. Fra en side på lærredet */}
      {source && found && (
        <section className="border-t border-neutral-800 pt-5" data-testid="from-site">
          <div className="mb-3 flex items-center gap-2">
            <span className="text-sm text-neutral-400">Fra</span>
            <select
              value={source.id}
              onChange={(e) => onSourceChange(e.target.value)}
              aria-label="Vælg side"
              className="min-w-0 flex-1 truncate rounded-md bg-neutral-800 px-2 py-1 text-sm text-neutral-100"
            >
              {boards.map((b) => (
                <option key={b.captureId} value={b.captureId}>
                  {metas[b.captureId].host}
                </option>
              ))}
            </select>
            <button
              onClick={saveAll}
              title="Læg alle sidens farver og fonte i biblioteket"
              className="shrink-0 rounded-md bg-neutral-800 px-2.5 py-1 text-xs text-neutral-200 hover:bg-neutral-700"
            >
              Gem alle
            </button>
          </div>

          <p className="mb-2 text-xs text-neutral-500">Klik for at bruge i projektet. Den gemmes også i dit bibliotek.</p>
          <div className="grid grid-cols-5 gap-2">
            {found.colors.map((c) => {
              const on = usesColor(c.hex);
              return (
                <div key={c.hex} className="group relative">
                  <button
                    onClick={() => saveColor(c.hex, c.role)}
                    aria-pressed={on}
                    title={`${c.role} · ${c.hex}`}
                    className={`flex aspect-square w-full items-center justify-center rounded-lg text-sm font-bold ring-1 transition hover:scale-105 ${
                      on ? "ring-2 ring-emerald-400 ring-offset-2 ring-offset-neutral-900" : "ring-white/10"
                    }`}
                    style={{ background: c.hex, color: readableOn(c.hex) }}
                  >
                    {on ? "✓" : <span className="opacity-0 group-hover:opacity-100">+</span>}
                  </button>
                  <button
                    onClick={() => copy(c.hex, c.hex)}
                    title="Kopiér farvekoden"
                    className="mt-1 block w-full text-center font-mono text-[10px] text-neutral-500 hover:text-neutral-200"
                  >
                    {copied === c.hex ? "kopieret" : c.hex.slice(1)}
                  </button>
                  <div className="text-center text-[10px] text-neutral-600">{c.role}</div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 space-y-2">
            {fromSiteFonts.map((f) => {
              const on = usesFont(f);
              return (
                <button
                  key={f.role + f.family}
                  onClick={() => saveFont(f)}
                  aria-pressed={on}
                  className={`flex w-full items-center gap-3 rounded-lg p-3 text-left ring-1 transition ${
                    on ? "bg-emerald-400/10 ring-emerald-400" : "bg-neutral-950/60 ring-neutral-800 hover:ring-neutral-600"
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xl text-white" style={{ fontFamily: f.stack, fontWeight: Number(f.weight) || 400 }}>
                      {f.family}
                    </span>
                    <span className="mt-0.5 block text-xs text-neutral-500">
                      {f.role} · {Math.round(parseFloat(f.size))}px · vægt {f.weight}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                      on ? "bg-emerald-400 text-emerald-950" : "bg-neutral-800 text-neutral-300"
                    }`}
                  >
                    {on ? "✓ Bruges" : "+ Brug"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Biblioteket – på tværs af projekter */}
      <section className="border-t border-neutral-800 pt-5" data-testid="library">
        <h3 className="text-sm font-semibold text-white">Dit bibliotek</h3>
        <p className="mb-3 mt-1 text-xs leading-relaxed text-neutral-500">
          Gemt fra alle dine projekter. Tag fx fontene fra én side og farverne fra en anden.
        </p>
        {groups.length === 0 ? (
          <p className="rounded-xl border border-dashed border-neutral-700 p-3 text-center text-xs text-neutral-500">
            Tomt. Det, du gemmer fra en side, havner her.
          </p>
        ) : (
          <ul className="space-y-3">
            {groups.map(([host, g]) => (
              <li key={host} className="rounded-xl bg-neutral-950/60 p-2.5 ring-1 ring-neutral-800" data-host={host}>
                <div className="mb-2 flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-200">{host}</span>
                  <button
                    onClick={() => deleteGroup(host)}
                    className="text-xs text-neutral-600 hover:text-red-400"
                    title="Slet alt fra denne side i biblioteket"
                  >
                    Slet
                  </button>
                </div>
                {g.colors.length > 0 && (
                  <div className="flex items-center gap-2">
                    <div className="flex flex-1 flex-wrap gap-1">
                      {g.colors.map((c) => {
                        const on = usesColor(c.hex);
                        return (
                          <span key={c.id} className="group relative">
                            <button
                              onClick={() => toggleColorInProject(c)}
                              aria-pressed={on}
                              title={`${c.role} · ${c.hex} – klik for at ${on ? "fjerne fra" : "bruge i"} projektet`}
                              className={`block h-7 w-7 rounded-md ring-1 ${on ? "ring-2 ring-emerald-400" : "ring-white/10"}`}
                              style={{ background: c.hex }}
                            />
                            <button
                              onClick={() => deleteFromLibrary("colors", c.id)}
                              aria-label={`Slet ${c.hex} fra biblioteket`}
                              title="Slet fra biblioteket"
                              className="absolute -right-1 -top-1 hidden h-3.5 w-3.5 items-center justify-center rounded-full bg-neutral-200 text-[8px] text-neutral-900 group-hover:flex"
                            >
                              ✕
                            </button>
                          </span>
                        );
                      })}
                    </div>
                    <button
                      onClick={() => applyGroupColors(g.colors)}
                      className="shrink-0 rounded-md bg-neutral-800 px-2 py-1 text-xs text-neutral-200 hover:bg-neutral-700"
                    >
                      Brug farverne
                    </button>
                  </div>
                )}
                {g.fonts.length > 0 && (
                  <div className="mt-2 flex items-start gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      {g.fonts.map((f) => {
                        const on = usesFont(f);
                        return (
                          <div key={f.id} className="group flex items-center gap-1.5">
                            <button
                              onClick={() => toggleFontInProject(f)}
                              aria-pressed={on}
                              className={`min-w-0 truncate text-left text-sm ${on ? "text-emerald-300" : "text-neutral-300 hover:text-white"}`}
                              style={{ fontFamily: `"${f.family}", sans-serif` }}
                              title={`${f.role} – klik for at ${on ? "fjerne fra" : "bruge i"} projektet`}
                            >
                              {on ? "✓ " : ""}
                              {f.family}
                            </button>
                            <span className="shrink-0 text-[10px] text-neutral-600">{f.role}</span>
                            <button
                              onClick={() => deleteFromLibrary("fonts", f.id)}
                              aria-label={`Slet ${f.family} fra biblioteket`}
                              className="text-[10px] text-neutral-600 opacity-0 hover:text-red-400 group-hover:opacity-100 focus:opacity-100"
                            >
                              ✕
                            </button>
                          </div>
                        );
                      })}
                    </div>
                    <button
                      onClick={() => applyGroupFonts(g.fonts)}
                      className="shrink-0 rounded-md bg-neutral-800 px-2 py-1 text-xs text-neutral-200 hover:bg-neutral-700"
                    >
                      Brug fontene
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
