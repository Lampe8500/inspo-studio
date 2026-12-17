"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, type CanvasHandle } from "./Canvas";
import { Moodboard } from "./Moodboard";
import { Preview } from "./Preview";
import { MotionLab } from "./MotionLab";
import { NewProject, type NewProjectInput } from "./NewProject";
import { ProjectMenu } from "./ProjectMenu";
import { Tour, tourSeen } from "./Tour";
import { cleanHtml, cleanSection, cropToBase64, defaultPickRole, uid } from "@/lib/client";
import { injectMotion, loadRuntime, stripMotion } from "@/lib/motion";
import { replaceBlock } from "@/lib/sections";
import type {
  CaptureMeta,
  CapturedElement,
  GenerateEvent,
  GenerateRequest,
  Library,
  Project,
  ProjectSummary,
} from "@/lib/types";

const LAST_PROJECT = "inspo-last-project";

/** Gemmer en værdi lidt forsinket og kan tvinges til at gemme med det samme (fx før projektskift). */
function useAutosave<T>(value: T | null, save: (v: T) => Promise<unknown>) {
  const pending = useRef<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skip = useRef(true);
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const v = pending.current;
    pending.current = null;
    if (v) await saveRef.current(v).catch(() => {});
  }, []);

  useEffect(() => {
    if (value === null) return;
    // Første værdi efter indlæsning er den, vi lige har hentet – den skal ikke gemmes igen.
    if (skip.current) {
      skip.current = false;
      return;
    }
    pending.current = value;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 500);
  }, [value, flush]);

  useEffect(() => {
    const onLeave = () => void flush();
    window.addEventListener("pagehide", onLeave);
    return () => window.removeEventListener("pagehide", onLeave);
  }, [flush]);

  /** Kald før value skiftes til noget, der er hentet udefra. */
  const skipNext = useCallback(() => {
    skip.current = true;
  }, []);
  return { flush, skipNext };
}

const putJson = (url: string, data: unknown) =>
  fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    keepalive: JSON.stringify(data).length < 60000,
  });

const BOARD_GAP = 240;

export function Studio() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [project, setProjectState] = useState<Project | null>(null);
  const [library, setLibrary] = useState<Library | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [metas, setMetas] = useState<Record<string, CaptureMeta>>({});
  const [loadingUrls, setLoadingUrls] = useState<string[]>([]);
  const [url, setUrl] = useState("");
  const [toasts, setToasts] = useState<{ id: string; text: string; undo?: () => void }[]>([]);
  const [tab, setTab] = useState<"canvas" | "preview" | "motion">("canvas");
  const [generating, setGenerating] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [genError, setGenError] = useState<string | null>(null);
  const [currentVersion, setCurrentVersion] = useState<string | null>(null);
  const [sideTab, setSideTab] = useState<"picks" | "palette">("picks");
  const [paletteSource, setPaletteSource] = useState<string | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const canvasRef = useRef<CanvasHandle>(null);
  const abortRef = useRef<AbortController | null>(null);

  const projectSave = useAutosave(project, (p) => putJson(`/api/projects/${p.id}`, p));
  const librarySave = useAutosave(library, (l) => putJson("/api/library", l));

  /** Alle ændringer går gennem denne. Projektet findes altid, når UI'et kalder den. */
  const setProject = useCallback((fn: (p: Project) => Project) => {
    setProjectState((p) => (p ? fn(p) : p));
  }, []);

  const toast = useCallback((text: string, undo?: () => void) => {
    const id = uid();
    setToasts((t) => [...t.filter((x) => !(undo && x.undo)), { id, text, undo }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), undo ? 8000 : 7000);
  }, []);

  // Seneste projekt og bibliotek, så "Fortryd" kan gå tilbage til tilstanden før en sletning.
  const projectRef = useRef<Project | null>(null);
  const libraryRef = useRef<Library | null>(null);
  useEffect(() => {
    projectRef.current = project;
    libraryRef.current = library;
  });

  /** Udfør en sletning og vis "Fortryd". */
  const withUndo = useCallback(
    (label: string, apply: () => void) => {
      const p = projectRef.current;
      const l = libraryRef.current;
      apply();
      toast(label, () => {
        setProjectState((cur) => (cur && p && cur.id === p.id ? p : cur));
        setLibrary(l);
      });
    },
    [toast],
  );

  const refreshProjects = useCallback(async () => {
    const list = (await fetch("/api/projects").then((r) => r.json())) as ProjectSummary[];
    setProjects(list);
    return list;
  }, []);

  const loadMetas = useCallback(async (ids: string[], known: Record<string, CaptureMeta>) => {
    const missing = ids.filter((id) => !known[id]);
    const entries = await Promise.all(
      missing.map(async (id) => {
        const r = await fetch(`/api/captures/${id}`);
        return r.ok ? ((await r.json()) as CaptureMeta) : null;
      }),
    );
    const m = { ...known };
    for (const e of entries) if (e) m[e.id] = e;
    return m;
  }, []);

  const showProject = useCallback(
    (p: Project | null, m: Record<string, CaptureMeta>) => {
      projectSave.skipNext();
      setMetas(m);
      setProjectState(
        p && {
          ...p,
          boards: p.boards.filter((b) => m[b.captureId]),
          picks: p.picks.filter((x) => m[x.captureId]),
        },
      );
      setCurrentVersion(null);
      setGenError(null);
      setStreamText("");
      setTab("canvas");
      setSideTab("picks");
      setPaletteSource(null);
      try {
        if (p) localStorage.setItem(LAST_PROJECT, p.id);
      } catch {
        // privat tilstand
      }
      setTimeout(() => canvasRef.current?.fit(), 50);
    },
    [projectSave],
  );

  const openProject = useCallback(
    async (id: string) => {
      await projectSave.flush();
      const r = await fetch(`/api/projects/${id}`);
      if (!r.ok) return false;
      const p = (await r.json()) as Project;
      showProject(p, await loadMetas(p.boards.map((b) => b.captureId), metas));
      return true;
    },
    [projectSave, showProject, loadMetas, metas],
  );

  // Første indlæsning: bibliotek, projektliste og det sidst åbne projekt.
  useEffect(() => {
    (async () => {
      const [lib, list] = await Promise.all([
        fetch("/api/library").then((r) => r.json() as Promise<Library>),
        fetch("/api/projects").then((r) => r.json() as Promise<ProjectSummary[]>),
      ]);
      librarySave.skipNext();
      setLibrary(lib);
      setProjects(list);
      let last: string | null = null;
      try {
        last = localStorage.getItem(LAST_PROJECT);
      } catch {
        // ingen localStorage
      }
      const id = list.find((p) => p.id === last)?.id ?? list[0]?.id;
      if (id) {
        const r = await fetch(`/api/projects/${id}`);
        if (r.ok) {
          const p = (await r.json()) as Project;
          showProject(p, await loadMetas(p.boards.map((b) => b.captureId), {}));
        }
      }
    })()
      .catch(() => toast("Kunne ikke indlæse dine projekter."))
      .finally(() => setLoaded(true));
    // Kun ved første indlæsning.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasBoards = (project?.boards.length ?? 0) > 0;
  useEffect(() => {
    if (!loaded || !hasBoards || tourSeen()) return;
    const t = setTimeout(() => setTourOpen(true), 900);
    return () => clearTimeout(t);
  }, [loaded, hasBoards]);

  const update = setProject;
  const updateLibrary = useCallback((fn: (l: Library) => Library) => setLibrary((l) => (l ? fn(l) : l)), []);

  const addOne = async (target: string) => {
    setLoadingUrls((l) => [...l, target]);
    try {
      const r = await fetch("/api/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target }),
      });
      const data = await r.json().catch(() => ({ error: `Fejl ${r.status}` }));
      if (!r.ok) throw new Error(data.error || "Ukendt fejl");
      const meta = data as CaptureMeta;
      setMetas((m) => ({ ...m, [meta.id]: meta }));
      setProject((p) => {
        const right = p.boards.reduce((acc, b) => Math.max(acc, b.x + 1440 + BOARD_GAP), 0);
        return { ...p, boards: [...p.boards, { captureId: meta.id, x: right, y: 0 }] };
      });
      setTimeout(() => canvasRef.current?.fit(), 50);
    } catch (err) {
      toast(`${target}: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoadingUrls((l) => l.filter((x) => x !== target));
    }
  };

  /** Tager ét eller flere links (adskilt af mellemrum, komma eller linjeskift). */
  const addSites = (raw: string) => {
    const links = [...new Set(raw.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean))];
    if (links.length === 0) return;
    setUrl("");
    setTab("canvas");
    links.forEach((l) => void addOne(l));
  };

  const createProject = async (input: NewProjectInput) => {
    await projectSave.flush();
    const r = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: input.name, goal: input.goal, brief: input.brief, palette: input.palette }),
    });
    if (!r.ok) return toast("Kunne ikke oprette projektet.");
    const p = (await r.json()) as Project;
    setShowNew(false);
    showProject(p, metas);
    void refreshProjects();
    if (input.links.trim()) addSites(input.links);
    else setSideTab("palette");
  };

  const deleteCurrent = async () => {
    if (!project) return;
    const snapshot = project;
    await projectSave.flush();
    projectSave.skipNext();
    await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
    const list = (await refreshProjects()).filter((x) => x.id !== project.id);
    if (list[0]) await openProject(list[0].id);
    else showProject(null, metas);
    toast(`Projektet “${snapshot.name}” er slettet.`, async () => {
      await putJson(`/api/projects/${snapshot.id}`, snapshot);
      await refreshProjects();
      await openProject(snapshot.id);
    });
  };

  const togglePick = useCallback(
    (meta: CaptureMeta, el: CapturedElement) => {
      setProject((p) => {
        const existing = p.picks.find((x) => x.captureId === meta.id && x.elementIndex === el.i);
        if (existing) return { ...p, picks: p.picks.filter((x) => x.id !== existing.id) };
        return {
          ...p,
          picks: [
            ...p.picks,
            {
              id: uid(),
              captureId: meta.id,
              elementIndex: el.i,
              rect: el.rect,
              role: defaultPickRole(el),
              aspects: ["layout", "farver", "typografi"],
              note: "",
            },
          ],
        };
      });
    },
    [setProject],
  );

  const picks = project?.picks;
  const pickNumbers = useMemo(() => new Map((picks ?? []).map((p, i) => [p.id, i + 1])), [picks]);

  const buildRequest = async (p: Project, refine?: GenerateRequest["refine"]): Promise<GenerateRequest> => {
    // Ved rettelse af én sektion er udklippene ikke nødvendige – siden selv er referencen.
    const usable = refine?.section ? [] : p.picks.filter((x) => metas[x.captureId]?.elements[x.elementIndex]);
    const reqPicks = await Promise.all(
      usable.map(async (x) => {
        const meta = metas[x.captureId];
        const el = meta.elements[x.elementIndex];
        return {
          role: x.role,
          aspects: x.aspects,
          note: x.note,
          host: meta.host,
          tag: el.tag,
          text: el.text,
          children: el.children,
          styles: el.styles,
          size: { w: x.rect.w, h: x.rect.h },
          image: await cropToBase64(x.captureId, x.rect),
        };
      }),
    );
    const usedIds = [...new Set(usable.map((x) => x.captureId))];
    const pal = p.palette;
    return {
      goal: p.goal,
      brief: p.brief,
      language: p.language,
      followOrder: p.followOrder,
      picks: reqPicks,
      sites: usedIds.map((id) => ({ host: metas[id].host, colors: metas[id].colors, fonts: metas[id].fonts })),
      palette:
        pal.colors.length || pal.fonts.length
          ? {
              colors: pal.colors.map((c) => ({ hex: c.hex, role: c.role, from: c.from })),
              fonts: pal.fonts.map((f) => ({ family: f.family, role: f.role, size: f.size, weight: f.weight, from: f.from })),
            }
          : undefined,
      motion: p.motion.effects,
      refine,
    };
  };

  const canGenerate = !!project && (project.picks.length > 0 || project.palette.colors.length + project.palette.fonts.length > 0);

  const generate = async (refine?: GenerateRequest["refine"]) => {
    if (!project || generating || (!canGenerate && !refine)) return;
    const projectId = project.id;
    setTab("preview");
    setGenerating(true);
    setGenError(null);
    setStreamText("");
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let text = "";
    let failed: string | null = null;
    try {
      // Bevægelses-scriptet sendes ikke med til Claude; det lægges på igen bagefter.
      const body = await buildRequest(project, refine && { ...refine, html: stripMotion(refine.html) });
      const r = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      if (!r.ok || !r.body) {
        const data = await r.json().catch(() => ({}));
        throw new Error(data.error || `Fejl ${r.status}`);
      }
      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let done = false;
      while (!done) {
        const chunk = await reader.read();
        done = chunk.done;
        buf += decoder.decode(chunk.value ?? new Uint8Array(), { stream: !done });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line) as GenerateEvent;
          if (ev.t === "delta") {
            text += ev.v;
            setStreamText(text);
          } else if (ev.t === "error") {
            failed = ev.message;
          } else if (ev.t === "done" && ev.stop === "max_tokens") {
            failed = "Siden blev for lang og blev skåret af. Prøv med færre elementer.";
          }
        }
      }
    } catch (err) {
      failed = ctrl.signal.aborted ? "Stoppet." : err instanceof Error ? err.message : String(err);
    } finally {
      abortRef.current = null;
      setGenerating(false);
    }

    let html = "";
    if (refine?.section) {
      const part = cleanSection(text);
      if (part && !failed) {
        try {
          html = replaceBlock(refine.html, refine.section.index, part);
        } catch (err) {
          failed = err instanceof Error ? err.message : String(err);
        }
      }
    } else {
      const full = cleanHtml(text);
      if (full.includes("</html>") || (full.length > 500 && !failed)) {
        html = full;
        // Valgte effekter lægges på automatisk (også efter en rettelse af hele siden).
        if (project.motion.effects.length) {
          try {
            html = injectMotion(html, project.motion, await loadRuntime());
          } catch {
            // siden virker også uden
          }
        }
      }
    }
    if (html) {
      const version = {
        id: uid(),
        createdAt: new Date().toISOString(),
        instruction: refine ? (refine.section ? `Sektion ${refine.section.index + 1}: ` : "") + refine.instruction : "",
        html,
      };
      // Kun hvis brugeren stadig er i samme projekt.
      setProjectState((p) => (p && p.id === projectId ? { ...p, versions: [...p.versions, version] } : p));
      setCurrentVersion(version.id);
    }
    if (failed) setGenError(failed);
  };

  const currentVersionObj = project
    ? (project.versions.find((x) => x.id === currentVersion) ?? project.versions[project.versions.length - 1])
    : undefined;
  const currentHtml = () => currentVersionObj?.html ?? "";

  /** Bevægelses-fanen: læg de valgte effekter på den viste version som en ny version (uden AI). */
  const applyMotion = async () => {
    if (!project || !currentVersionObj) return;
    try {
      const html = injectMotion(currentVersionObj.html, project.motion, await loadRuntime());
      const version = {
        id: uid(),
        createdAt: new Date().toISOString(),
        instruction: project.motion.effects.length ? `Bevægelse: ${project.motion.effects.length} effekter` : "Uden bevægelse",
        html,
      };
      setProject((p) => ({ ...p, versions: [...p.versions, version] }));
      setCurrentVersion(version.id);
      setTab("preview");
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    }
  };

  const removeBoard = (id: string) => {
    if (!project) return;
    const n = project.picks.filter((x) => x.captureId === id).length;
    withUndo(`${metas[id]?.host ?? "Siden"} er fjernet${n ? ` sammen med ${n} valg` : ""}.`, () =>
      setProject((p) => ({
        ...p,
        boards: p.boards.filter((b) => b.captureId !== id),
        picks: p.picks.filter((x) => x.captureId !== id),
      })),
    );
  };

  const steps = project
    ? [
        {
          label: "Tilføj sider",
          done: project.boards.length > 0,
          active: tab === "canvas" && project.boards.length === 0,
          onClick: () => setTab("canvas"),
        },
        {
          label: "Vælg det, du kan lide",
          done: canGenerate,
          active: tab === "canvas" && project.boards.length > 0,
          onClick: () => setTab("canvas"),
        },
        {
          label: "Se din side",
          done: project.versions.length > 0,
          active: tab === "preview",
          onClick: () => setTab("preview"),
        },
      ]
    : [];

  const hasStyle = !!project && project.palette.colors.length + project.palette.fonts.length > 0;

  return (
    <div className="flex h-screen flex-col bg-neutral-950 text-neutral-100">
      <header className="flex items-center gap-4 border-b border-neutral-800 bg-neutral-900 px-5 py-2.5">
        <span className="text-sm font-bold tracking-tight">
          inspo<span className="text-sky-400">studio</span>
        </span>
        <ProjectMenu
          current={project}
          projects={projects}
          onOpen={() => void refreshProjects()}
          onSwitch={(id) => void openProject(id)}
          onNew={() => setShowNew(true)}
          onRename={(name) => setProject((p) => ({ ...p, name }))}
          onDelete={() => void deleteCurrent()}
        />
        {project && (
          <nav className="flex items-center gap-1 text-sm" aria-label="Trin">
            {steps.map((st, i) => (
              <div key={st.label} className="flex items-center gap-1">
                {i > 0 && <span className="px-1 text-neutral-700">→</span>}
                <button
                  onClick={st.onClick}
                  aria-current={st.active ? "step" : undefined}
                  className={`flex items-center gap-2 rounded-full px-3 py-1.5 ${
                    st.active ? "bg-neutral-700 text-white" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                      st.done ? "bg-emerald-400 text-emerald-950" : "bg-neutral-800 text-neutral-400"
                    }`}
                  >
                    {st.done ? "✓" : i + 1}
                  </span>
                  {st.label}
                </button>
              </div>
            ))}
          </nav>
        )}
        {project && (
          <button
            onClick={() => setTab(tab === "motion" ? "canvas" : "motion")}
            aria-pressed={tab === "motion"}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm ${
              tab === "motion" ? "bg-sky-500 text-white" : "text-neutral-300 ring-1 ring-neutral-700 hover:text-white"
            }`}
          >
            ✦ Bevægelse
            {project.motion.effects.length > 0 && (
              <span className={`rounded-full px-1.5 text-[11px] ${tab === "motion" ? "bg-white/25" : "bg-neutral-800"}`}>
                {project.motion.effects.length}
              </span>
            )}
          </button>
        )}
        {hasBoards && (
          <button
            onClick={() => {
              setTab("canvas");
              setTourOpen(true);
            }}
            title="Vis guiden igen"
            aria-label="Vis guiden igen"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-800 text-sm text-neutral-400 hover:text-white"
          >
            ?
          </button>
        )}
        {hasBoards && (
          <form
            className="ml-auto flex w-full max-w-xs gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addSites(url);
            }}
          >
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Tilføj endnu en side (link)"
              aria-label="Link til endnu en side"
              className="min-w-0 flex-1 rounded-lg bg-neutral-800 px-3 py-1.5 text-sm placeholder:text-neutral-500"
            />
            <button
              disabled={!url.trim()}
              className="rounded-lg bg-neutral-100 px-3 py-1.5 text-sm font-semibold text-neutral-900 hover:bg-white disabled:opacity-40"
            >
              Tilføj
            </button>
          </form>
        )}
      </header>

      <div className="relative flex min-h-0 flex-1">
        <main className="relative min-w-0 flex-1">
          {project && (
            <div className={tab === "canvas" ? "h-full" : "hidden"}>
              <Canvas
                ref={canvasRef}
                boards={project.boards}
                metas={metas}
                picks={project.picks}
                pickNumbers={pickNumbers}
                loading={loadingUrls}
                onTogglePick={togglePick}
                onRemoveBoard={removeBoard}
                onShowPalette={(id) => {
                  setPaletteSource(id);
                  setSideTab("palette");
                }}
                onMoveBoard={(id, x, y) =>
                  setProject((p) => ({ ...p, boards: p.boards.map((b) => (b.captureId === id ? { ...b, x, y } : b)) }))
                }
              />
            </div>
          )}
          {project && tab === "canvas" && project.boards.length === 0 && loadingUrls.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center p-6">
              <form
                className="w-full max-w-lg rounded-2xl border border-neutral-800 bg-neutral-900 p-7 shadow-2xl"
                onSubmit={(e) => {
                  e.preventDefault();
                  addSites(url);
                }}
              >
                <h2 className="text-xl font-semibold text-white">Tilføj sider at låne fra</h2>
                <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                  Indsæt links til 1-3 sider, du kan lide. Bagefter klikker du på de dele, du vil låne.
                  {hasStyle && " Du kan også springe over og lave siden direkte ud fra din stil."}
                </p>
                <textarea
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) addSites(url);
                  }}
                  rows={3}
                  aria-label="Links"
                  placeholder={"stripe.com\nlinear.app"}
                  className="mt-4 w-full resize-none rounded-lg bg-neutral-800 px-3.5 py-3 font-mono text-sm text-neutral-100 placeholder:text-neutral-600"
                />
                <div className="mt-3 flex gap-2">
                  <button
                    disabled={!url.trim()}
                    className="flex-1 rounded-xl bg-sky-500 px-4 py-2.5 font-semibold text-white hover:bg-sky-400 disabled:bg-neutral-800 disabled:text-neutral-500"
                  >
                    Hent siderne
                  </button>
                  {hasStyle && (
                    <button
                      type="button"
                      onClick={() => void generate()}
                      className="rounded-xl bg-neutral-800 px-4 py-2.5 text-sm font-medium text-neutral-100 hover:bg-neutral-700"
                    >
                      Lav siden nu
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}
          {project && tab === "motion" && (
            <MotionLab
              motion={project.motion}
              onChange={(motion) => setProject((p) => ({ ...p, motion }))}
              latest={currentVersionObj}
              onApply={() => void applyMotion()}
              generating={generating}
            />
          )}
          {project && tab === "preview" && (
            <Preview
              versions={project.versions}
              currentId={currentVersion}
              onSelect={setCurrentVersion}
              generating={generating}
              streamText={streamText}
              error={genError}
              onStop={() => abortRef.current?.abort()}
              onRefine={(instruction, section) => generate({ html: currentHtml(), instruction, section })}
              canGenerate={canGenerate}
              onGenerate={() => generate()}
              projectName={project.name}
              palette={project.palette}
              onDeleteVersion={(id) =>
                withUndo("Versionen er slettet.", () => {
                  setProject((p) => ({ ...p, versions: p.versions.filter((v) => v.id !== id) }));
                  setCurrentVersion(null);
                })
              }
            />
          )}
          {toasts.length > 0 && (
            <div className="fixed left-1/2 top-16 z-50 flex max-w-lg -translate-x-1/2 flex-col gap-2" role="status" aria-live="polite">
              {toasts.map((t) => (
                <div
                  key={t.id}
                  className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm shadow-lg ring-1 ${
                    t.undo ? "bg-neutral-800 text-neutral-100 ring-neutral-700" : "bg-red-950 text-red-200 ring-red-800"
                  }`}
                >
                  <span className="flex-1">{t.text}</span>
                  {t.undo && (
                    <button
                      onClick={() => {
                        t.undo?.();
                        setToasts((all) => all.filter((x) => x.id !== t.id));
                      }}
                      className="rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-neutral-900 hover:bg-neutral-200"
                    >
                      Fortryd
                    </button>
                  )}
                  <button
                    onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}
                    aria-label="Luk"
                    className="text-red-300 hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </main>
        {project && library && tab !== "motion" && (
          <Moodboard
            withUndo={withUndo}
            project={project}
            library={library}
            metas={metas}
            generating={generating}
            canGenerate={canGenerate}
            onChange={update}
            onLibraryChange={updateLibrary}
            onFocusBoard={(id) => {
              setTab("canvas");
              setTimeout(() => canvasRef.current?.focusBoard(id), 0);
            }}
            onGenerate={() => generate()}
            tab={sideTab}
            onTabChange={setSideTab}
            paletteSource={paletteSource}
            onPaletteSource={setPaletteSource}
          />
        )}
        {loaded && library && (!project || showNew) && (
          <NewProject
            library={library}
            asDialog={!!project}
            onCancel={() => setShowNew(false)}
            onCreate={(input) => void createProject(input)}
          />
        )}
        <Tour open={tourOpen} onClose={() => setTourOpen(false)} />
      </div>
    </div>
  );
}
