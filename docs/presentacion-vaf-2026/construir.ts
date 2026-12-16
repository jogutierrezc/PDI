/* Arma el .pptx: valida el guion con el esquema de Pilo, verifica cada cifra contra las fuentes,
   hace la revisión final y exporta con el mismo exportador de la aplicación.
   Uso: npx vite-node docs/presentacion-vaf-2026/construir.ts <deck.ts> <carpeta-con-textos-de-fuentes> <salida.pptx> */

import fs from "node:fs";
import path from "node:path";
import Pptx from "pptxgenjs";
import { validarPresentacion } from "../../supabase/functions/pilo-presentaciones/esquema";
import { verificarPresentacion } from "../../supabase/functions/pilo-presentaciones/verificar";
import { revisarPresentacion } from "../../supabase/functions/pilo-presentaciones/revision";
import { construirPptx } from "../../src/modules/informes/presentacion/exportarPptx";
import { fondoDe } from "../../supabase/functions/pilo-presentaciones/esquema";
import { animarPptx } from "./animar-pptx";

const [, , archivoDeck, carpetaFuentes, salida] = process.argv;
const { deck } = (await import(path.resolve(archivoDeck))) as { deck: unknown };
const textos = fs.readdirSync(carpetaFuentes).filter((f) => f.endsWith(".txt")).map((f) => fs.readFileSync(path.join(carpetaFuentes, f), "utf8").replace(/[ \t]+/g, " "));
const informe = { fuentes: textos };

const v = validarPresentacion(deck, "institucional");
if (!v.ok) {
  console.error("ERRORES DE ESQUEMA:\n" + v.errores.join("\n"));
  process.exit(1);
}
console.log(`Ajustes del esquema (${v.ajustes.length}):\n` + v.ajustes.map((a) => " · " + a).join("\n"));

const ver = verificarPresentacion(v.presentacion, informe);
console.log(`\nNo verificado (${ver.no_verificado.length}):`);
for (const n of ver.no_verificado) console.log(` · lámina ${n.diapositiva} · ${n.campo} · «${n.valor}» · ${n.motivo}`);
const p = ver.presentacion;
const avisos = revisarPresentacion(p, informe);
console.log(`\nRevisión final (${avisos.length}):\n` + avisos.map((a) => " · " + a).join("\n"));
console.log(`\nLáminas: ${p.diapositivas.length} (de ${v.presentacion.diapositivas.length} validadas)`);

fs.writeFileSync(salida.replace(/\.pptx$/, ".json"), JSON.stringify(p, null, 2));
const fondos: Record<number, string> = {};
for (const n of new Set(p.diapositivas.map(fondoDe))) {
  const buf = fs.readFileSync(path.resolve(__dirname, `../../public/presentaciones/fondo${n}.jpg`));
  fondos[n] = `image/jpeg;base64,${buf.toString("base64")}`;
}
const pres = new Pptx();
construirPptx(pres, p, fondos);
const base = (await pres.write({ outputType: "nodebuffer" })) as Buffer;
const { salida: out, laminas, efectos } = await animarPptx(base);
console.log(`Transición y animación en ${laminas} láminas (${efectos} elementos).`);
fs.writeFileSync(salida, out);
console.log(`\nEscrito ${salida} (${(out.length / 1e6).toFixed(1)} MB)`);
