import Anthropic from "@anthropic-ai/sdk";
import { SECTION_SYSTEM, SYSTEM, buildUserContent } from "@/lib/prompt";
import type { GenerateEvent, GenerateRequest } from "@/lib/types";

export const maxDuration = 600;

const MODEL = process.env.INSPO_MODEL || "claude-opus-5-5";

export async function POST(request: Request) {
  const req = (await request.json().catch(() => null)) as GenerateRequest | null;
  if (!req) return Response.json({ error: "Ugyldig forespørgsel" }, { status: 400 });
  const hasStyle = !!req.palette && req.palette.colors.length + req.palette.fonts.length > 0;
  if (!Array.isArray(req.picks) || !Array.isArray(req.sites) || (req.picks.length === 0 && !hasStyle && !req.refine)) {
    return Response.json({ error: "Vælg mindst ét element eller nogle farver og fonte først" }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const send = (controller: ReadableStreamDefaultController, e: GenerateEvent) =>
    controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const client = new Anthropic();
        const msgStream = client.beta.messages.stream(
          {
            model: MODEL,
            max_tokens: 64000,
            thinking: { type: "adaptive" },
            output_config: { effort: "high" },
            // Hvis en sikkerhedsklassifikator afviser, prøver API'et selv en anden model.
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            system: req.refine?.section ? SECTION_SYSTEM : SYSTEM,
            messages: [{ role: "user", content: buildUserContent(req) }],
          },
          { signal: request.signal },
        );

        for await (const event of msgStream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            send(controller, { t: "delta", v: event.delta.text });
          }
        }
        const final = await msgStream.finalMessage();
        if (final.stop_reason === "refusal") {
          send(controller, {
            t: "error",
            message: "Modellen afviste forespørgslen. Prøv at omformulere beskrivelsen eller noterne.",
          });
        } else {
          send(controller, { t: "done", stop: final.stop_reason, model: final.model });
        }
      } catch (err) {
        let message = err instanceof Error ? err.message : String(err);
        if (err instanceof Anthropic.AuthenticationError) {
          message = "Ingen gyldig API-nøgle. Sæt ANTHROPIC_API_KEY i .env.local og genstart.";
        } else if (err instanceof Anthropic.RateLimitError) {
          message = "For mange forespørgsler lige nu. Vent lidt og prøv igen.";
        } else if (err instanceof Anthropic.APIError) {
          message = `API-fejl ${err.status}: ${err.message}`;
        } else if (/credentials|api key|apiKey/i.test(message)) {
          message = "Ingen API-nøgle fundet. Sæt ANTHROPIC_API_KEY i .env.local og genstart.";
        }
        try {
          send(controller, { t: "error", message });
        } catch {
          // klienten er gået
        }
      } finally {
        try {
          controller.close();
        } catch {
          // allerede lukket
        }
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
