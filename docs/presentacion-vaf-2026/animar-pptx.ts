/* Transiciones y animaciones de entrada para un .pptx ya generado.
   · Transición entre láminas: fundido rápido (la misma en todas: la presentación se siente de una pieza).
   · Entrada de los elementos: aparición suave, sin clics: arrancan solos al mostrarse la lámina, escalonados
     (≈70 ms entre uno y otro, tope de 1,2 s en total) y cada uno dura 400 ms. En orden de capa: primero el título.
   PowerPoint los muestra en el panel «Animaciones» y se pueden quitar allí. */

import JSZip from "jszip";

const DUR_MS = 400;
const PASO_MS = 70;
const TOPE_MS = 1200;

function efecto(id: number, spid: string, delay: number): string {
  return `<p:par><p:cTn id="${id}" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" nodeType="withEffect"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst>` +
    `<p:set><p:cBhvr><p:cTn id="${id + 1}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>` +
    `<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="${id + 2}" dur="${DUR_MS}"/><p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl></p:cBhvr></p:animEffect>` +
    `</p:childTnLst></p:cTn></p:par>`;
}

function timing(ids: string[]): string {
  if (!ids.length) return "";
  const paso = Math.min(PASO_MS, Math.floor(TOPE_MS / Math.max(ids.length, 1)));
  let n = 5;
  const efectos = ids.map((spid, i) => {
    const x = efecto(n, spid, i * paso);
    n += 3;
    return x;
  }).join("");
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>` +
    `<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>` +
    `<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>` +
    `<p:par><p:cTn id="4" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>${efectos}</p:childTnLst></p:cTn></p:par>` +
    `</p:childTnLst></p:cTn></p:par>` +
    `</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>` +
    `</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`;
}

/** Los ids de los elementos de primer nivel de la lámina, en orden de capa. */
function idsDe(xml: string): string[] {
  const arbol = xml.match(/<p:spTree>([\s\S]*)<\/p:spTree>/)?.[1] ?? "";
  const ids: string[] = [];
  const re = /<p:(sp|pic|graphicFrame|cxnSp)>[\s\S]*?<p:cNvPr id="(\d+)"/g;
  let m: RegExpExecArray | null;
  let pos = 0;
  // Se recorre por bloques de primer nivel para no contar los hijos de un grupo.
  while ((m = re.exec(arbol.slice(pos))) !== null) {
    ids.push(m[2]);
    const cierre = arbol.indexOf(`</p:${m[1]}>`, pos + m.index);
    pos = cierre < 0 ? arbol.length : cierre + m[1].length + 5;
    re.lastIndex = 0;
  }
  return ids;
}

export async function animarPptx(buffer: Buffer): Promise<{ salida: Buffer; laminas: number; efectos: number }> {
  const zip = await JSZip.loadAsync(buffer);
  let laminas = 0;
  let efectos = 0;
  for (const nombre of Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))) {
    let xml = await zip.file(nombre)!.async("string");
    if (xml.includes("<p:timing") || xml.includes("<p:transition")) continue;
    const ids = idsDe(xml);
    const extra = `<p:transition spd="fast"><p:fade/></p:transition>${timing(ids)}`;
    const cierre = xml.match(/<\/p:clrMapOvr>/) ? "</p:clrMapOvr>" : null;
    xml = cierre ? xml.replace(cierre, cierre + extra) : xml.replace("</p:cSld>", `</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${extra}`);
    zip.file(nombre, xml);
    laminas += 1;
    efectos += ids.length;
  }
  return { salida: (await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" })) as Buffer, laminas, efectos };
}
