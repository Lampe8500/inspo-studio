// Eksport af en genereret side: Next.js-projekt (zip), React-komponenter og designtokens.
// Alt kører i browseren ud fra den færdige HTML.

import { blockElements, describeBlock } from "./sections";
import type { Palette } from "./types";

/* ---------- HTML → JSX ---------- */

const ATTR: Record<string, string> = {
  class: "className",
  for: "htmlFor",
  tabindex: "tabIndex",
  readonly: "readOnly",
  maxlength: "maxLength",
  colspan: "colSpan",
  rowspan: "rowSpan",
  autocomplete: "autoComplete",
  autofocus: "autoFocus",
  crossorigin: "crossOrigin",
  srcset: "srcSet",
  enctype: "encType",
  frameborder: "frameBorder",
  allowfullscreen: "allowFullScreen",
  novalidate: "noValidate",
  datetime: "dateTime",
  "xlink:href": "xlinkHref",
  "xml:space": "xmlSpace",
  viewbox: "viewBox",
  preserveaspectratio: "preserveAspectRatio",
};
const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
const BOOL = /^(checked|disabled|selected|hidden|required|multiple|open|autofocus|readonly|novalidate|allowfullscreen|playsinline|muted|loop|autoplay|controls|defer|async)$/i;

/** JS-streng, hvor < og > er escapet, så den ikke forveksles med tags. */
const jsStr = (v: string) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
/** JSX-attributværdi: almindelig "streng", eller {"..."} hvis den indeholder tegn, JSX ikke kan escape. */
const attrValue = (v: string) => (/["\\\n<>{}&]/.test(v) ? `{${jsStr(v)}}` : `"${v}"`);

const camel = (s: string) => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

function attrName(name: string) {
  const lower = name.toLowerCase();
  if (ATTR[lower]) return ATTR[lower];
  if (lower.startsWith("data-") || lower.startsWith("aria-")) return lower;
  if (lower.startsWith("on")) return null; // inline-handlere fjernes
  return name.includes("-") ? camel(name) : name;
}

function styleObject(css: string) {
  const parts = css
    .split(";")
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => {
      const i = d.indexOf(":");
      if (i < 0) return null;
      const prop = d.slice(0, i).trim();
      const val = d.slice(i + 1).trim();
      const key = prop.startsWith("--") ? JSON.stringify(prop) : camel(prop.replace(/^-ms-/, "ms-"));
      return `${key}: ${jsStr(val)}`;
    })
    .filter(Boolean);
  return `{{ ${parts.join(", ")} }}`;
}

const escText = (t: string) => t.replace(/[{}<>]/g, (c) => `{${jsStr(c)}}`);

export function nodeToJsx(node: Node, indent = ""): string {
  if (node.nodeType === 3) {
    const t = node.textContent ?? "";
    if (!t.trim()) return t.includes("\n") ? "" : t ? " " : "";
    return escText(t.replace(/\s+/g, " "));
  }
  if (node.nodeType === 8) {
    const c = (node.textContent ?? "").trim();
    return c ? `{/* ${c.replace(/\*\//g, "* /")} */}` : "";
  }
  if (node.nodeType !== 1) return "";
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (tag === "script") return "";
  const svgTag = el.namespaceURI === "http://www.w3.org/2000/svg" ? el.localName : tag;
  const attrs: string[] = [];
  for (const a of Array.from(el.attributes)) {
    const name = attrName(a.name);
    if (!name) continue;
    if (name === "style") attrs.push(`style=${styleObject(a.value)}`);
    else if (BOOL.test(a.name) && (a.value === "" || a.value.toLowerCase() === a.name.toLowerCase())) attrs.push(name);
    else attrs.push(`${name}=${attrValue(a.value)}`);
  }
  if (tag === "textarea" || tag === "input" || tag === "select") {
    // value/checked uden onChange giver advarsler i React – brug default-varianter.
    for (let i = 0; i < attrs.length; i++) {
      if (attrs[i].startsWith("value=")) attrs[i] = "default" + "V" + attrs[i].slice(1);
      if (attrs[i] === "checked") attrs[i] = "defaultChecked";
    }
  }
  const open = `<${svgTag}${attrs.length ? " " + attrs.join(" ") : ""}`;
  if (VOID.test(tag)) return `${open} />`;
  if (tag === "style") return `<style>{${jsStr(el.textContent ?? "")}}</style>`;
  if (tag === "textarea") return `${open} defaultValue={${jsStr(el.textContent ?? "")}} />`;
  const inner = Array.from(el.childNodes)
    .map((c) => nodeToJsx(c, indent + "  "))
    .filter((s) => s !== "")
    .join("");
  return inner ? `${open}>${inner}</${svgTag}>` : `${open} />`;
}

/* ---------- Opdel i komponenter ---------- */

const pascal = (s: string, fallback: string) => {
  const p = s
    .replace(/æ/gi, "ae")
    .replace(/ø/gi, "oe")
    .replace(/å/gi, "aa")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 ]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
    .join("");
  return /^[A-Z]/.test(p) ? p : fallback;
};

type Part = { name: string; jsx: string; label: string };

function splitPage(doc: Document) {
  const blocks = blockElements(doc);
  const used = new Set<string>();
  const parts: Part[] = blocks.map((b, i) => {
    const label = describeBlock(b, i);
    const [kind, heading] = label.split(":");
    // Sektioner hedder det, deres overskrift siger. Menu, Hero og Footer beholder deres navn.
    let name = pascal(kind.startsWith("Sektion") && heading ? heading : kind.replace(/\s*\d+$/, ""), `Sektion${i + 1}`);
    if (name.length > 28) name = name.slice(0, 28);
    if (used.has(name)) name = `${name}${i + 1}`;
    used.add(name);
    return { name, jsx: nodeToJsx(b), label };
  });
  return { blocks, parts };
}

/** Lille formattering, så JSX'en kan læses: et linjeskift før hvert block-tag. */
function pretty(jsx: string) {
  let depth = 0;
  return jsx
    .replace(/>(<(?!\/?(a|span|strong|em|b|i|br|img|svg|path)\b))/g, ">\n$1")
    .split("\n")
    .map((line) => {
      const closing = /^<\//.test(line);
      if (closing) depth = Math.max(0, depth - 1);
      const out = "    " + "  ".repeat(depth) + line;
      const opens = (line.match(/<[a-zA-Z][^>]*[^/]>/g) || []).length;
      const closes = (line.match(/<\/[a-zA-Z]/g) || []).length;
      if (!closing) depth = Math.max(0, depth + opens - closes);
      else depth = Math.max(0, depth + opens - (closes - 1));
      return out;
    })
    .join("\n");
}

function headInfo(doc: Document) {
  const links = Array.from(doc.querySelectorAll('link[rel="stylesheet"], link[rel="preconnect"]')).map((l) => l.outerHTML);
  const styles = Array.from(doc.querySelectorAll("head style, body > style")).map((s) => s.textContent ?? "").join("\n\n");
  const scripts = Array.from(doc.querySelectorAll("script"));
  const external = scripts.map((s) => s.getAttribute("src")).filter((x): x is string => !!x);
  const inline = scripts
    .filter((s) => !s.getAttribute("src") && !s.hasAttribute("data-inspo-picker"))
    .map((s) => s.textContent ?? "")
    .filter((t) => t.trim());
  const title = doc.title || "Inspo Studio side";
  const comment = Array.from(doc.head.childNodes).find((n) => n.nodeType === 8)?.textContent?.trim() ?? "";
  return { links, styles, external, inline, title, comment, lang: doc.documentElement.lang || "da", bodyClass: doc.body.className };
}

/* ---------- Designtokens ---------- */

export function extractTokens(html: string, palette: Palette) {
  const vars: Record<string, string> = {};
  for (const m of html.matchAll(/(--[a-zA-Z0-9-]+)\s*:\s*([^;}]+)[;}]/g)) {
    if (!vars[m[1]]) vars[m[1]] = m[2].trim();
  }
  const colors: Record<string, { $type: "color"; $value: string; $description?: string }> = {};
  const fonts: Record<string, { $type: "fontFamily"; $value: string }> = {};
  const other: Record<string, { $value: string }> = {};
  for (const [k, v] of Object.entries(vars)) {
    const name = k.slice(2);
    if (/^(#|rgb|hsl|oklch|color\()/i.test(v)) colors[name] = { $type: "color", $value: v };
    else if (/font|family/i.test(name)) fonts[name] = { $type: "fontFamily", $value: v };
    else other[name] = { $value: v };
  }
  palette.colors.forEach((c, i) => {
    const key = `palette-${c.role.toLowerCase().replace("ø", "o")}-${i + 1}`;
    colors[key] ??= { $type: "color", $value: c.hex, $description: `${c.role} fra ${c.from}` };
  });
  palette.fonts.forEach((f) => {
    const key = `palette-${f.role.toLowerCase().replace("ø", "o")}`;
    fonts[key] ??= { $type: "fontFamily", $value: f.family };
  });
  const json = { color: colors, font: fonts, ...(Object.keys(other).length ? { other } : {}) };
  const css =
    ":root {\n" +
    Object.entries(colors).map(([k, v]) => `  --${k}: ${v.$value};`).concat(
      Object.entries(fonts).map(([k, v]) => `  --${k}: ${v.$value};`),
      Object.entries(other).map(([k, v]) => `  --${k}: ${v.$value};`),
    ).join("\n") +
    "\n}\n";
  const theme =
    "@theme {\n" +
    Object.entries(colors).map(([k, v]) => `  --color-${k}: ${v.$value};`).concat(
      Object.entries(fonts).map(([k, v]) => `  --font-${k}: ${v.$value};`),
    ).join("\n") +
    "\n}\n";
  return { json: JSON.stringify(json, null, 2) + "\n", css, theme };
}

/* ---------- Filer ---------- */

export type ExportFile = { path: string; content: string };

export function buildReactFiles(html: string, palette: Palette, projectName: string): ExportFile[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const info = headInfo(doc);
  const { parts } = splitPage(doc);
  const tokens = extractTokens(html, palette);
  const usesTailwindCdn = info.external.some((s) => s.includes("tailwindcss"));
  const otherExternal = info.external.filter((s) => !s.includes("tailwindcss"));

  const files: ExportFile[] = parts.map((p) => ({
    path: `components/${p.name}.tsx`,
    content: `// ${p.label}\nexport function ${p.name}() {\n  return (\n${pretty(p.jsx)}\n  );\n}\n`,
  }));

  const imports = parts.map((p) => `import { ${p.name} } from "@/components/${p.name}";`).join("\n");
  const hasScripts = info.inline.length > 0 || otherExternal.length > 0;
  files.push({
    path: "app/page.tsx",
    content:
      `${imports}\n${hasScripts ? 'import { PageScripts } from "@/components/PageScripts";\n' : ""}\n` +
      `export default function Page() {\n  return (\n    <>\n      <main>\n` +
      parts.map((p) => `        <${p.name} />`).join("\n") +
      `\n      </main>\n${hasScripts ? "      <PageScripts />\n" : ""}    </>\n  );\n}\n`,
  });

  const fontHrefs = info.links
    .map((l) => /href="([^"]+)"/.exec(l)?.[1])
    .filter((h): h is string => !!h && h.includes("fonts.googleapis.com/css"));
  files.push({
    path: "app/layout.tsx",
    content:
      `import type { Metadata } from "next";\nimport "./globals.css";\n\n` +
      `export const metadata: Metadata = { title: ${JSON.stringify(info.title)} };\n\n` +
      `export default function RootLayout({ children }: { children: React.ReactNode }) {\n` +
      `  return (\n    <html lang=${JSON.stringify(info.lang)}>\n      <head>\n` +
      fontHrefs.map((h) => `        <link rel="stylesheet" href=${JSON.stringify(h)} />`).join("\n") +
      `\n      </head>\n      <body${info.bodyClass ? ` className=${JSON.stringify(info.bodyClass)}` : ""}>{children}</body>\n    </html>\n  );\n}\n`,
  });

  files.push({
    path: "app/globals.css",
    content:
      (usesTailwindCdn ? '@import "tailwindcss";\n\n' : "") +
      `/* Designtokens */\n${tokens.css}\n${usesTailwindCdn ? tokens.theme + "\n" : ""}/* Fra den genererede side */\n${info.styles}\n`,
  });

  if (hasScripts) {
    files.push({
      path: "components/PageScripts.tsx",
      content:
        `"use client";\n\nimport Script from "next/script";\n\n` +
        `// Scripts fra den genererede side (mobilmenu, bevægelse m.m.).\n` +
        `export function PageScripts() {\n  return (\n    <>\n` +
        otherExternal.map((s) => `      <Script src=${JSON.stringify(s)} strategy="afterInteractive" />`).join("\n") +
        (info.inline.length ? `\n      <Script id="page-scripts" src="/page-scripts.js" strategy="afterInteractive" />` : "") +
        `\n    </>\n  );\n}\n`,
    });
    if (info.inline.length) files.push({ path: "public/page-scripts.js", content: info.inline.join("\n\n;\n") + "\n" });
  }

  files.push({ path: "design-tokens.json", content: tokens.json });
  files.push({
    path: "LÆS-MIG.md",
    content:
      `# ${projectName}\n\nEksporteret fra Inspo Studio.\n\n` +
      `Læg mapperne ind i et Next.js-projekt (App Router):\n\n` +
      "```bash\nnpx create-next-app@latest min-side --ts --app --tailwind --no-src-dir --import-alias \"@/*\"\n```\n\n" +
      `Kopiér så \`app/\`, \`components/\`${hasScripts && info.inline.length ? ", `public/`" : ""} og \`design-tokens.json\` ind, og kør \`npm run dev\`.\n\n` +
      `- Hver sektion er sin egen komponent i \`components/\`.\n` +
      `- Farver og fonte ligger som CSS-variabler i \`app/globals.css\` og som designtokens (W3C-format) i \`design-tokens.json\`.\n` +
      (usesTailwindCdn ? "- Siden brugte Tailwind fra et CDN. Her bruges den installerede Tailwind i stedet.\n" : "") +
      (hasScripts ? "- Scripts (fx mobilmenu og bevægelse) køres fra `components/PageScripts.tsx`.\n" : "") +
      (info.comment ? `\n## Designsystem\n\n\`\`\`\n${info.comment}\n\`\`\`\n` : ""),
  });
  return files;
}

/* ---------- Zip (uden komprimering) ---------- */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(data: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function zip(files: ExportFile[]) {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.path);
    const data = enc.encode(f.content);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 filnavne
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    chunks.push(new Uint8Array(local.buffer), name, data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);
    cen.setUint16(4, 20, true);
    cen.setUint16(6, 20, true);
    cen.setUint16(8, 0x0800, true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, data.length, true);
    cen.setUint32(24, data.length, true);
    cen.setUint16(28, name.length, true);
    cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cenSize = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, cenSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)] as BlobPart[], { type: "application/zip" });
}

export function downloadBlob(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "oe")
    .replace(/å/g, "aa")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "side";
