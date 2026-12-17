import { promises as fs } from "node:fs";
import path from "node:path";

// Leverer bevægelses-bibliotekerne fra node_modules, så forhåndsvisningen også virker uden internet.
const FILES: Record<string, string> = {
  gsap: "gsap/dist/gsap.min.js",
  scrolltrigger: "gsap/dist/ScrollTrigger.min.js",
  lenis: "lenis/dist/lenis.min.js",
  three: "three/build/three.module.min.js",
};

export async function GET(_req: Request, ctx: RouteContext<"/api/vendor/[lib]">) {
  const { lib } = await ctx.params;
  const rel = FILES[lib];
  if (!rel) return new Response("Findes ikke", { status: 404 });
  const body = await fs.readFile(path.join(process.cwd(), "node_modules", rel));
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      // three hentes som ES-modul fra en sandkasse-iframe, og det kræver CORS.
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
