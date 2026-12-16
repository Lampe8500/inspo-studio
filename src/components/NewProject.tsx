"use client";

import { useEffect, useMemo, useState } from "react";
import { GOALS, goalById } from "@/lib/goals";
import { loadFontPreview } from "@/lib/palette";
import type { GoalId, Library, Palette } from "@/lib/types";

export type NewProjectInput = { name: string; goal: GoalId; brief: string; links: string; palette: Palette };

type Props = {
  library: Library;
  /** Vises som dialog oven på et åbent projekt (kan lukkes) eller som startskærm */
  asDialog: boolean;
  onCancel: () => void;
  onCreate: (input: NewProjectInput) => void;
};

const hosts = (items: { from: string }[]) => [...new Set(items.map((x) => x.from || "Ukendt"))];

export function NewProject({ library, asDialog, onCancel, onCreate }: Props) {
  const [goal, setGoal] = useState<GoalId>("landing");
  const [name, setName] = useState("");
  const [brief, setBrief] = useState("");
  const [links, setLinks] = useState("");
  const [colorsFrom, setColorsFrom] = useState("");
  const [fontsFrom, setFontsFrom] = useState("");
  const g = goalById(goal);
  const colorHosts = useMemo(() => hosts(library.colors), [library.colors]);
  const fontHosts = useMemo(() => hosts(library.fonts), [library.fonts]);
  const chosenColors = library.colors.filter((c) => (c.from || "Ukendt") === colorsFrom);
  const chosenFonts = library.fonts.filter((f) => (f.from || "Ukendt") === fontsFrom);

  useEffect(() => {
    chosenFonts.forEach((f) => loadFontPreview(f.family));
  }, [chosenFonts]);

  useEffect(() => {
    if (!asDialog) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [asDialog, onCancel]);

  const submit = () =>
    onCreate({
      name: name.trim() || g.label,
      goal,
      brief,
      links,
      palette: { colors: chosenColors, fonts: chosenFonts },
    });

  const hasLibrary = colorHosts.length + fontHosts.length > 0;
  const canGenerateDirectly = !links.trim() && chosenColors.length + chosenFonts.length > 0;

  return (
    <div
      className={`absolute inset-0 z-30 flex items-start justify-center overflow-y-auto p-6 ${asDialog ? "bg-black/60 backdrop-blur-sm" : ""}`}
      onMouseDown={(e) => asDialog && e.target === e.currentTarget && onCancel()}
    >
      <form
        role={asDialog ? "dialog" : undefined}
        aria-modal={asDialog || undefined}
        aria-labelledby="np-title"
        className="my-auto w-full max-w-2xl rounded-2xl border border-neutral-800 bg-neutral-900 p-7 shadow-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 id="np-title" className="text-2xl font-semibold text-white">
              {asDialog ? "Nyt projekt" : "Hvad vil du lave?"}
            </h1>
            <p className="mt-1 text-sm text-neutral-400">Vælg en type side. Så ved Claude, hvilke dele siden normalt har.</p>
          </div>
          {asDialog && (
            <button type="button" onClick={onCancel} aria-label="Luk" className="text-neutral-500 hover:text-white">
              ✕
            </button>
          )}
        </div>

        <fieldset className="mt-5">
          <legend className="sr-only">Type side</legend>
          <div className="grid grid-cols-3 gap-2">
            {GOALS.map((x) => (
              <label
                key={x.id}
                className={`cursor-pointer rounded-xl p-3 ring-1 transition ${
                  goal === x.id ? "bg-sky-500/10 ring-2 ring-sky-400" : "bg-neutral-950/50 ring-neutral-800 hover:ring-neutral-600"
                }`}
              >
                <input type="radio" name="goal" value={x.id} checked={goal === x.id} onChange={() => setGoal(x.id)} className="sr-only" />
                <span className="block text-sm font-medium text-white">{x.label}</span>
                <span className="mt-0.5 block text-xs leading-snug text-neutral-500">{x.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-5 grid grid-cols-[1fr_2fr] gap-3">
          <label className="block">
            <span className="text-sm font-medium text-neutral-200">Navn</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={g.label}
              className="mt-1.5 w-full rounded-lg bg-neutral-800 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-neutral-200">Hvad skal siden bruges til?</span>
            <input
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder={`Fx ${g.example.charAt(0).toLowerCase()}${g.example.slice(1)}`}
              className="mt-1.5 w-full rounded-lg bg-neutral-800 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500"
            />
          </label>
        </div>

        {hasLibrary && (
          <div className="mt-5 rounded-xl bg-neutral-950/50 p-4 ring-1 ring-neutral-800">
            <p className="text-sm font-medium text-neutral-200">Stil fra dit bibliotek</p>
            <p className="mt-0.5 text-xs text-neutral-500">Valgfrit. Du kan blande, fx fonte fra én side og farver fra en anden.</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="block text-xs text-neutral-400">
                Farver fra
                <select
                  value={colorsFrom}
                  onChange={(e) => setColorsFrom(e.target.value)}
                  className="mt-1 w-full rounded-md bg-neutral-800 px-2 py-1.5 text-sm text-neutral-100"
                >
                  <option value="">Ingen – tag dem fra udklippene</option>
                  {colorHosts.map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </select>
                <span className="mt-2 flex h-6 overflow-hidden rounded">
                  {chosenColors.map((c) => (
                    <span key={c.id} className="flex-1" style={{ background: c.hex }} />
                  ))}
                </span>
              </label>
              <label className="block text-xs text-neutral-400">
                Fonte fra
                <select
                  value={fontsFrom}
                  onChange={(e) => setFontsFrom(e.target.value)}
                  className="mt-1 w-full rounded-md bg-neutral-800 px-2 py-1.5 text-sm text-neutral-100"
                >
                  <option value="">Ingen – tag dem fra udklippene</option>
                  {fontHosts.map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </select>
                <span className="mt-2 block h-6 truncate text-base text-neutral-100">
                  {chosenFonts.map((f) => (
                    <span key={f.id} className="mr-3" style={{ fontFamily: `"${f.family}", sans-serif` }}>
                      {f.family}
                    </span>
                  ))}
                </span>
              </label>
            </div>
          </div>
        )}

        <label className="mt-5 block">
          <span className="text-sm font-medium text-neutral-200">Sider, du er inspireret af</span>
          <span className="ml-2 text-xs text-neutral-500">{hasLibrary ? "valgfrit · " : ""}ét link pr. linje</span>
          <textarea
            value={links}
            onChange={(e) => setLinks(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
            }}
            rows={3}
            autoFocus={!asDialog}
            placeholder={"stripe.com\nlinear.app\napple.com/dk"}
            className="mt-1.5 w-full resize-none rounded-lg bg-neutral-800 px-3.5 py-3 font-mono text-sm text-neutral-100 placeholder:text-neutral-600"
          />
        </label>

        <button
          disabled={!links.trim() && !canGenerateDirectly}
          className="mt-4 w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-white hover:bg-sky-400 disabled:bg-neutral-800 disabled:text-neutral-500"
        >
          {links.trim() ? "Start og hent siderne" : canGenerateDirectly ? "Start projektet" : "Indsæt mindst ét link"}
        </button>
        {canGenerateDirectly && (
          <p className="mt-2 text-center text-xs text-neutral-500">
            Uden links kan du lave siden direkte ud fra typen og stilen.
          </p>
        )}
      </form>
    </div>
  );
}
