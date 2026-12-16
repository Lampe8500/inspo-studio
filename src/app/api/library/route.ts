import { connection } from "next/server";
import { readLibrary, writeLibrary } from "@/lib/store";
import type { Library } from "@/lib/types";

export async function GET() {
  await connection();
  return Response.json(await readLibrary());
}

export async function PUT(request: Request) {
  const lib = (await request.json().catch(() => null)) as Library | null;
  if (!lib || !Array.isArray(lib.colors) || !Array.isArray(lib.fonts)) {
    return Response.json({ error: "Ugyldigt bibliotek" }, { status: 400 });
  }
  await writeLibrary({ colors: lib.colors, fonts: lib.fonts });
  return Response.json({ ok: true });
}
