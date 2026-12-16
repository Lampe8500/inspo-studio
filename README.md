# Inspo Studio

Et personligt værktøj til at samle inspiration fra 2-3 hjemmesider og lave en ny side ud fra de dele, du kan lide.

1. **Indsæt et link.** Siden bliver hentet med en headless browser. Du får et screenshot plus et kort over alle elementer (placering, farver, fonte, afstande).
2. **Klik på det, du kan lide**, på lærredet: menu, hero, kort, footer osv. Med **↑/↓** skifter du mellem et større eller mindre element under musen.
3. **Moodboardet** til højre samler dine valg. Du kan ændre typen, vælge om du vil låne *layout*, *farver* og/eller *typografi*, skrive en note og ændre rækkefølgen.
4. **Lav side med AI.** Claude får udklip, målte CSS-værdier og dine noter og laver én samlet HTML-side (Tailwind). Du kan rette den med almindelig tekst, skifte mellem versioner og downloade den.

**Projekter:** Hvert projekt starter med en type side (landingsside, lokal virksomhed, SaaS, webshop, portfolio, café, event, blog eller noget andet). Typen fortæller Claude, hvilke sektioner den slags side normalt har, og hvad den besøgende skal gøre. Skift, omdøb og slet projekter i menuen med projektets navn øverst.

**Farver og fonte + bibliotek:** Klik på "Farver" over en side for at se dens farver (baggrund, flader, tekst og accent) og fonte (overskrift og brødtekst). Et klik bruger farven eller fonten i projektet og gemmer den samtidig i dit **bibliotek**, som deles af alle projekter. I biblioteket er alt grupperet efter den side, det kom fra. Du kan slette enkelte farver, fonte eller en hel side, og med "Brug farverne" og "Brug fontene" kan du fx tage fontene fra én side og farverne fra en anden. Det samme kan du vælge, når du opretter et nyt projekt. Har projektet en stil, kan du lave en side direkte ud fra typen og stilen, uden at hente sider eller vælge udklip.

Første gang du har sider på lærredet, viser en kort guide i tre trin, hvor du klikker. Med **?** øverst kan du se den igen.

Med "Følg min rækkefølge" slået til bliver moodboardets rækkefølge til sidens opbygning, så du selv bestemmer strukturen. Slår du det fra, vælger AI'en opbygningen.

## Kom i gang

Kræver Node 20 eller nyere.

```bash
npm install
npx playwright install chromium
echo "ANTHROPIC_API_KEY=sk-ant-..." > .env.local
npm run dev
```

Åbn det link, der står i terminalen (normalt http://localhost:3456). Er porten optaget, vælges automatisk den næste ledige.

Valgfrit i `.env.local`:

- `INSPO_MODEL`: en anden Claude-model (standard er `claude-opus-5-5`)
- `CHROMIUM_PATH`: sti til en Chromium, hvis du ikke vil bruge Playwrights egen

## Styring på lærredet

| Handling | Sådan |
|---|---|
| Vælg / fravælg element | Klik |
| Større / mindre element | ↑ / ↓ (eller W / S) |
| Panorér | Scroll, eller træk i baggrunden, eller hold mellemrum og træk |
| Zoom | Ctrl/⌘ + scroll, eller knib på touchpad |
| Flyt en side | Træk i dens titellinje |

## Hvor ligger data

Alt ligger lokalt i `./data` (er i `.gitignore`):

- `data/captures/<id>/shot.jpg` og `meta.json`: hentede sider
- `data/projects/<id>.json`: ét projekt (lærred, valg, stil, beskrivelse og genererede versioner)
- `data/library.json`: dit bibliotek af farver og fonte

Har du en gammel `data/project.json`, flyttes den automatisk over som "Mit første projekt", og dens palette kommer i biblioteket.

Slet mappen for at starte forfra.

## Opbygning

```
src/lib/capture.ts            Playwright: henter siden, lukker cookie-banner, måler elementer
src/lib/store.ts              Læs og skriv i ./data
src/app/api/capture           POST { url } → henter og gemmer en side
src/app/api/captures/[id]     Metadata og screenshot for en hentet side
src/lib/goals.ts              Typer af sider og deres typiske sektioner
src/lib/prompt.ts             Prompten til Claude (system + brugerbesked)
src/app/api/projects          Liste, opret, hent, gem og slet projekter
src/app/api/library           Hent og gem biblioteket
src/app/api/generate          Sender udklip og stil til Claude og streamer HTML tilbage (NDJSON)
src/components/NewProject.tsx Nyt projekt: type, navn, stil fra biblioteket og links
src/components/PalettePanel.tsx  Farver og fonte: projektets stil, fra en side og biblioteket
src/components/Canvas.tsx     Lærred med panorering og zoom
src/components/Board.tsx      Screenshot med klikbare elementer
src/components/Moodboard.tsx  Valgte elementer, noter og knappen "Lav side med AI"
src/components/Preview.tsx    Forhåndsvisning, versioner, rettelser og download
```

## Begrænsninger

- Sider over 12.000 px bliver skåret af.
- Nogle sider blokerer robotter eller viser en captcha. Så bliver screenshottet tomt eller forkert.
- Animationer og elementer, der først vises ved interaktion (fx dropdown-menuer), kommer ikke med.
- Værktøjet låner stil og opbygning. AI'en får besked på ikke at kopiere tekst, logoer og billeder.

## Idéer til næste trin

- Eksport som Next.js/React-komponenter i stedet for én HTML-fil
- Manuel side-stak, hvor hver sektion kan laves om for sig
- Mobil-screenshot af kildesiderne
- Udtræk af et fælles designsystem (tokens) som en fil for sig
