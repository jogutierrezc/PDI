/* =============================================================================
   Informes Institucionales · la pantalla de la intranet (contrato en README.md).

   Una sola ruta: /admin/informes-gestion/:seccion?
     (sin sección)   quien gestiona (0192): el tablero del ciclo; el resto: su informe
     mi-informe      el editor (?unidad=<id>&s=<n>)
     revision        los informes enviados; Planeación y el destino los devuelven (?informe=<id>)
     consolidador    la Rectoría indexa, valida y redacta con lo de las vicerrectorías y oficinas
     capacitacion    Planeación capacita a Pilo con los informes de 2025
   Tablero, revisión y capacitación son solo de quien gestiona (puedeGestionarInformes,
   espejo de informe_gestiona()); quien no, solo tiene Mi informe y la Vista del informe.
   El consolidador es solo de la Rectoría (plantilla D), según informe_consolidadores (0311).
     vista           Vista Carta y PDF (?unidad=<id>): el informe como saldrá en papel
   ?anio=<n> elige el ciclo (por defecto, el abierto o el más reciente).
   ========================================================================== */

import type { ReactNode } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../../lib/auth";
import { AdminRail, AdminRailTab, AdminShell } from "../admin/components/AdminShell";
import { useCiclos, useInstancias, useMisDestinos, useRequisitos } from "./datos";
import { useEstructuras } from "./mejoras-datos";
import { Consolidador } from "./consolidador/Consolidador";
import { useConsolidadores } from "./consolidador/datos";
import { Capacitacion } from "./ui/Capacitacion";
import { Aviso, Cargando, Vacio } from "./ui/comunes";
import { MiInforme } from "./ui/MiInforme";
import { Estructuras } from "./ui/Estructuras";
import { Revision } from "./ui/Revision";
import { Tablero } from "./ui/Tablero";
import { VistaInforme } from "./vista/VistaInforme";
import { GaleriaAdmin } from "./vista/Galeria";
import { AyudaPilo } from "./guia/AyudaPilo";
import { BannerGuia } from "./guia/BannerGuia";
import { GuiaProvider, useGuia } from "./guia/contexto";
import { GuiaPilo } from "./guia/GuiaPilo";
import "../rankings/layout.css";
import "./informes.css";
import "./responsivo.css";

const BASE = "/admin/informes-gestion";
type Seccion = "tablero" | "mi-informe" | "revision" | "consolidador" | "capacitacion" | "estructuras" | "galeria" | "vista";
const SOLO_GESTION: Seccion[] = ["tablero", "revision", "capacitacion", "estructuras"];
const SECCIONES: Seccion[] = ["tablero", "mi-informe", "revision", "consolidador", "capacitacion", "estructuras", "galeria", "vista"];

const TITULOS: Record<Seccion, [string, string]> = {
  tablero: ["Tablero del ciclo", "Estado por unidad, fecha límite, plantillas y qué cifras se justifican"],
  "mi-informe": ["Mi informe", "Las cifras de UDES en Cifras y del Plan de Desarrollo ya cargadas; usted escribe lo que solo su unidad puede decir"],
  revision: ["Revisión", "Los informes enviados quedan aprobados; Planeación y la unidad destino pueden devolverlos, con una nota por sección"],
  consolidador: ["Consolidador", "La Rectoría reúne lo que escribieron las oficinas, lo valida y Pilo redacta su informe"],
  capacitacion: ["Capacitación de Pilo", "Los informes de 2025 le enseñan a Pilo cómo escribe cada unidad"],
  estructuras: ["Estructuras", "Las plantillas A–D y las estructuras propias, y qué oficinas puede usar cada una"],
  galeria: ["Galería de imágenes", "Las imágenes aprobadas que las unidades pueden elegir como fondo de su portada"],
  vista: ["Vista del informe", "El informe como saldrá en papel, en Carta o A4, con su portada y su PDF"],
};

export function InformesAdmin() {
  return (
    <GuiaProvider>
      <Pantalla />
      <GuiaPilo />
    </GuiaProvider>
  );
}

function Pantalla() {
  const guia = useGuia();
  const { seccion: param } = useParams();
  const { puedeGestionarInformes, hasRole } = useAuth();
  const esAdmin = hasRole("admin");
  const gestiona = puedeGestionarInformes;
  // Quien recibe informes de otras unidades (jefe de la unidad destino) ve la Revisión para devolverlos (0281).
  const destinos = useMisDestinos();
  const recibe = !gestiona && (destinos.data?.length ?? 0) > 0;
  const [params, setParams] = useSearchParams();
  const ciclos = useCiclos();
  // Las estructuras propias (0279) se registran junto a A–D antes de pintar nada que las lea.
  const estructuras = useEstructuras();

  const seccion = (param ?? (gestiona ? "tablero" : "mi-informe")) as Seccion;
  const anio = Number(params.get("anio")) || null;
  const lista = ciclos.data ?? [];
  const ciclo = lista.find((c) => c.anio === anio) ?? lista.find((c) => c.estado === "abierto") ?? lista[0] ?? null;
  const requisitos = useRequisitos(ciclo?.id);
  const instancias = useInstancias(gestiona ? ciclo?.id : undefined);

  // El consolidador es solo de la Rectoría (0311), gestione o no. Mientras carga la respuesta no se redirige.
  const consolidadores = useConsolidadores(ciclo?.id);
  // La administración la ve siempre: si falta abrir el informe de la Rectoría, la pantalla lo dice.
  const consolida = esAdmin || (consolidadores.data?.length ?? 0) > 0;
  const sinConsolidador = seccion === "consolidador" && !consolida && !ciclos.isPending && (!ciclo || !consolidadores.isPending);

  const sinAcceso = sinConsolidador || (seccion === "galeria" && !esAdmin) || (SOLO_GESTION.includes(seccion) && !gestiona && !(seccion === "revision" && (recibe || destinos.isPending)));
  if (!SECCIONES.includes(seccion) || sinAcceso) return <Navigate to={`${BASE}/mi-informe`} replace />;

  const porRevisar = instancias.data?.filter((i) => i.estado === "sent").length;
  const rail = (
    <AdminRail label="Secciones de Informes Institucionales" guia="tabs">
      {gestiona && (
        <AdminRailTab current={seccion === "tablero"} to={BASE}>
          Tablero del ciclo
        </AdminRailTab>
      )}
      <AdminRailTab current={seccion === "mi-informe"} to={`${BASE}/mi-informe`}>
        Mi informe
      </AdminRailTab>
      {(gestiona || recibe) && (
        <AdminRailTab current={seccion === "revision"} to={`${BASE}/revision`} count={gestiona ? porRevisar : undefined}>
          Revisión
        </AdminRailTab>
      )}
      {consolida && (
        <AdminRailTab current={seccion === "consolidador"} to={`${BASE}/consolidador`}>
          Consolidador
        </AdminRailTab>
      )}
      {gestiona && (
        <AdminRailTab current={seccion === "capacitacion"} to={`${BASE}/capacitacion`}>
          Capacitación de Pilo
        </AdminRailTab>
      )}
      {gestiona && (
        <AdminRailTab current={seccion === "estructuras"} to={`${BASE}/estructuras`}>
          Estructuras
        </AdminRailTab>
      )}
      {esAdmin && (
        <AdminRailTab current={seccion === "galeria"} to={`${BASE}/galeria`}>
          Galería de imágenes
        </AdminRailTab>
      )}
      <AdminRailTab current={seccion === "vista"} to={`${BASE}/vista`}>
        Vista del informe
      </AdminRailTab>
      {seccion === "mi-informe" && (
        <AdminRailTab current={guia.abierta} onSelect={() => (guia.abierta ? guia.cerrar() : guia.abrir())}>
          Guía con Pilo
        </AdminRailTab>
      )}
    </AdminRail>
  );

  const fallo = [ciclos.error, requisitos.error].find((e): e is Error => e instanceof Error);
  let cuerpo: ReactNode;
  if (seccion === "capacitacion") {
    cuerpo = <Capacitacion />;
  } else if (seccion === "galeria") {
    cuerpo = <GaleriaAdmin />;
  } else if (seccion === "estructuras") {
    cuerpo = <Estructuras />;
  } else if (fallo) {
    cuerpo = <Aviso error={fallo} />;
  } else if (ciclos.isPending || estructuras.isPending) {
    cuerpo = <Cargando texto="Cargando el ciclo…" />;
  } else if (seccion === "tablero") {
    cuerpo = (
      <Tablero
        ciclo={ciclo}
        ciclos={lista}
        requisitos={requisitos.data ?? []}
        elegirAnio={(a) => {
          const p = new URLSearchParams(params);
          p.set("anio", String(a));
          setParams(p, { replace: true });
        }}
      />
    );
  } else if (!ciclo) {
    cuerpo = <Vacio>Planeación todavía no abre el ciclo del informe de gestión.</Vacio>;
  } else if (seccion === "consolidador") {
    cuerpo = (
      <div data-guia="c-arbol" className="guia-zona">
        <AyudaPilo zona="c-arbol" />
        <Consolidador ciclo={ciclo} />
      </div>
    );
  } else if (seccion === "revision") {
    cuerpo = <Revision ciclo={ciclo} requisitos={requisitos.data ?? []} />;
  } else if (seccion === "vista") {
    cuerpo = <VistaInforme ciclo={ciclo} requisitos={requisitos.data ?? []} />;
  } else {
    cuerpo = <MiInforme ciclo={ciclo} requisitos={requisitos.data ?? []} />;
  }

  const [titulo, descripcion] = TITULOS[seccion];
  return (
    <AdminShell section="informes" kicker={ciclo ? `Informes Institucionales · ${ciclo.anio}` : "Informes Institucionales"} title={titulo} description={descripcion} rail={rail}>
      <div className="rk inf">
        {seccion === "mi-informe" && <BannerGuia />}
        {cuerpo}
      </div>
    </AdminShell>
  );
}

