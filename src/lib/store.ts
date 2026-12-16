import "server-only";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  emptyProject,
  type CaptureMeta,
  type Library,
  type Project,
  type ProjectSummary,
} from "./types";

// Alt gemmes lokalt i ./data (er i .gitignore).
const DATA_DIR = path.join(process.cwd(), "data");
const CAPTURES_DIR = path.join(DATA_DIR, "captures");
const PROJECTS_DIR = path.join(DATA_DIR, "projects");
const LIBRARY_FILE = path.join(DATA_DIR, "library.json");
/** Fra før der var flere projekter */
const LEGACY_PROJECT_FILE = path.join(DATA_DIR, "project.json");

const ID_RE = /^[a-z0-9-]{6,64}$/;

export function isValidId(id: string) {
  return ID_RE.test(id);
}

export function captureDir(id: string) {
  if (!isValidId(id)) throw new Error("Ugyldigt id");
  return path.join(CAPTURES_DIR, id);
}

async function writeJson(file: string, data: unknown) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  // Unikt tmp-navn, så to gem på samme tid ikke skriver i samme fil.
  const tmp = `${file}.${randomUUID()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data));
  await fs.rename(tmp, file);
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}

/* ---------- Hentede sider ---------- */

export async function saveCapture(meta: CaptureMeta, shot: Buffer) {
  const dir = captureDir(meta.id);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "shot.jpg"), shot);
  await fs.writeFile(path.join(dir, "meta.json"), JSON.stringify(meta));
}

export async function readCaptureMeta(id: string): Promise<CaptureMeta | null> {
  return readJson<CaptureMeta>(path.join(captureDir(id), "meta.json"));
}

export async function readCaptureShot(id: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(path.join(captureDir(id), "shot.jpg"));
  } catch {
    return null;
  }
}

/* ---------- Projekter ---------- */

const projectFile = (id: string) => {
  if (!isValidId(id)) throw new Error("Ugyldigt id");
  return path.join(PROJECTS_DIR, `${id}.json`);
};

/** Flyt det gamle enkelt-projekt over i projekter + bibliotek, hvis filen findes.
 *  Kører én ad gangen, så to samtidige kald ikke flytter det to gange. */
let migrating: Promise<void> | null = null;
function migrate() {
  migrating ??= (async () => {
    const old = await readJson<Partial<Project>>(LEGACY_PROJECT_FILE);
    if (!old) return;
    const now = new Date().toISOString();
    const project: Project = {
      ...emptyProject(),
      ...old,
      id: randomUUID(),
      name: "Mit første projekt",
      goal: "fri",
      createdAt: now,
      updatedAt: now,
    };
    await writeJson(projectFile(project.id), project);
    const lib = (await readJson<Library>(LIBRARY_FILE)) ?? { colors: [], fonts: [] };
    if (old.palette) {
      lib.colors.push(...old.palette.colors.filter((c) => !lib.colors.some((x) => x.id === c.id)));
      lib.fonts.push(...old.palette.fonts.filter((f) => !lib.fonts.some((x) => x.id === f.id)));
      await writeJson(LIBRARY_FILE, lib);
    }
    await fs.rename(LEGACY_PROJECT_FILE, LEGACY_PROJECT_FILE + ".migreret");
  })()
    .catch((err) => console.error("[migrate]", err))
    .finally(() => {
      migrating = null;
    });
  return migrating;
}

export async function listProjects(): Promise<ProjectSummary[]> {
  await migrate();
  let files: string[] = [];
  try {
    files = (await fs.readdir(PROJECTS_DIR)).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  const all = await Promise.all(files.map((f) => readJson<Project>(path.join(PROJECTS_DIR, f))));
  return all
    .filter((p): p is Project => !!p?.id)
    .map((p) => ({
      id: p.id,
      name: p.name,
      goal: p.goal,
      updatedAt: p.updatedAt,
      picks: p.picks?.length ?? 0,
      versions: p.versions?.length ?? 0,
      colors: (p.palette?.colors ?? []).slice(0, 6).map((c) => c.hex),
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function readProject(id: string): Promise<Project | null> {
  await migrate();
  const p = await readJson<Partial<Project>>(projectFile(id));
  return p ? { ...emptyProject(), ...p, id } : null;
}

export async function writeProject(project: Project) {
  await writeJson(projectFile(project.id), { ...project, updatedAt: new Date().toISOString() });
}

export async function deleteProject(id: string) {
  await fs.rm(projectFile(id), { force: true });
}

/* ---------- Bibliotek ---------- */

export async function readLibrary(): Promise<Library> {
  await migrate();
  const lib = await readJson<Partial<Library>>(LIBRARY_FILE);
  return { colors: lib?.colors ?? [], fonts: lib?.fonts ?? [] };
}

export async function writeLibrary(lib: Library) {
  await writeJson(LIBRARY_FILE, lib);
}
