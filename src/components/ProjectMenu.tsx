"use client";

import { useEffect, useRef, useState } from "react";
import { goalById } from "@/lib/goals";
import type { ProjectSummary } from "@/lib/types";

type Props = {
  current: { id: string; name: string } | null;
  projects: ProjectSummary[];
  onOpen: () => void;
  onSwitch: (id: string) => void;
  onNew: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
};

const ago = (iso: string) => {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (!iso || Number.isNaN(min)) return "";
  if (min < 1) return "lige nu";
  if (min < 60) return `${min} min siden`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} t siden`;
  return new Date(iso).toLocaleDateString("da-DK", { day: "numeric", month: "short" });
};

export function ProjectMenu({ current, projects, onOpen, onSwitch, onNew, onRename, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!current) return null;

  if (editing) {
    return (
      <input
        autoFocus
        defaultValue={current.name}
        aria-label="Projektets navn"
        onBlur={(e) => {
          if (e.target.value.trim()) onRename(e.target.value.trim());
          setEditing(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") setEditing(false);
        }}
        className="w-48 rounded-md bg-neutral-800 px-2 py-1 text-sm text-white"
      />
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => {
          if (!open) onOpen();
          setOpen((v) => !v);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex max-w-[220px] items-center gap-1.5 rounded-md px-2 py-1 text-sm text-neutral-200 hover:bg-neutral-800"
      >
        <span className="truncate font-medium">{current.name}</span>
        <span className="text-neutral-500">▾</span>
      </button>
      {open && (
        <div role="menu" className="absolute left-0 top-full z-40 mt-1 w-80 rounded-xl border border-neutral-800 bg-neutral-900 p-1.5 shadow-2xl">
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onNew();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-sky-300 hover:bg-neutral-800"
          >
            + Nyt projekt
          </button>
          <div className="my-1 border-t border-neutral-800" />
          <div className="max-h-80 overflow-y-auto">
            {projects.map((p) => (
              <button
                key={p.id}
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  if (p.id !== current.id) onSwitch(p.id);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-neutral-800 ${
                  p.id === current.id ? "bg-neutral-800/60" : ""
                }`}
              >
                <span className="flex h-8 w-8 shrink-0 overflow-hidden rounded-md bg-neutral-800 ring-1 ring-white/10">
                  {p.colors.slice(0, 4).map((c) => (
                    <span key={c} className="flex-1" style={{ background: c }} />
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-neutral-100">{p.name}</span>
                  <span className="block truncate text-xs text-neutral-500">
                    {goalById(p.goal).label} · {p.picks} valg · {ago(p.updatedAt)}
                  </span>
                </span>
              </button>
            ))}
          </div>
          <div className="my-1 border-t border-neutral-800" />
          <div className="flex gap-1">
            <button
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setEditing(true);
              }}
              className="flex-1 rounded-lg px-3 py-2 text-left text-sm text-neutral-300 hover:bg-neutral-800"
            >
              Omdøb
            </button>
            <button
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onDelete();
              }}
              className="flex-1 rounded-lg px-3 py-2 text-left text-sm text-red-400 hover:bg-neutral-800"
            >
              Slet projektet
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
