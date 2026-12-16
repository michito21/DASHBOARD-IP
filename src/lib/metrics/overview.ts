import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { kommoGetAll } from "@/lib/kommo/client";
import { KOMMO_CONFIG } from "@/lib/kommo/config";

import { getAssignmentSummary } from "./assignments";
import { getStageFlow } from "./stage-flow";
import { getResponseMetrics } from "./response";
import { getDailyCommercialMetrics } from "./daily";

// ========================================
// TIPOS DE DATOS
// ========================================

interface Lead {
  id: number;
  pipeline_id: number;
  status_id: number;
  created_at: number;
  updated_at: number;
}

interface KommoEvent {
  id: string;
  entity_id: number;
  created_at: number;

  value_after?: {
    lead_status?: {
      id: number;
      pipeline_id: number;
    };
  }[];

  value_before?: {
    lead_status?: {
      id: number;
      pipeline_id: number;
    };
  }[];
}

// ========================================
// VALIDACIÓN DEL PERIODO
// ========================================

function getDashboardPeriod(
  requestedFrom?: string,
  requestedTo?: string
) {
  // Fecha actual en Perú.

  const today = new Date(
    Date.now() - 5 * 3600000
  )
    .toISOString()
    .slice(0, 10);

  // Periodo predeterminado: últimos 7 días.

  const defaultStart = new Date(
    `${today}T00:00:00Z`
  );

  defaultStart.setUTCDate(
    defaultStart.getUTCDate() - 6
  );

  const defaultFrom = defaultStart
    .toISOString()
    .slice(0, 10);

  const candidateFrom = requestedFrom ?? "";
  const candidateTo = requestedTo ?? "";

  function isValidDate(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }

    const timestamp = Date.parse(
      `${value}T00:00:00Z`
    );

    return (
      Number.isFinite(timestamp) &&
      new Date(timestamp)
        .toISOString()
        .slice(0, 10) === value
    );
  }

  // Limitar las consultas a siete días calendario.

  const validRange =
    isValidDate(candidateFrom) &&
    isValidDate(candidateTo) &&
    candidateFrom <= candidateTo &&
    candidateTo <= today &&
    Date.parse(candidateTo) -
      Date.parse(candidateFrom) <=
      6 * 86400000;

  const dateFrom = validRange
    ? candidateFrom
    : defaultFrom;

  const dateTo = validRange
    ? candidateTo
    : today;

  // Ventana de caché de cinco minutos.

  const cacheWindow = Math.floor(
    Date.now() / 300000
  );

  return { dateFrom, dateTo, today, cacheWindow };
}

export async function getOverview(
  requestedFrom?: string,
  requestedTo?: string
) {
  const period = getDashboardPeriod(requestedFrom, requestedTo);
  const base = await getCachedBase(
    period.dateFrom, period.dateTo, period.today, period.cacheWindow
  );
  return base.overview;
}

// ========================================
// CONSULTA PRINCIPAL CON CACHÉ
// ========================================

async function getCachedBase(
  dateFrom: string,
  dateTo: string,
  today: string,
  cacheWindow: number
) {
  "use cache";

  cacheLife({
    stale: 30,
    revalidate: 300,
    expire: 600,
  });

  cacheTag("kommo-overview");

  const startedAt = Date.now();

  console.log(
    `[Kommo] Nueva consulta: ${dateFrom} al ${dateTo} | Ventana ${cacheWindow}`
  );

  // ======================================
  // CONVERSIÓN DE FECHAS A UNIX
  // ======================================

  const from = Math.floor(
    Date.parse(
      `${dateFrom}T00:00:00-05:00`
    ) / 1000
  );

  const to = Math.min(
    Math.floor(
      Date.parse(
        `${dateTo}T23:59:59-05:00`
      ) / 1000
    ),
    Math.floor(Date.now() / 1000)
  );

  const filters = {
    "filter[created_at][from]": String(from),
    "filter[created_at][to]": String(to),
  };

  // ======================================
  // LEADS INGRESADOS AL EMBUDO IP
  // ======================================

  const allLeads = await kommoGetAll<Lead>(
    "/leads",
    "leads",
    {
      ...filters,

      "filter[pipeline_id][]": String(
        KOMMO_CONFIG.pipelineId
      ),
    }
  );

  const leads = allLeads.filter(
    lead =>
      lead.pipeline_id ===
        KOMMO_CONFIG.pipelineId &&
      lead.created_at >= from &&
      lead.created_at <= to
  ).map(({ id, pipeline_id, status_id, created_at, updated_at }) => ({
    id, pipeline_id, status_id, created_at, updated_at,
  }));

  console.log(
    `[Kommo] Leads del periodo: ${leads.length}`
  );

  // ======================================
  // FILTROS DE ETAPAS DEL EMBUDO IP
  // ======================================

  const stageFilters: Record<string, string> = {};

  Object.values(
    KOMMO_CONFIG.stages
  ).forEach((stageId, index) => {

    stageFilters[
      `filter[value_after][leads_statuses][${index}][pipeline_id]`
    ] = String(KOMMO_CONFIG.pipelineId);

    stageFilters[
      `filter[value_after][leads_statuses][${index}][status_id]`
    ] = String(stageId);

  });

  // ======================================
  // EVENTOS DE CAMBIO DE ETAPA
  // ======================================

  const events = await kommoGetAll<KommoEvent>(
    "/events",
    "events",
    {
      ...filters,

      "filter[type]": "lead_status_changed",

      "filter[entity]": "lead",

      ...stageFilters,
    }
  );

  console.log(
    `[Kommo] Cambios de etapa: ${events.length}`
  );

  // ======================================
  // ETAPAS ACTUALES DEL EMBUDO
  // ======================================

  const stages = [

    {
      name: "Entrantes",
      id: KOMMO_CONFIG.stages.incoming,
    },

    {
      name: "Clasificación",
      id: KOMMO_CONFIG.stages.classification,
    },

    {
      name: "BD campo",
      id: KOMMO_CONFIG.stages.fieldDatabase,
    },

    {
      name: "Nutrición",
      id: KOMMO_CONFIG.stages.nurturing,
    },

    {
      name: "VIVE IP",
      id: KOMMO_CONFIG.stages.viveIp,
    },

    {
      name: "Cita personalizada",
      id: KOMMO_CONFIG.stages.appointment,
    },

    {
      name: "Admisión",
      id: KOMMO_CONFIG.stages.admission,
    },

    {
      name: "Validación de pago",
      id: KOMMO_CONFIG.stages.paymentValidation,
    },

    {
      name: "Matriculado",
      id: KOMMO_CONFIG.stages.enrolled,
    },

    {
      name: "Orientación",
      id: KOMMO_CONFIG.stages.orientation,
    },

    {
      name: "Enfriados",
      id: KOMMO_CONFIG.stages.cold,
    },

    {
      name: "Perdidos",
      id: KOMMO_CONFIG.stages.lost,
    },

    {
      name: "Otras atenciones",
      id: KOMMO_CONFIG.stages.other,
    },

    {
      name: "Logrado con éxito",
      id: KOMMO_CONFIG.stages.won,
    },

    {
      name: "Venta perdida",
      id: KOMMO_CONFIG.stages.closedLost,
    },

  ].map(stage => ({
    ...stage,

    count: leads.filter(
      lead => lead.status_id === stage.id
    ).length,
  }));

  // ======================================
  // CONVERSIÓN HISTÓRICA Y TRANSICIONES
  // ======================================

  const flow = getStageFlow(
    leads,
    events,
    stages,
    from,
    to
  );

  // ======================================
  // MÉTRICAS DIARIAS Y MATRÍCULAS
  // ======================================

  const commercial = getDailyCommercialMetrics(
    leads,
    events,
    dateFrom,
    dateTo,
    from,
    to
  );

  // Nuevos leads que ingresaron a Matriculado
  // durante el periodo seleccionado.

  const converted = commercial.converted;

  // Conversión de los nuevos leads.
  // No incluye matrículas de leads anteriores.

  const conversion = leads.length
    ? (converted / leads.length) * 100
    : 0;

  console.table({
    leadsIngresados: leads.length,

    citasDelPeriodo: commercial.appointments,

    matriculasDelPeriodo: commercial.enrollments,

    nuevosLeadsMatriculados: converted,

    conversion: `${conversion.toFixed(2)}%`,
  });

  // ======================================
  // TIEMPO DE PROCESAMIENTO
  // ======================================

  const elapsed = (
    (Date.now() - startedAt) / 1000
  ).toFixed(2);

  console.log(
    `[Kommo] Base comercial procesada en ${elapsed} segundos.`
  );

  // ======================================
  // RESULTADO FINAL
  // ======================================

  const overview = {

    // INDICADORES COMERCIALES

    totalLeads: leads.length,

    enrollments: commercial.enrollments,

    appointments: commercial.appointments,

    converted,

    conversion: Number(
      conversion.toFixed(2)
    ),

    // GRÁFICOS DIARIOS

    daily: commercial.daily,

    // DISTRIBUCIÓN ACTUAL

    stages,

    // CONVERSIÓN HISTÓRICA

    flow: flow.summary,

    // INFORMACIÓN DEL PERIODO

    dateFrom,

    dateTo,

    today,

    cacheWindow,

    updatedAt: new Date().toISOString(),

  };

  // Los registros de Kommo permanecen en el servidor.
  return { overview, leads, events, from, to };
}

async function getCachedAssignments(
  leads: Lead[],
  from: number,
  to: number,
  dateFrom: string,
  dateTo: string
) {
  "use cache";
  cacheLife({ stale: 30, revalidate: 300, expire: 600 });
  cacheTag("kommo-overview");
  console.log("[Kommo] Cargando asignaciones");
  return getAssignmentSummary(leads, from, to, dateFrom, dateTo);
}

async function getCachedResponse(
  leads: Lead[],
  events: KommoEvent[],
  stages: { id: number; name: string }[],
  from: number,
  to: number
) {
  "use cache";
  cacheLife({ stale: 30, revalidate: 300, expire: 600 });
  cacheTag("kommo-overview");
  console.log("[Kommo] Cargando eventos de mensajes");
  return getResponseMetrics(leads, events, stages, from, to);
}

export type DashboardModule = "assignments" | "response";

export async function getDashboardModule(
  module: DashboardModule,
  requestedFrom: string,
  requestedTo: string,
  requestedWindow: number
) {
  const period = getDashboardPeriod(requestedFrom, requestedTo);
  if (
    period.dateFrom !== requestedFrom ||
    period.dateTo !== requestedTo ||
    !Number.isSafeInteger(requestedWindow) ||
    requestedWindow > period.cacheWindow ||
    requestedWindow < period.cacheWindow - 12
  ) {
    return null;
  }
  const base = await getCachedBase(
    period.dateFrom, period.dateTo, period.today, requestedWindow
  );
  // Solo se transfieren datos agregados al navegador.
  const leads = base.leads;
  if (module === "assignments") {
    return getCachedAssignments(
      leads, base.from, base.to, period.dateFrom, period.dateTo
    );
  }
  return getCachedResponse(
    leads, base.events,
    base.overview.stages.map(({ id, name }) => ({ id, name })),
    base.from, base.to
  );
}
