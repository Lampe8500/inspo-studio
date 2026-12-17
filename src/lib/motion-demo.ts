// En lille demoside til Bevægelse-fanen. Ingen eksterne billeder eller fonte, så den virker overalt.

const img = (a: string, b: string, label: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="800" height="560" fill="url(#g)"/><circle cx="600" cy="150" r="90" fill="#fff" opacity=".25"/><path d="M0 420 Q200 340 400 420 T800 420 V560 H0Z" fill="#000" opacity=".18"/><text x="40" y="510" font-family="Georgia" font-size="44" fill="#fff" opacity=".9">${label}</text></svg>`,
  )}`;

const events = [
  ["Kajak ved solopgang", "Lør 7.00 · Havnen", "#f59e0b", "#be123c"],
  ["Klitvandring med naturvejleder", "Lør 10.00 · Klitten", "#10b981", "#0f766e"],
  ["Fiskemarked og smagsprøver", "Lør 12.00 · Kajen", "#38bdf8", "#1d4ed8"],
  ["Koncert i fyrtårnet", "Lør 20.00 · Fyret", "#a78bfa", "#6d28d9"],
  ["Morgenbad og sauna", "Søn 8.00 · Stranden", "#fb7185", "#9f1239"],
];

export const DEMO_HTML = `<!doctype html>
<html lang="da"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kystens Dage – demo</title>
<style>
:root{--bg:#fbf7f0;--ink:#14213d;--muted:#5b6478;--accent:#e4572e;--sand:#f1e3c8;--sea:#1d4e89}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:Georgia,"Times New Roman",serif;line-height:1.55}
a{color:inherit}.wrap{max-width:1180px;margin:0 auto;padding:0 32px}
header.top{position:sticky;top:0;z-index:20;background:rgba(251,247,240,.85);backdrop-filter:blur(10px);border-bottom:1px solid #e9dfcc}
header.top .wrap{display:flex;align-items:center;justify-content:space-between;height:68px;font-family:system-ui,sans-serif}
nav{display:flex;gap:10px;align-items:center}nav a{text-decoration:none;font-size:15px;padding:8px 12px}
.btn{display:inline-block;background:var(--accent);color:#fff;text-decoration:none;padding:13px 24px;border-radius:999px;font-family:system-ui,sans-serif;font-weight:600;font-size:15px}
.btn.ghost{background:transparent;border:1.5px solid var(--ink);color:var(--ink)}
.hero{position:relative;overflow:hidden;min-height:86vh;display:flex;align-items:center;background:linear-gradient(180deg,#fde7c7 0%,#fbf7f0 70%)}
.hero h1{font-size:clamp(48px,8vw,112px);line-height:.95;letter-spacing:-.03em;margin:0 0 24px;max-width:11ch}
.hero p{font-size:21px;color:var(--muted);max-width:46ch;margin:0 0 32px}
.sun{position:absolute;right:12%;top:12%;width:220px;height:220px;border-radius:50%;background:radial-gradient(circle,#ffb347,#e4572e)}
.dune{position:absolute;left:0;right:0;bottom:-40px;height:260px}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;padding:72px 0}
.stats div{border-top:2px solid var(--ink);padding-top:16px;font-family:system-ui,sans-serif;color:var(--muted)}
.stats strong{display:block;font-family:Georgia,serif;font-size:56px;color:var(--ink);line-height:1.1}
h2{font-size:clamp(34px,4vw,56px);letter-spacing:-.02em;margin:0 0 12px}
.lead{color:var(--muted);font-size:19px;max-width:52ch;margin:0 0 40px}
.events{padding:96px 0;background:var(--sand)}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}
.card{background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 10px 30px rgba(20,33,61,.08)}
.card img{display:block;width:100%;height:220px;object-fit:cover}
.card .body{padding:22px 24px 26px}.card h3{margin:0 0 6px;font-size:24px}.card span{font-family:system-ui,sans-serif;color:var(--muted);font-size:14px}
.story{padding:110px 0;display:grid;grid-template-columns:1.1fr 1fr;gap:56px;align-items:center}
.story img{width:100%;border-radius:24px;display:block}
.story p{color:var(--muted);font-size:19px}
.cta{background:var(--ink);color:#fff;text-align:center;padding:120px 0}.cta h2{color:#fff}.cta p{color:#c6cbe0;font-size:19px;margin:0 0 32px}
footer{padding:40px 0;font-family:system-ui,sans-serif;font-size:14px;color:var(--muted)}
@media(max-width:800px){.grid,.stats,.story{grid-template-columns:1fr}nav a:not(.btn){display:none}.sun{width:120px;height:120px}}
</style></head>
<body>
<header class="top"><div class="wrap"><strong style="font-family:Georgia;font-size:22px">Kystens Dage</strong>
<nav><a href="#">Program</a><a href="#">Praktisk</a><a href="#">Om</a><a class="btn ghost" href="#">Kort</a><a class="btn" href="#">Køb billet</a></nav></div></header>
<main>
<section class="hero">
  <div class="sun" data-speed="0.9"></div>
  <svg class="dune" data-speed="0.3" viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden="true"><path d="M0 120 Q360 20 720 110 T1440 90 V260 H0Z" fill="#f1e3c8"/><path d="M0 180 Q400 110 760 170 T1440 160 V260 H0Z" fill="#1d4e89" opacity=".85"/></svg>
  <div class="wrap" style="position:relative">
    <h1>To dage ved havet, hvor alt kan ske</h1>
    <p>Kajak ved solopgang, fisk fra kajen og koncert i fyrtårnet. Eksempel på en eventside til at prøve bevægelse.</p>
    <a class="btn" href="#">Se programmet</a> <a class="btn ghost" href="#" style="margin-left:8px">Praktisk info</a>
  </div>
</section>
<section class="wrap stats">
  <div><strong data-counter>12.000</strong>gæster sidste år</div>
  <div><strong data-counter>48</strong>arrangementer</div>
  <div><strong data-counter>96%</strong>vil komme igen</div>
</section>
<section class="events"><div class="wrap">
  <h2>Weekendens program</h2><p class="lead">Et udpluk af arrangementerne. Klik for at læse mere.</p>
  <div class="grid" data-horizontal>
    ${events
      .map(
        ([t, s, a, b]) =>
          `<article class="card" data-card><img src="${img(a, b, t.split(" ")[0])}" alt="${t}"><div class="body"><h3>${t}</h3><span>${s}</span></div></article>`,
      )
      .join("\n    ")}
  </div>
</div></section>
<section class="wrap story">
  <img src="${img("#1d4e89", "#14213d", "Fyret")}" alt="Fyrtårnet om aftenen">
  <div><h2>Lys i fyret, lyd over vandet</h2><p>Lørdag aften spiller tre lokale bands i og omkring det gamle fyrtårn. Tag et tæppe med, og find en plads i klitten.</p><a class="btn" href="#">Læs om koncerten</a></div>
</section>
<section class="cta"><div class="wrap"><h2>Vi ses ved vandet</h2><p>Billetter til hele weekenden koster 195 kr.</p><a class="btn" href="#">Køb billet</a></div></section>
</main>
<footer><div class="wrap">Kystens Dage er en opdigtet demo · Lavet i Inspo Studio</div></footer>
</body></html>`;
