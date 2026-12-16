import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { GOALS } from "@/lib/goals";
import { listProjects, writeProject } from "@/lib/store";
import { emptyProject, type GoalId, type Palette, type Project } from "@/lib/types";

export async function GET() {
  await connection();
  return Response.json(await listProjects());
}

/** Opret et nyt projekt: { name, goal, brief?, palette? } */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    name?: string;
    goal?: GoalId;
    brief?: string;
    palette?: Palette;
  };
  const goal = GOALS.some((g) => g.id === body.goal) ? (body.goal as GoalId) : "fri";
  const now = new Date().toISOString();
  const project: Project = {
    ...emptyProject(),
    id: randomUUID(),
    name: (body.name || "").trim().slice(0, 80) || "Nyt projekt",
    goal,
    brief: (body.brief || "").slice(0, 2000),
    palette: {
      colors: Array.isArray(body.palette?.colors) ? body.palette.colors : [],
      fonts: Array.isArray(body.palette?.fonts) ? body.palette.fonts : [],
    },
    createdAt: now,
    updatedAt: now,
  };
  await writeProject(project);
  return Response.json(project);
}
