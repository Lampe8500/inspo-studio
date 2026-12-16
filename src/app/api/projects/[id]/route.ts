import { deleteProject, isValidId, readProject, writeProject } from "@/lib/store";
import type { Project } from "@/lib/types";

export async function GET(_req: Request, ctx: RouteContext<"/api/projects/[id]">) {
  const { id } = await ctx.params;
  if (!isValidId(id)) return Response.json({ error: "Ugyldigt id" }, { status: 400 });
  const p = await readProject(id);
  return p ? Response.json(p) : Response.json({ error: "Findes ikke" }, { status: 404 });
}

export async function PUT(request: Request, ctx: RouteContext<"/api/projects/[id]">) {
  const { id } = await ctx.params;
  if (!isValidId(id)) return Response.json({ error: "Ugyldigt id" }, { status: 400 });
  const project = (await request.json().catch(() => null)) as Project | null;
  if (
    !project ||
    project.id !== id ||
    !Array.isArray(project.boards) ||
    !Array.isArray(project.picks) ||
    !Array.isArray(project.versions)
  ) {
    return Response.json({ error: "Ugyldigt projekt" }, { status: 400 });
  }
  await writeProject(project);
  return Response.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/projects/[id]">) {
  const { id } = await ctx.params;
  if (!isValidId(id)) return Response.json({ error: "Ugyldigt id" }, { status: 400 });
  await deleteProject(id);
  return Response.json({ ok: true });
}
