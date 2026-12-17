// Sektioner i en genereret side, så man kan rette én ad gangen.
// blockElements bruges både her og inde i forhåndsvisningens iframe (via toString), så den skal være selvstændig.

export function blockElements(doc: Document): Element[] {
  const skip = /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|LINK|META)$/;
  const ok = (el: Element) => !skip.test(el.tagName) && (el.textContent || "").trim().length + el.querySelectorAll("img,svg").length > 0;
  const body = doc.body;
  if (!body) return [];
  const main = body.querySelector(":scope > main");
  const out: Element[] = [];
  const kids = Array.prototype.slice.call(body.children) as Element[];
  for (const el of kids) {
    if (el === main) {
      for (const m of Array.prototype.slice.call(main.children) as Element[]) if (ok(m)) out.push(m);
    } else if (ok(el)) out.push(el);
  }
  // En side pakket ind i én enkelt div: gå et niveau ned.
  if (out.length === 1 && out[0].children.length > 1 && out[0].tagName === "DIV") {
    return (Array.prototype.slice.call(out[0].children) as Element[]).filter(ok);
  }
  return out;
}

export function describeBlock(el: Element, i: number) {
  const tag = el.tagName.toLowerCase();
  const name =
    tag === "header" || tag === "nav" ? "Menu" : tag === "footer" ? "Footer" : i <= 1 && el.querySelector("h1") ? "Hero" : "Sektion";
  const heading = el.querySelector("h1,h2,h3")?.textContent?.trim().replace(/\s+/g, " ").slice(0, 40);
  return heading ? `${name}: ${heading}` : `${name} ${i + 1}`;
}

/** Erstatter sektion nr. index med ny HTML og returnerer hele dokumentet. */
export function replaceBlock(html: string, index: number, newHtml: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const block = blockElements(doc)[index];
  if (!block) throw new Error("Sektionen findes ikke længere");
  const tpl = doc.createElement("template");
  tpl.innerHTML = newHtml.trim();
  const nodes = Array.from(tpl.content.childNodes).filter((n) => n.nodeType === 1 || (n.textContent || "").trim());
  if (nodes.length === 0) throw new Error("Claude sendte ingen sektion tilbage");
  block.replaceWith(...nodes);
  const doctype = /^\s*<!doctype[^>]*>/i.exec(html)?.[0] ?? "<!doctype html>";
  return `${doctype}\n${doc.documentElement.outerHTML}`;
}

export function getBlockHtml(html: string, index: number) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return blockElements(doc)[index]?.outerHTML ?? "";
}

/** Script, der lægges i forhåndsvisningen: markerer sektioner ved hover og sender klik til appen. */
export function pickerScript() {
  return `<script data-inspo-picker>(function(){
var blocks=(${blockElements.toString()})(document);var on=false;var box=document.createElement('div');
box.style.cssText='position:absolute;pointer-events:none;z-index:2147483647;outline:3px solid #0ea5e9;background:rgba(14,165,233,.08);display:none;border-radius:4px';
document.documentElement.appendChild(box);
function find(t){for(var i=0;i<blocks.length;i++){if(blocks[i].contains(t))return i}return -1}
function show(i){if(i<0){box.style.display='none';return}var r=blocks[i].getBoundingClientRect();box.style.display='block';box.style.left=(r.left+scrollX)+'px';box.style.top=(r.top+scrollY)+'px';box.style.width=r.width+'px';box.style.height=r.height+'px'}
addEventListener('message',function(e){if(e.data&&e.data.type==='inspo-pick'){on=!!e.data.on;document.documentElement.style.cursor=on?'crosshair':'';if(!on)show(-1);if(typeof e.data.mark==='number'&&!on){show(e.data.mark);box.style.outline='3px solid #34d399';box.style.background='rgba(52,211,153,.06)'}else{box.style.outline='3px solid #0ea5e9';box.style.background='rgba(14,165,233,.08)'}}});
addEventListener('mousemove',function(e){if(on)show(find(e.target))});
addEventListener('click',function(e){if(!on)return;var i=find(e.target);if(i<0)return;e.preventDefault();e.stopPropagation();parent.postMessage({type:'inspo-section',index:i},'*')},true);
})();</script>`;
}
