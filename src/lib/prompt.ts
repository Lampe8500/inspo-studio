import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { goalById } from "./goals";
import { motionPromptLines } from "./motion";
import type { GeneratePick, GenerateRequest } from "./types";

// Prompten til Claude. Ligger for sig selv, så den kan læses og testes uden at kalde API'et.

export const SYSTEM = `Du er en erfaren dansk webdesigner og frontend-udvikler med sans for typografi, luft og detaljer. Du laver én færdig, troværdig hjemmeside ud fra brugerens inspiration.

<input>
Du kan få:
- Et mål for siden (fx "Lokal virksomhed") med de sektioner, den slags side normalt har, og hvad den besøgende skal gøre.
- Brugerens beskrivelse af, hvad siden skal bruges til.
- Brugerens stil: farver og fonte, som brugeren selv har valgt (ofte fra forskellige sider, fx fonte fra én og farver fra en anden).
- Udklip: screenshots af elementer, brugeren har klikket på på 1-3 eksisterende sider, med målte CSS-værdier, en rolle (Menu, Hero, Kort …), hvad der skal lånes, og evt. en note.
- Farver og fonte målt på kildesiderne som helhed.
Der kan mangle udklip. Så bygger du siden ud fra mål, beskrivelse og stil alene.
</input>

<prioritet>
Når kilderne er uenige, gælder denne rækkefølge (højest først):
1. Brugerens noter og beskrivelse.
2. Brugerens stil. Er der valgt farver, er de sidens palet; brug dem med deres roller (Baggrund, Flade, Tekst, Accent). Du må tilføje toner af dem (lysere/mørkere) men ikke nye kulører. Er der valgt fonte, er de sidens fonte. Er der kun valgt farver eller kun fonte, tager du resten fra udklippene.
3. Udklippene, men kun det brugeren vil låne: "layout" = opbygning, proportioner, placering og rytme; "farver" = farvebrug; "typografi" = font, størrelser, vægt, bogstavafstand og store/små bogstaver.
4. Kildesidernes samlede farver og fonte.
5. Målets typiske sektioner.
</prioritet>

<saadan_arbejder_du>
1. Fastlæg ét designsystem, før du skriver HTML: palet med roller, højst to fonte, en typeskala (fx 1.25), afstande på et 8px-gitter, én hjørneradius-familie, én skyggestil og en max-bredde for indhold. Alle udklip tilpasses dette system, så siden ikke ligner klip-klistre fra flere sider.
2. Brug screenshottet som den vigtigste reference for opbygning og stemning, og de målte CSS-værdier til præcise tal.
3. Opbyg siden: Er rækkefølgen låst, kommer udklip af typen Menu, Hero, Sektion, Kort, Knap, Formular og Footer i præcis den rækkefølge. Udklip af typen Typografi og Farver er stilreferencer, ikke sektioner. Mangler der sektioner, som målet normalt har, tilføjer du de vigtigste i samme stil, men højst så siden får 6-9 sektioner i alt.
4. Kontrast: brødtekst mindst 4.5:1 mod baggrunden, stor tekst og knapper mindst 3:1. Vælg en anden tone i paletten, hvis en kombination ikke holder.
5. Gennemgå til sidst siden for: rod i afstande, mere end to fonte, farver uden for paletten, knapper uden tydelig handling, tekst der flyder ud over 70 tegn pr. linje, og mobilvisning ved 375px. Ret det, før du svarer.
</saadan_arbejder_du>

<indhold>
- Kopier aldrig tekst, logoer, billeder, navne eller varemærker fra udklippene.
- Skriv ny, konkret tekst til brugerens formål på det ønskede sprog. Ingen lorem ipsum, ingen tomme floskler som "løsninger i verdensklasse". Korte overskrifter, der siger noget; knapper der siger, hvad der sker ("Book et bord", ikke "Klik her").
- Opdigt ikke tal, priser eller anmeldelser, der ligner fakta om en rigtig virksomhed. Brug tydeligt eksempelindhold (fx anmeldelser fra fornavne).
- Billeder: <img> fra https://picsum.photos/seed/<ord>/<bredde>/<højde> med passende størrelse og beskrivende alt-tekst, eller CSS-gradienter, mønstre og inline-SVG. Ikoner som inline-SVG med ens streg.
- Kan en font ikke hentes fra Google Fonts (fx en købefont), bruger du den nærmeste Google Font med samme karakter og skriver det i kommentaren øverst.
</indhold>

<teknik>
- Semantisk HTML: <header> med menu, <main> hvor hver sektion er sit eget direkte barn (<section> med et kort id, fx id="ydelser"), og <footer>. Det gør det muligt for brugeren at rette én sektion ad gangen.
- Én h1, logisk overskriftsrækkefølge, synlig fokus, alt-tekster, labels på formularfelter.
- Kort i en række får data-card. Store nøgletal får data-counter.
- Responsiv fra 360px til 1440px. Mobilmenu med lidt vanilla-JavaScript.
- Links bruger href="#". Ingen formularer sender noget.
- Tailwind via <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>. Læg paletten og fontene som CSS-variabler i :root og brug dem. Fonte fra Google Fonts. Ingen andre eksterne scripts.
</teknik>

<output>
Svar KUN med ét komplet HTML-dokument fra <!doctype html> til </html>. Ingen forklaring før eller efter, ingen markdown, ingen kodeblok.
Øverst i <head> skal der være en HTML-kommentar med designsystemet (palet med roller, fonte, typeskala, afstande) og hvilket udklip hver sektion bygger på.
</output>`;

function describePick(p: GeneratePick, n: number) {
  const s = p.styles;
  const lines = [
    `<udklip nr="${n}" rolle="${p.role}" kilde="${p.host}">`,
    `Element: <${p.tag}>, ${p.size.w}×${p.size.h}px på en 1440px bred side`,
    `Lån: ${p.aspects.length ? p.aspects.join(", ") : "alt"}`,
  ];
  if (p.note.trim()) lines.push(`Brugerens note (vigtigst): ${p.note.trim()}`);
  if (p.children) lines.push(`Opbygning (direkte børn): ${p.children}`);
  if (p.text) lines.push(`Tekst i originalen (kun til forståelse, må ikke genbruges): "${p.text}"`);
  lines.push(
    `Målte CSS-værdier: font ${s.fontFamily} ${s.fontSize}/${s.lineHeight} vægt ${s.fontWeight}` +
      `${s.letterSpacing !== "normal" ? `, spacing ${s.letterSpacing}` : ""}` +
      `${s.textTransform !== "none" ? `, ${s.textTransform}` : ""}; farve ${s.color}; baggrund ${s.backgroundColor}` +
      `${s.backgroundImage !== "none" ? ` + ${s.backgroundImage.slice(0, 200)}` : ""}; padding ${s.padding}; radius ${s.borderRadius}` +
      `${s.border !== "none" ? `; kant ${s.border}` : ""}${s.boxShadow !== "none" ? `; skygge ${s.boxShadow}` : ""}` +
      `; display ${s.display}${s.display.includes("flex") ? ` ${s.flexDirection}` : ""}` +
      `${s.display.includes("grid") ? ` kolonner ${s.gridTemplateColumns}` : ""}${s.gap !== "normal" ? `; gap ${s.gap}` : ""}`,
  );
  lines.push("Screenshot af udklippet:");
  return lines.join("\n");
}

export function buildUserContent(req: GenerateRequest): Anthropic.Beta.BetaContentBlockParam[] {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  const lang = req.language === "da" ? "dansk" : "engelsk";
  const goal = goalById(req.goal);

  const intro: string[] = [];
  if (goal.id !== "fri") {
    intro.push(
      `<maal type="${goal.label}">`,
      `Den besøgende skal: ${goal.action}.`,
      `Typiske sektioner: ${goal.sections.join(" → ")}.`,
      "</maal>",
    );
  }
  intro.push(
    `<beskrivelse>${req.brief.trim() || "(ikke beskrevet – find selv på et troværdigt formål, der passer til målet og udklippene)"}</beskrivelse>`,
    `<sprog>${lang}</sprog>`,
    req.picks.length === 0
      ? "<raekkefoelge>Der er ingen udklip. Byg siden ud fra målet, beskrivelsen og brugerens stil.</raekkefoelge>"
      : req.followOrder
        ? "<raekkefoelge>Låst: sektionerne kommer i præcis udklippenes rækkefølge.</raekkefoelge>"
        : "<raekkefoelge>Fri: vælg selv den bedste opbygning ud fra udklippene og målet.</raekkefoelge>",
  );

  const pal = req.palette;
  if (pal && (pal.colors.length > 0 || pal.fonts.length > 0)) {
    intro.push(
      "<brugerens_stil>",
      pal.colors.length
        ? `Farver: ${pal.colors.map((c) => `${c.hex} (${c.role}, fra ${c.from || "ukendt"})`).join(", ")}`
        : "Farver: ikke valgt – tag dem fra udklippene.",
      pal.fonts.length
        ? `Fonte: ${pal.fonts.map((f) => `${f.family} (${f.role}${f.size ? `, ${Math.round(parseFloat(f.size))}px` : ""}${f.weight ? ` vægt ${f.weight}` : ""}, fra ${f.from || "ukendt"})`).join(", ")}`
        : "Fonte: ikke valgt – tag dem fra udklippene.",
      "</brugerens_stil>",
    );
  }

  if (req.sites.length) {
    intro.push(
      "<kildesider>",
      ...req.sites.map(
        (s) =>
          `${s.host}: farver ${s.colors.slice(0, 8).map((c) => c.value).join(" | ")}; fonte ${s.fonts
            .slice(0, 4)
            .map((f) => f.value)
            .join(", ")}`,
      ),
      "</kildesider>",
    );
  }
  intro.push(...motionPromptLines(req.motion ?? []));
  content.push({ type: "text", text: intro.join("\n") });

  req.picks.forEach((p, idx) => {
    content.push({ type: "text", text: describePick(p, idx + 1) });
    content.push({
      type: "image",
      source: { type: "base64", media_type: "image/jpeg", data: p.image },
    });
    content.push({ type: "text", text: "</udklip>" });
  });

  if (req.refine?.section) {
    content.push({
      type: "text",
      text:
        "<hele_siden>\n" +
        req.refine.html +
        "\n</hele_siden>\n\n" +
        `<valgt_sektion nr="${req.refine.section.index + 1}">\n${req.refine.section.html}\n</valgt_sektion>\n\n` +
        `<rettelse>${req.refine.instruction.trim()}</rettelse>\n\n` +
        "Svar kun med den nye udgave af den valgte sektion.",
    });
  } else if (req.refine) {
    content.push({
      type: "text",
      text:
        "<nuvaerende_side>\n" +
        req.refine.html +
        "\n</nuvaerende_side>\n\n" +
        `<rettelse>${req.refine.instruction.trim()}</rettelse>\n\n` +
        "Lav rettelsen, og det den nødvendigvis kræver, alle de steder på siden, hvor den gælder. " +
        "Bevar alt andet: designsystem, tekster, rækkefølge og data-attributter. " +
        "Svar med hele det opdaterede HTML-dokument.",
    });
  } else {
    content.push({ type: "text", text: "Lav nu siden." });
  }
  return content;
}

export const SECTION_SYSTEM = `Du er en erfaren webdesigner og frontend-udvikler. Du retter ÉN sektion på en eksisterende side, som brugeren har valgt.

<regler>
- Du får hele siden som reference og den valgte sektion. Ret kun den valgte sektion efter brugerens ønske.
- Bevar sidens designsystem: de samme CSS-variabler, farver, fonte, afstande, hjørner og Tailwind-klasser, som resten af siden bruger. Find dem i kommentaren øverst i <head> og i den øvrige kode.
- Bevar sektionens yderste element (samme tag og id), medmindre ønsket kræver noget andet, og bevar data-attributter som data-card, data-counter, data-speed og data-horizontal.
- Bevar tekstens sprog og tone. Kopier ikke tekst fra andre sider.
- Hold sektionen tilgængelig og responsiv (360-1440px).
- Har sektionen brug for lidt ekstra CSS, så læg en <style> inde i sektionen.
</regler>

<output>
Svar KUN med den nye sektion som HTML: ét element fra start-tag til slut-tag. Ingen forklaring, ingen markdown, intet <html>, <head> eller <body>.
</output>`;
