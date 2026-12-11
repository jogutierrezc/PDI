/* =============================================================================
   Enrutado del portal.
   Las pantallas internas se cargan bajo demanda: quien solo consulta el tablero
   público nunca descarga el módulo de administración.

   La guarda de rutas decide qué *interfaz* se muestra. La autorización de
   verdad está en las políticas RLS de la base de datos; aquí solo se evita que
   alguien llegue a una pantalla llena de botones que no puede usar.
   ========================================================================== */

import { Suspense, lazy } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { BASE as ALERTAS } from "./modules/alertas/contexto";
import { ScrollManager } from "./components/layout/ScrollManager";
import { TourProvider } from "./components/tour/TourProvider";
import { TourFab } from "./components/tour/TourFab";
import { PiloAi } from "./components/pilo/ai/PiloAi";
import { AlertaEmergencia } from "./components/alertas/AlertaEmergencia";
import { GuardiaPortales } from "./modules/admin/portales-publicos/GuardiaPortales";
import { LimitePorRuta } from "./modules/errores/LimiteDeErrores";
import { useAuth } from "./lib/auth";
import type { AdminScreen, AppRole } from "./types/database";
import type { ReactElement } from "react";

import { Home } from "./routes/Home";
const Launcher = lazy(() => import("./modules/admin/launcher/Launcher").then((m) => ({ default: m.Launcher })));
const PlaneacionHome = lazy(() => import("./modules/planeacion/PlaneacionHome").then((m) => ({ default: m.PlaneacionHome })));
const TeamPage = lazy(() => import("./modules/planeacion/TeamPage").then((m) => ({ default: m.TeamPage })));
const ContactosPublico = lazy(() => import("./modules/internacionalizacion/contactos/publico/ContactosPublico").then((m) => ({ default: m.ContactosPublico })));
const Firmante = lazy(() => import("./modules/internacionalizacion/firma/Firmante").then((m) => ({ default: m.Firmante })));
const FirmaMovil = lazy(() => import("./modules/internacionalizacion/firma/Movil").then((m) => ({ default: m.Movil })));
const VerificarFirma = lazy(() => import("./modules/internacionalizacion/firma/Verificar").then((m) => ({ default: m.Verificar })));
const AskPilo = lazy(() => import("./modules/pregunta/AskPilo").then((m) => ({ default: m.AskPilo })));
const ObsEmbed = lazy(() => import("./modules/obs-embed/ObsEmbed").then((m) => ({ default: m.ObsEmbed })));
const PiloEmbed = lazy(() => import("./modules/pilo-embed/PiloEmbed").then((m) => ({ default: m.PiloEmbed })));
const AgentesApp = lazy(() => import("./modules/agentes/AgentesApp").then((m) => ({ default: m.AgentesApp })));
const PiloApp = lazy(() => import("./modules/pilo-app/PiloApp").then((m) => ({ default: m.PiloApp })));
const PiloWork = lazy(() => import("./modules/pilo-work/PiloWork").then((m) => ({ default: m.PiloWork })));
const PiloEliminar = lazy(() => import("./modules/pilo-app/privacidad/EliminarPage").then((m) => ({ default: m.EliminarPage })));
const PiloContigo = lazy(() => import("./modules/pilo-app/contigo/AcudientePage").then((m) => ({ default: m.AcudientePage })));
const PiloContigoPermiso = lazy(() => import("./modules/pilo-app/contigo/PermisoPage").then((m) => ({ default: m.PermisoPage })));
const PiloPolicy = lazy(() => import("./modules/pilo-app/terms/PolicyPage").then((m) => ({ default: m.PolicyPage })));

const Dashboard = lazy(() => import("./routes/Dashboard").then((m) => ({ default: m.Dashboard })));
const NotFound = lazy(() => import("./routes/NotFound").then((m) => ({ default: m.NotFound })));
const Forbidden = lazy(() => import("./routes/NotFound").then((m) => ({ default: m.Forbidden })));
const PaginaError = lazy(() => import("./modules/errores/PaginaError").then((m) => ({ default: m.PaginaError })));
const ImplementationPortal = lazy(() =>
  import("./modules/implementation/ImplementationPortal").then((m) => ({ default: m.ImplementationPortal })),
);
const PillarViewer = lazy(() =>
  import("./modules/pillar-viewer/PillarViewer").then((m) => ({ default: m.PillarViewer })),
);
const PillarScorecard = lazy(() =>
  import("./routes/PillarScorecard").then((m) => ({ default: m.PillarScorecard })),
);
const SdgPortal = lazy(() =>
  import("./modules/ods/SdgPortal").then((m) => ({ default: m.SdgPortal })),
);
const CampusPortal = lazy(() =>
  import("./modules/campus/CampusPortal").then((m) => ({ default: m.CampusPortal })),
);
const FacultyPortal = lazy(() =>
  import("./modules/facultades/FacultyPortal").then((m) => ({ default: m.FacultyPortal })),
);
const FacultyDetail = lazy(() =>
  import("./modules/facultades/FacultyDetail").then((m) => ({ default: m.FacultyDetail })),
);
const TechDevelopment = lazy(() =>
  import("./routes/TechDevelopment").then((m) => ({ default: m.TechDevelopment })),
);
const WebProjects = lazy(() =>
  import("./modules/admin/desarrollo/WebProjects").then((m) => ({ default: m.WebProjects })),
);
const BudgetAdmin = lazy(() =>
  import("./modules/admin/presupuesto/BudgetAdmin").then((m) => ({ default: m.BudgetAdmin })),
);
const ProjectsAdmin = lazy(() =>
  import("./modules/admin/proyectos/ProjectsAdmin").then((m) => ({ default: m.ProjectsAdmin })),
);
const FacultyAdmin = lazy(() =>
  import("./modules/admin/facultades/FacultyAdmin").then((m) => ({ default: m.FacultyAdmin })),
);
const CampusImport = lazy(() =>
  import("./modules/admin/campus/CampusImport").then((m) => ({ default: m.CampusImport })),
);
const StructureNormalize = lazy(() =>
  import("./modules/admin/estructura/StructureNormalize").then((m) => ({
    default: m.StructureNormalize,
  })),
);
const SostenibleHome = lazy(() => import("./modules/sostenible/SostenibleHome").then((m) => ({ default: m.SostenibleHome })));
const SostenibleTablero = lazy(() => import("./modules/sostenible/SostenibleTablero").then((m) => ({ default: m.SostenibleTablero })));
const SostenibleRanking = lazy(() => import("./modules/sostenible/SostenibleRanking").then((m) => ({ default: m.SostenibleRanking })));
const RankingsAdmin = lazy(() => import("./modules/rankings/RankingsAdmin").then((m) => ({ default: m.RankingsAdmin })));
const ReporteOficina = lazy(() => import("./modules/rankings/reporte/ui/ReporteOficina").then((m) => ({ default: m.ReporteOficina })));
const UiGreenMios = lazy(() => import("./modules/rankings/uigreen/ui/UiGreen").then((m) => ({ default: m.UiGreenMios })));
const InformePublico = lazy(() => import("./modules/rankings/publica/InformePublico").then((m) => ({ default: m.InformePublico })));
const OdsPortal = lazy(() => import("./modules/sostenible/OdsPortal").then((m) => ({ default: m.OdsPortal })));
const OdsReport = lazy(() => import("./modules/sostenible/OdsReport").then((m) => ({ default: m.OdsReport })));
const OdsRector = lazy(() => import("./modules/sostenible/OdsRector").then((m) => ({ default: m.OdsRector })));
const OdsBulletin = lazy(() => import("./modules/sostenible/OdsBulletin").then((m) => ({ default: m.OdsBulletin })));
const OdsEvidence = lazy(() => import("./modules/sostenible/OdsEvidence").then((m) => ({ default: m.OdsEvidence })));
const SostenibleCategory =lazy(() => import("./modules/sostenible/SostenibleRanking").then((m) => ({ default: m.SostenibleCategory })));
// UI GreenMetric público (U3): la puerta decide entre la página nueva y la de siempre; la hoja de evidencia va aparte.
const RankingPublico = lazy(() => import("./modules/rankings/uigreen/publico/RankingPublico").then((m) => ({ default: m.RankingPublico })));
const CategoriaPublica = lazy(() => import("./modules/rankings/uigreen/publico/RankingPublico").then((m) => ({ default: m.CategoriaPublica })));
const UgmHoja = lazy(() => import("./modules/rankings/uigreen/publico/Hoja").then((m) => ({ default: m.Hoja })));
const OpenDataPortal = lazy(() =>
  import("./modules/datos-abiertos/OpenDataPortal").then((m) => ({ default: m.OpenDataPortal })),
);
const OpenDataReport = lazy(() =>
  import("./modules/datos-abiertos/OpenDataReport").then((m) => ({ default: m.OpenDataReport })),
);
const IntranetBulletinPage = lazy(() =>
  import("./modules/boletin/BulletinViewer").then((m) => ({ default: m.IntranetBulletinPage })),
);
const ImpactoAdmin = lazy(() =>
  import("./modules/impacto/ImpactoAdmin").then((m) => ({ default: m.ImpactoAdmin })),
);
const ImpactReportPrint = lazy(() =>
  import("./modules/impacto/informe/ReportPrintPage").then((m) => ({ default: m.ReportPrintPage })),
);
const BoardsAdmin = lazy(() =>
  import("./modules/tableros/BoardsAdmin").then((m) => ({ default: m.BoardsAdmin })),
);
const BoardWorkshop = lazy(() =>
  import("./modules/tableros/BoardWorkshop").then((m) => ({ default: m.BoardWorkshop })),
);
const BoardPage = lazy(() =>
  import("./modules/tableros/BoardPage").then((m) => ({ default: m.BoardPage })),
);
const ObservatoryHub = lazy(() =>
  import("./modules/datos-abiertos/observatorio/Observatory").then((m) => ({ default: m.ObservatoryHub })),
);
const ObservatoryTopic = lazy(() =>
  import("./modules/datos-abiertos/observatorio/Observatory").then((m) => ({ default: m.ObservatoryTopic })),
);
const PresentacionInstitucional = lazy(() =>
  import("./modules/datos-abiertos/observatorio/presentacion/PresentacionInstitucional").then((m) => ({ default: m.PresentacionInstitucional })),
);
const ObservatorioPagina = lazy(() =>
  import("./modules/datos-abiertos/observatorio/ObservatorioPagina").then((m) => ({ default: m.ObservatorioPagina })),
);
const PublicBulletinPage = lazy(() =>
  import("./modules/boletin/BulletinViewer").then((m) => ({ default: m.PublicBulletinPage })),
);
const PublicBulletinList = lazy(() =>
  import("./modules/boletin/BulletinViewer").then((m) => ({ default: m.PublicBulletinList })),
);
const OdAdmin = lazy(() =>
  import("./modules/admin/udes-en-cifras/OdAdmin").then((m) => ({ default: m.OdAdmin })),
);
const VisorObservatorio = lazy(() =>
  import("./modules/admin/observatorio/visor/VisorObservatorio").then((m) => ({ default: m.VisorObservatorio })),
);
const ObsAdmin = lazy(() =>
  import("./modules/admin/observatorio/ObsAdmin").then((m) => ({ default: m.ObsAdmin })),
);
const ObsBulletinPage = lazy(() =>
  import("./modules/admin/observatorio/ObsBulletinPage").then((m) => ({ default: m.ObsBulletinPage })),
);
const LoginPortal = lazy(() => import("./modules/login/LoginPortal").then((m) => ({ default: m.LoginPortal })));
const PillarManagement = lazy(() =>
  import("./modules/admin/gestion-pilares/PillarManagement").then((m) => ({ default: m.PillarManagement })),
);
const PillarConfigurator = lazy(() =>
  import("./modules/admin/gestion-pilares/PillarConfigurator").then((m) => ({ default: m.PillarConfigurator })),
);
const GlobalParameters = lazy(() =>
  import("./modules/admin/parametros/GlobalParameters").then((m) => ({ default: m.GlobalParameters })),
);
const DocumentPortal = lazy(() =>
  import("./modules/documentos/DocumentPortal").then((m) => ({ default: m.DocumentPortal })),
);
const CollectionPage = lazy(() =>
  import("./modules/documentos/CollectionPage").then((m) => ({ default: m.CollectionPage })),
);
const DocViewerPage = lazy(() =>
  import("./modules/documentos/visor/DocViewerPage").then((m) => ({ default: m.DocViewerPage })),
);
const DocumentsAdmin = lazy(() =>
  import("./modules/admin/documentos/DocumentsAdmin").then((m) => ({ default: m.DocumentsAdmin })),
);
const OfficePageAdmin = lazy(() =>
  import("./modules/admin/pagina/OfficePageAdmin").then((m) => ({ default: m.OfficePageAdmin })),
);
const UserManagement = lazy(() =>
  import("./modules/admin/usuarios/UserManagement").then((m) => ({ default: m.UserManagement })),
);
const PiloAiSettings = lazy(() =>
  import("./modules/admin/pilo/PiloAiSettings").then((m) => ({ default: m.PiloAiSettings })),
);
const PiloEnsenanzaSettings = lazy(() =>
  import("./modules/admin/pilo-ensenanza/PiloEnsenanza").then((m) => ({ default: m.PiloEnsenanzaSettings })),
);
const PortalesPublicos = lazy(() => import("./modules/admin/portales-publicos/PortalesPublicos").then((m) => ({ default: m.PortalesPublicos })));
const PiloWorkSettings = lazy(() => import("./modules/admin/pilo-work/PiloWorkSettings").then((m) => ({ default: m.PiloWorkSettings })));
const PiloCapacitacionPage = lazy(() =>
  import("./modules/admin/pilo-capacitacion/PiloCapacitacion").then((m) => ({ default: m.PiloCapacitacionPage })),
);
const PiloPresentation = lazy(() =>
  import("./modules/admin/pilo/presentacion/Presentation").then((m) => ({ default: m.Presentation })),
);
const OfferPage = lazy(() => import("./modules/oferta/OfferPage").then((m) => ({ default: m.OfferPage })));
const ImpactPortalHome = lazy(() =>
  import("./modules/impacto/portal/PortalHome").then((m) => ({ default: m.PortalHome })),
);
const ImpactPortalFunction = lazy(() =>
  import("./modules/impacto/portal/PortalFunction").then((m) => ({ default: m.PortalFunction })),
);
const ImpactPortalFaculties = lazy(() =>
  import("./modules/impacto/portal/PortalFaculty").then((m) => ({ default: m.PortalFaculties })),
);
const ImpactPortalFaculty = lazy(() =>
  import("./modules/impacto/portal/PortalFaculty").then((m) => ({ default: m.PortalFaculty })),
);
const ImpactPortalPrograms = lazy(() =>
  import("./modules/impacto/portal/PortalPrograms").then((m) => ({ default: m.PortalPrograms })),
);
const ImpactVicerrectoriaBulletin = lazy(() =>
  import("./modules/impacto/boletin/ImpactBulletin").then((m) => ({ default: m.VicerrectoriaBulletinPage })),
);
const ImpactProgramBulletin = lazy(() =>
  import("./modules/impacto/boletin/ImpactBulletin").then((m) => ({ default: m.ProgramBulletinPage })),
);
const ImpactPortalProgram = lazy(() =>
  import("./modules/impacto/portal/PortalProgram").then((m) => ({ default: m.PortalProgram })),
);
const InstitutionView = lazy(() =>
  import("./modules/admin/institucion/InstitutionView").then((m) => ({ default: m.InstitutionView })),
);
const DataTransfer = lazy(() =>
  import("./modules/admin/traslado/DataTransfer").then((m) => ({ default: m.DataTransfer })),
);
const Correos = lazy(() =>
  import("./modules/admin/correos/Correos").then((m) => ({ default: m.Correos })),
);
const CmsPortales = lazy(() =>
  import("./modules/admin/cms/CmsPortales").then((m) => ({ default: m.CmsPortales })),
);
const SostenibleCms = lazy(() =>
  import("./modules/admin/cms/SostenibleCms").then((m) => ({ default: m.SostenibleCms })),
);
const PaginaPublica = lazy(() =>
  import("./modules/admin/cms/PaginaPublica").then((m) => ({ default: m.PaginaPublica })),
);
const Rutas = lazy(() => import("./modules/rutas/Rutas").then((m) => ({ default: m.Rutas })));
const RutasPublico = lazy(() => import("./modules/rutas/RutasPublico").then((m) => ({ default: m.RutasPublico })));
const UDrive = lazy(() => import("./modules/udrive/ui/UDrive").then((m) => ({ default: m.UDrive })));
const GestionMaster = lazy(() => import("./modules/gestion-master/GestionMaster").then((m) => ({ default: m.GestionMaster })));
const PlaneacionSeguimiento = lazy(() => import("./modules/planeacion-seguimiento/PlaneacionSeguimiento").then((m) => ({ default: m.PlaneacionSeguimiento })));
const PsDemo = import.meta.env.DEV ? lazy(() => import("./modules/planeacion-seguimiento/Demo").then((m) => ({ default: m.PsDemo }))) : null;
const CumplimientoTipologia = lazy(() => import("./modules/cumplimiento-tipologia/CumplimientoTipologia").then((m) => ({ default: m.CumplimientoTipologia })));
const ProgramasEnCifras = lazy(() => import("./modules/programas-en-cifras/ui/ProgramasEnCifras").then((m) => ({ default: m.ProgramasEnCifras })));
const Encuestas = lazy(() => import("./modules/encuestas/ui/Encuestas").then((m) => ({ default: m.Encuestas })));
const EncuestaPublica = lazy(() => import("./modules/encuestas/publico/EncuestaPublica").then((m) => ({ default: m.EncuestaPublica })));
const DatosSostenibilidad = lazy(() => import("./modules/datos-sostenibilidad/ui/DatosSostenibilidad").then((m) => ({ default: m.DatosSostenibilidad })));
const Internacionalizacion = lazy(() =>
  import("./modules/internacionalizacion/ui/Internacionalizacion").then((m) => ({ default: m.Internacionalizacion })),
);
const InformesAdmin = lazy(() => import("./modules/informes/InformesAdmin").then((m) => ({ default: m.InformesAdmin })));
const MonitorAlertas = lazy(() => import("./modules/monitor/MonitorAlertas").then((m) => ({ default: m.MonitorAlertas })));
// Portal de alertas tempranas: el Monitor como portal propio (la dirección está en modules/alertas/contexto.ts).
const AlertasMarco = lazy(() => import("./modules/alertas/Marco").then((m) => ({ default: m.Marco })));
const AlertasInicio = lazy(() => import("./modules/alertas/Inicio").then((m) => ({ default: m.Inicio })));
const AlertasPanorama = lazy(() => import("./modules/alertas/Panorama").then((m) => ({ default: m.Panorama })));
const AlertasRiesgo = lazy(() => import("./modules/alertas/Riesgo").then((m) => ({ default: m.Riesgo })));
const AlertasEstudiantes = lazy(() => import("./modules/alertas/Estudiantes").then((m) => ({ default: m.Estudiantes })));
const AlertasEstudiante = lazy(() => import("./modules/alertas/Estudiante").then((m) => ({ default: m.Estudiante })));
const AlertasCursos = lazy(() => import("./modules/alertas/Cursos").then((m) => ({ default: m.Cursos })));
const AlertasMetodo = lazy(() => import("./modules/alertas/Metodo").then((m) => ({ default: m.Metodo })));
const Warehouse = lazy(() => import("./modules/warehouse/Warehouse").then((m) => ({ default: m.Warehouse })));
const ReportesInstitucionales = lazy(() =>
  import("./modules/reportes/ReportesInstitucionales").then((m) => ({ default: m.ReportesInstitucionales })),
);

/** Puerta de las rutas internas. Recuerda a dónde iba la persona.
 *  `screen` es la pantalla del menú: un rol de acceso que no la tiene tampoco
 *  entra escribiendo la dirección a mano. */
function RequireRole({
  minimum,
  screen,
  children,
}: {
  minimum: AppRole;
  screen?: AdminScreen;
  children: ReactElement;
}) {
  const { loading, profile, hasRole, canSee } = useAuth();
  const location = useLocation();

  // Sin esto, recargar una ruta de intranet rebotaría al login durante el
  // instante en que aún se está resolviendo la sesión guardada.
  if (loading) return <RouteFallback />;

  if (!profile) {
    return <Navigate to="/acceso-intranet" replace state={{ from: location.pathname }} />;
  }

  if (!hasRole(minimum) || (screen && !canSee(screen))) {
    return <Navigate to="/sin-permiso" replace state={{ from: location.pathname }} />;
  }

  return children;
}

/**
 * /admin a secas: la primera pantalla que esta persona puede abrir. Antes no
 * existía y el botón «Intranet» terminaba en «No encontrada».
 */
/** /admin: el lanzador, lo primero al entrar a la intranet. */
function AdminHome() {
  const { loading, profile } = useAuth();
  const location = useLocation();
  if (loading) return <RouteFallback />;
  if (!profile) return <Navigate to="/acceso-intranet" replace state={{ from: location.pathname }} />;
  return <Launcher />;
}

/** Marca de carga discreta. */
export function RouteFallback() {
  return (
    <div className="route-fallback" role="status" aria-live="polite">
      <span className="route-fallback__spinner" aria-hidden="true" />
      <span className="sr-only">Cargando…</span>
    </div>
  );
}

export default function App() {
  return (
    <TourProvider>
      <ScrollManager />
      {/* La capa de emergencias (0138): dormida hasta que Aluna declare una, y entonces cubre cualquier página. */}
      <AlertaEmergencia />
      <Suspense fallback={<RouteFallback />}>
        {/* Portales deshabilitados desde la intranet (0263): mantenimiento para el público, franja de aviso para la administración. Falla abierta. */}
        <GuardiaPortales>
        <LimitePorRuta>
        <Routes>
          {/* La portada es el portal de Planeación; el PDI vive en /pdi. */}
          <Route path="/" element={<PlaneacionHome />} />
          <Route path="/pdi" element={<Home />} />
          <Route path="/equipo" element={<TeamPage />} />
          <Route path="/pregunta" element={<AskPilo />} />
          {/* La ruta del bus UDES para el público (migración 0140): sin iniciar sesión, solo ruta, paradas y horario. */}
          <Route path="/rutas" element={<RutasPublico />} />
          {/* Contactos (0167): el enlace de invitación de Internacionalización; sin iniciar sesión, con el token como llave. */}
          <Route path="/contactos/i/:token" element={<ContactosPublico />} />
          {/* Firma electrónica de convenios (0258): páginas públicas sin sesión; el token del enlace es la llave. */}
          <Route path="/firma/movil/:token" element={<FirmaMovil />} />
          <Route path="/firma/:token" element={<Firmante />} />
          <Route path="/verificar" element={<VerificarFirma />} />
          <Route path="/verificar/:codigo" element={<VerificarFirma />} />
          <Route path="/encuesta/:slug" element={<EncuestaPublica />} />
          {/* El chat emergente de Pilo, para verse dentro de un marco en otros portales (public/pilo.js). */}
          <Route path="/pilo-embed" element={<PiloEmbed />} />
          {/* El Observatorio insertado en otras páginas (public/obs.js): ruta aislada, sin menú ni cabecera. */}
          <Route path="/obs-embed" element={<ObsEmbed />} />
          {/* Mr. Pilo en Enseñanza (0113): la misma página y el mismo chat emergente, en su propio espacio. */}
          <Route path="/pilo-ensenanza" element={<AskPilo key="ensenanza" space="ensenanza" />} />
          <Route path="/pilo-ensenanza-embed" element={<PiloEmbed key="ensenanza" space="ensenanza" />} />
          {/* La app móvil de Mr. Pilo (PWA): /app, /app/universidad y /app/ensenanza. Una sola ruta, para que
              cambiar de Pilo no desmonte la app ni corte el vuelo de la bienvenida. */}
          <Route path="/app/*" element={<PiloApp />} />
          {/* Pilo at Work (PWA de escritorio): /work, solo para personas con un rol asignado. */}
          <Route path="/work/*" element={<PiloWork />} />
          {/* El Portal de agentes: aparte de la intranet, con su propio marco, ingreso y guardia (0181). */}
          <Route path="/agentes/*" element={<AgentesApp />} />
          {/* La política de uso de Mr. Pilo: un documento público, enlazable por sección (#p1…#p6). */}
          <Route path="/pilo-politica" element={<PiloPolicy />} />
          <Route path="/pilo-eliminar-cuenta" element={<PiloEliminar />} />
          <Route path="/pilo-contigo" element={<PiloContigo />} />
          <Route path="/pilo-contigo/permiso" element={<PiloContigoPermiso />} />
          <Route path="/tablero" element={<Dashboard />} />
          <Route path="/tablero/pilar/:slug" element={<PillarScorecard />} />
          <Route path="/implementacion" element={<ImplementationPortal />} />
          <Route path="/implementacion/pilar/:slug" element={<PillarViewer />} />
          <Route path="/ods" element={<SdgPortal />} />
          <Route path="/campus" element={<CampusPortal />} />
          <Route path="/facultades" element={<FacultyPortal />} />
          <Route path="/facultades/:slug" element={<FacultyDetail />} />
          <Route path="/desarrollo-tecnologico" element={<TechDevelopment />} />
          {/* El tablero de una unidad: misma dirección sea privado o público.
              Lo que cambia es a quién le responde la base, no la ruta. */}
          <Route path="/tableros/:unidad/:tablero" element={<BoardPage />} />
          {/* Las páginas publicadas desde CMS Portales (0174). La portada es /portales/:portal y los micrositios, /portales/:portal/ruta/hija. */}
          <Route path="/portales/:portal/*" element={<PaginaPublica />} />
          <Route path="/sostenible" element={<SostenibleCms><SostenibleHome /></SostenibleCms>} />
          <Route path="/sostenible/impact/informes" element={<OdsPortal />} />
          <Route path="/sostenible/impact/informes/ods/:n" element={<OdsReport />} />
          <Route path="/sostenible/impact/rector" element={<OdsRector />} />
          <Route path="/sostenible/impact/boletin" element={<OdsBulletin />} />
          {/* La página de evidencia que abre el evaluador de THE: sin marco, sin menú y sin enlaces. */}
          <Route path="/sostenible/impact/evidencia/:n/:indicador" element={<OdsEvidence />} />
          {/* Informes de rankings armados con Pilo Publica (0262): público, sin sesión, solo lo publicado. */}
          <Route path="/sostenible/informes/:ranking/:unidad" element={<InformePublico />} />
          {/* Un tablero personalizado de Datos de Sostenibilidad (0204); antes de :ranking para no chocar. */}
          <Route path="/sostenible/tablero/:slug" element={<SostenibleTablero />} />
          {/* La hoja de evidencia de UI GreenMetric: sin menú; antes de :ranking/:categoria. */}
          <Route path="/sostenible/green/evidencia/:q" element={<UgmHoja />} />
          <Route path="/sostenible/:ranking" element={<SostenibleCms><RankingPublico vieja={<SostenibleRanking />} /></SostenibleCms>} />
          <Route path="/sostenible/:ranking/:categoria" element={<SostenibleCms><CategoriaPublica vieja={<SostenibleCategory />} /></SostenibleCms>} />
          <Route path="/datos-abiertos" element={<OpenDataPortal />} />
          <Route path="/datos-abiertos/observatorio" element={<ObservatoryHub />} />
          {/* Presentación Institucional: página fija hecha en código, antes de :tema. */}
          <Route path="/datos-abiertos/observatorio/presentacion-institucional" element={<PresentacionInstitucional />} />
          <Route path="/datos-abiertos/observatorio/o/:slug" element={<ObservatorioPagina />} />
          <Route path="/datos-abiertos/observatorio/:tema" element={<ObservatoryTopic />} />
          <Route path="/datos-abiertos/boletines" element={<PublicBulletinList />} />
          <Route path="/datos-abiertos/boletines/:slug" element={<PublicBulletinPage />} />
          <Route path="/datos-abiertos/:slug" element={<OpenDataReport />} />
          {/* El repositorio documental e histórico de la oficina. */}
          <Route path="/documentos" element={<DocumentPortal />} />
          {/* Un documento a pantalla completa, con «Volver». Va antes que :slug para que «ver» no se tome por una colección. */}
          <Route path="/documentos/ver/:id" element={<DocViewerPage />} />
          <Route path="/documentos/:slug/:section?" element={<CollectionPage />} />
          <Route path="/acceso-intranet" element={<LoginPortal />} />

          {/* La portada de Planeación y la página del equipo, escritas desde la intranet. */}
          <Route
            path="/admin/pagina/:station?"
            element={
              <RequireRole minimum="consulta" screen="office">
                <OfficePageAdmin />
              </RequireRole>
            }
          />
          <Route
            path="/admin/documentos/:slug?"
            element={
              <RequireRole minimum="consulta" screen="documents">
                <DocumentsAdmin />
              </RequireRole>
            }
          />
          <Route
            path="/admin/pilares"
            element={
              <RequireRole minimum="consulta" screen="pillars">
                <PillarManagement />
              </RequireRole>
            }
          />
          <Route
            path="/admin/pilares/:slug/configurar"
            element={
              <RequireRole minimum="consulta" screen="pillars">
                <PillarConfigurator />
              </RequireRole>
            }
          />
          <Route
            path="/admin/estructura"
            element={
              <RequireRole minimum="consulta" screen="structure">
                <StructureNormalize />
              </RequireRole>
            }
          />
          <Route
            path="/admin/parametros"
            element={
              <RequireRole minimum="consulta" screen="parameters">
                <GlobalParameters />
              </RequireRole>
            }
          />
          <Route
            path="/admin/proyectos"
            element={
              <RequireRole minimum="consulta" screen="projects">
                <ProjectsAdmin />
              </RequireRole>
            }
          />
          <Route
            path="/admin/campus"
            element={
              <RequireRole minimum="consulta" screen="campus">
                <CampusImport />
              </RequireRole>
            }
          />
          <Route
            path="/admin/facultades"
            element={
              <RequireRole minimum="consulta" screen="faculties">
                <FacultyAdmin />
              </RequireRole>
            }
          />
          <Route
            path="/admin/presupuesto"
            element={
              <RequireRole minimum="consulta" screen="budget">
                <BudgetAdmin />
              </RequireRole>
            }
          />
          <Route
            path="/admin/desarrollo"
            element={
              <RequireRole minimum="consulta" screen="development">
                <WebProjects />
              </RequireRole>
            }
          />
          {/* UDES en Cifras: estación e informe en la ruta, periodo en ?periodo=. */}
          <Route
            path="/admin/impacto/:vista?"
            element={
              <RequireRole minimum="consulta" screen="impacto">
                <ImpactoAdmin />
              </RequireRole>
            }
          />
          {/* Informe de Impacto con Mr. Pilo: el documento solo, en páginas carta, para imprimirlo. */}
          <Route
            path="/admin/impacto-informe/:id"
            element={
              <RequireRole minimum="consulta" screen="impacto">
                <ImpactReportPrint />
              </RequireRole>
            }
          />
          <Route
            path="/admin/tableros/:unidad/tablero/:tablero/:estacion?"
            element={
              <RequireRole minimum="consulta" screen="tableros">
                <BoardWorkshop />
              </RequireRole>
            }
          />
          <Route
            path="/admin/tableros/:unidad?/:vista?"
            element={
              <RequireRole minimum="consulta" screen="tableros">
                <BoardsAdmin />
              </RequireRole>
            }
          />
          {/* Internacionalización: pertenecer al módulo (int_miembros) es el permiso, como en Mis Tableros. */}
          <Route
            path="/admin/internacionalizacion/:seccion?"
            element={
              <RequireRole minimum="consulta" screen="internacionalizacion">
                <Internacionalizacion />
              </RequireRole>
            }
          />
          {/* Programas en Cifras: pantalla completa; pertenecer a pc_miembros (0164) es el permiso. */}
          <Route
            path="/admin/programas-en-cifras"
            element={
              <RequireRole minimum="consulta" screen="programas-en-cifras">
                <ProgramasEnCifras />
              </RequireRole>
            }
          />
          {/* UDrive: archivos, tablas y gráficas para informes (0187); las subrutas abren el editor del archivo. */}
          <Route
            path="/admin/udrive/:vista?/:id?"
            element={
              <RequireRole minimum="consulta" screen="udrive">
                <UDrive />
              </RequireRole>
            }
          />
          {/* Gestión Master: solicitudes de actividades del Master y su aprobación (0194). El acceso es el nivel del rol (gm_nivel), no la capacidad. */}
          <Route
            path="/admin/gestion-master/:seccion?/:id?"
            element={
              <RequireRole minimum="consulta" screen="gestion_master">
                <GestionMaster />
              </RequireRole>
            }
          />
          {/* Cumplimiento de Tipología (0260): carpeta Gestión Master. El acceso es el nivel del rol (ct_nivel), no la capacidad. */}
          <Route
            path="/admin/cumplimiento-tipologia"
            element={
              <RequireRole minimum="consulta" screen="cumplimiento_tipologia">
                <CumplimientoTipologia />
              </RequireRole>
            }
          />
          {/* Planeación y Seguimiento (0286): planes institucionales, líneas, versiones. El acceso es el nivel del rol (ps_nivel), no la capacidad. */}
          <Route
            path="/admin/planeacion-seguimiento/:seccion?/:id?"
            element={
              <RequireRole minimum="consulta" screen="planeacion_seguimiento">
                <PlaneacionSeguimiento />
              </RequireRole>
            }
          />
          {/* Solo en desarrollo (Vite lo elimina de la compilación): Planeación y Seguimiento con datos en memoria, sin sesión. Ver modules/planeacion-seguimiento/Demo.tsx. */}
          {PsDemo ? <Route path="/__ps-demo/:seccion?/:id?" element={<PsDemo />} /> : null}
          {/* Datos de Sostenibilidad al estilo UDrive (0202): archivos, indicadores y portal; las tablas, gráficas y cruces se abren en /tabla/:id, /grafica/:id y /cruce/:id. */}
          <Route
            path="/admin/datos-sostenibilidad/:vista?/:id?"
            element={
              <RequireRole minimum="consulta" screen="datos-sostenibilidad">
                <DatosSostenibilidad />
              </RequireRole>
            }
          />
          {/* Encuestas con Pilo: la tabla de respuestas y los mensajes de cada encuesta (0179). */}
          <Route
            path="/admin/encuestas"
            element={
              <RequireRole minimum="responsable" screen="encuestas">
                <Encuestas />
              </RequireRole>
            }
          />
          {/* Informes Institucionales (informes de gestión, 0153): unidades y Planeación. */}
          <Route
            path="/admin/informes-gestion/:seccion?"
            element={
              <RequireRole minimum="consulta" screen="informes">
                <InformesAdmin />
              </RequireRole>
            }
          />
          {/* Reportes Institucionales (SNIES y CNA): una ruta con segmentos opcionales. */}
          <Route
            path="/admin/reportes-institucionales/:seccion?/:plantilla?"
            element={
              <RequireRole minimum="consulta" screen="reportes">
                <ReportesInstitucionales />
              </RequireRole>
            }
          />
          {/* Monitor de alertas tempranas: por roles y unidades, no por clave. */}
          <Route
            path="/admin/monitor-alertas"
            element={
              <RequireRole minimum="consulta" screen="monitor">
                <MonitorAlertas />
              </RequireRole>
            }
          />
          {/* Portal de alertas tempranas: solo con sesión; quién ve qué lo decide la base (pantalla monitor y unidades). */}
          <Route
            path={ALERTAS}
            element={
              <RequireRole minimum="consulta" screen="monitor">
                <AlertasMarco />
              </RequireRole>
            }
          >
            <Route index element={<AlertasInicio />} />
            <Route path="panorama" element={<AlertasPanorama />} />
            <Route path="riesgo" element={<AlertasRiesgo />} />
            <Route path="estudiantes" element={<AlertasEstudiantes />} />
            <Route path="estudiantes/:codigo" element={<AlertasEstudiante />} />
            <Route path="cursos" element={<AlertasCursos />} />
            <Route path="metodo" element={<AlertasMetodo />} />
          </Route>
          {/* Warehouse UDES: los reportes de Master, Galileo y Davinci por periodo. Solo Planeación. */}
          <Route
            path="/admin/warehouse/:seccion?"
            element={
              <RequireRole minimum="planeacion" screen="warehouse">
                <Warehouse />
              </RequireRole>
            }
          />
          {/* Una sola ruta con segmentos opcionales: cambiar de estación no desmonta el módulo. */}
          <Route
            path="/admin/udes-en-cifras/:station?/:report?"
            element={
              <RequireRole minimum="consulta" screen="cifras">
                <OdAdmin />
              </RequireRole>
            }
          />
          {/* Boletín: el documento solo, sin el marco de la intranet, para verlo e imprimirlo. */}
          <Route
            path="/admin/boletin/:id"
            element={
              <RequireRole minimum="consulta" screen="cifras">
                <IntranetBulletinPage />
              </RequireRole>
            }
          />
          {/* Observatorio por dentro: lo que armó el taller, con filtros por la estructura. Ver lee e interactúa; no escribe. */}
          <Route
            path="/admin/observatorio-ver/:enlace/:tema?"
            element={
              <RequireRole minimum="consulta" screen="observatorio">
                <VisorObservatorio />
              </RequireRole>
            }
          />
          {/* Observatorio de Analítica: el taller (estación y tema en la ruta) y su boletín en A4. */}
          <Route
            path="/admin/observatorio/:station?/:topic?"
            element={
              <RequireRole minimum="consulta" screen="observatorio">
                <ObsAdmin />
              </RequireRole>
            }
          />
          <Route
            path="/admin/observatorio-boletin/:id"
            element={
              <RequireRole minimum="consulta" screen="observatorio">
                <ObsBulletinPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/usuarios/:vista?"
            element={
              <RequireRole minimum="admin" screen="users">
                <UserManagement />
              </RequireRole>
            }
          />
          {/* Portal de Impacto: estructura, vínculos y resultados, para toda sesión activa. */}
          <Route
            path="/impacto"
            element={
              <RequireRole minimum="consulta">
                <ImpactPortalHome />
              </RequireRole>
            }
          />
          <Route
            path="/impacto/vicerrectoria/:fn"
            element={
              <RequireRole minimum="consulta">
                <ImpactPortalFunction />
              </RequireRole>
            }
          />
          <Route
            path="/impacto/facultades"
            element={
              <RequireRole minimum="consulta">
                <ImpactPortalFaculties />
              </RequireRole>
            }
          />
          <Route
            path="/impacto/facultad/:slug"
            element={
              <RequireRole minimum="consulta">
                <ImpactPortalFaculty />
              </RequireRole>
            }
          />
          <Route
            path="/impacto/programas"
            element={
              <RequireRole minimum="consulta">
                <ImpactPortalPrograms />
              </RequireRole>
            }
          />
          <Route
            path="/impacto/programa/:slug"
            element={
              <RequireRole minimum="consulta">
                <ImpactPortalProgram />
              </RequireRole>
            }
          />
          {/* Boletín de Seguimiento (PDF) de una vicerrectoría o de un programa. */}
          <Route
            path="/impacto/boletin/vicerrectoria/:fn"
            element={
              <RequireRole minimum="consulta">
                <ImpactVicerrectoriaBulletin />
              </RequireRole>
            }
          />
          <Route
            path="/impacto/boletin/programa/:slug"
            element={
              <RequireRole minimum="consulta">
                <ImpactProgramBulletin />
              </RequireRole>
            }
          />
          {/* Mr. Pilo con IA: la conexión, las funciones y a quién se abre. */}
          <Route
            path="/admin/mr-pilo"
            element={
              <RequireRole minimum="admin" screen="pilo">
                <PiloAiSettings />
              </RequireRole>
            }
          />
          {/* Mr. Pilo en Enseñanza: el segundo Pilo, con su página, su memoria, su catálogo y su bitácora. */}
          <Route
            path="/admin/mr-pilo-ensenanza"
            element={
              <RequireRole minimum="admin" screen="pilo_ensenanza">
                <PiloEnsenanzaSettings />
              </RequireRole>
            }
          />
          {/* Capacitación de Pilo: la bandeja de lo que no supo, las capas y los permisos por oficina. */}
          <Route
            path="/admin/mr-pilo-capacitacion"
            element={
              <RequireRole minimum="admin" screen="pilo_capacitacion">
                <PiloCapacitacionPage />
              </RequireRole>
            }
          />
          {/* Pilo At Work: modelos de IA por nivel, límites, funciones habilitadas, Microsoft 365 y uso. */}
          <Route
            path="/admin/pilo-work"
            element={
              <RequireRole minimum="admin" screen="pilo_work">
                <PiloWorkSettings />
              </RequireRole>
            }
          />
          {/* Portales públicos (0263): abrir o cerrar cada portal y cambiar el menú público. Solo administración. */}
          <Route
            path="/admin/portales-publicos"
            element={
              <RequireRole minimum="admin" screen="portales_publicos">
                <PortalesPublicos />
              </RequireRole>
            }
          />
          {/* La capa profunda de Pilo: la presentación, solo para la administración. */}
          <Route
            path="/admin/mr-pilo/presentacion"
            element={
              <RequireRole minimum="admin" screen="pilo">
                <PiloPresentation />
              </RequireRole>
            }
          />
          {/* Oferta de programas: se consulta con sesión. */}
          <Route
            path="/oferta"
            element={
              <RequireRole minimum="consulta">
                <OfferPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/estructura-institucional/:unidad?"
            element={
              <RequireRole minimum="admin" screen="institution">
                <InstitutionView />
              </RequireRole>
            }
          />
          <Route
            path="/admin/traslado"
            element={
              <RequireRole minimum="admin" screen="transfer">
                <DataTransfer />
              </RequireRole>
            }
          />

          <Route
            path="/admin/cms"
            element={
              <RequireRole minimum="consulta" screen="cms">
                <CmsPortales />
              </RequireRole>
            }
          />

          <Route
            path="/admin/correos"
            element={
              <RequireRole minimum="planeacion" screen="correos">
                <Correos />
              </RequireRole>
            }
          />

          <Route
            path="/admin/rutas"
            element={
              <RequireRole minimum="planeacion" screen="rutas">
                <Rutas />
              </RequireRole>
            }
          />

          <Route
            path="/admin/rankings/:seccion?"
            element={
              <RequireRole minimum="planeacion" screen="rankings">
                <RankingsAdmin />
              </RequireRole>
            }
          />
          {/* Reporte por oficinas de THE: cualquier persona activa; la base decide qué oficina ve (RLS). */}
          <Route
            path="/admin/reporte-rankings"
            element={
              <RequireRole minimum="consulta">
                <ReporteOficina />
              </RequireRole>
            }
          />
          {/* UI GreenMetric para quien solo responde o revisa (rol consulta): la base decide qué indicadores ve (ugm_participa y RLS). */}
          <Route
            path="/admin/reporte-rankings/green"
            element={
              <RequireRole minimum="consulta">
                <UiGreenMios />
              </RequireRole>
            }
          />

          <Route path="/admin" element={<AdminHome />} />
          <Route path="/sin-permiso" element={<Forbidden />} />
          {/* Cualquier código de error con su escena de Pilo: 401, 402, 408, 429, 500, 502, 503… Sirve también de destino para el servidor. */}
          <Route path="/error/:codigo" element={<PaginaError />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </LimitePorRuta>
        </GuardiaPortales>
      </Suspense>
      <TourFab />
      <PiloAi />
    </TourProvider>
  );
}
