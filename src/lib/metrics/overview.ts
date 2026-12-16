import "server-only";
import { kommoGetAll } from "@/lib/kommo/client";
import { KOMMO_CONFIG } from "@/lib/kommo/config";
import { getAssignmentSummary } from "./assignments";
import { getStageFlow } from "./stage-flow";
import { getResponseMetrics } from "./response";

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

export async function getOverview(
  requestedFrom?: string,
  requestedTo?: string
) {
  const today = new Date(Date.now() - 5 * 3600000)
    .toISOString()
    .slice(0, 10);

  const defaultStart = new Date(`${today}T00:00:00Z`);
  defaultStart.setUTCDate(defaultStart.getUTCDate() - 6);

  const defaultFrom = defaultStart.toISOString().slice(0, 10);

  const candidateFrom = requestedFrom ?? "";
  const candidateTo = requestedTo ?? "";

  function isValidDate(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

    const timestamp = Date.parse(`${value}T00:00:00Z`);

    return Number.isFinite(timestamp) &&
      new Date(timestamp).toISOString().slice(0, 10) === value;
  }

  const validRange =
    isValidDate(candidateFrom) &&
    isValidDate(candidateTo) &&
    candidateFrom <= candidateTo &&
    candidateTo <= today &&
   Date.parse(candidateTo) - Date.parse(candidateFrom)
  <= 6 * 86400000;

  const dateFrom = validRange ? candidateFrom : defaultFrom;
  const dateTo = validRange ? candidateTo : today;

  const from = Math.floor(
    Date.parse(`${dateFrom}T00:00:00-05:00`) / 1000
  );

  const to = Math.min(
    Math.floor(Date.parse(`${dateTo}T23:59:59-05:00`) / 1000),
    Math.floor(Date.now() / 1000)
  );

  const filters = {
    "filter[created_at][from]": String(from),
    "filter[created_at][to]": String(to),
  };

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
      lead.pipeline_id === KOMMO_CONFIG.pipelineId &&
      lead.created_at >= from &&
      lead.created_at <= to
  );

  const leadIds = new Set(leads.map(lead => lead.id));

  const stageFilters: Record<string, string> = {};

Object.values(KOMMO_CONFIG.stages).forEach((stageId, index) => {
  stageFilters[
    `filter[value_after][leads_statuses][${index}][pipeline_id]`
  ] = String(KOMMO_CONFIG.pipelineId);

  stageFilters[
    `filter[value_after][leads_statuses][${index}][status_id]`
  ] = String(stageId);
});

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

  const enrolledIds = new Set<number>();

  for (const event of events) {
    const status = event.value_after?.[0]?.lead_status;

    if (
      event.created_at >= from &&
      event.created_at <= to &&
      status?.pipeline_id === KOMMO_CONFIG.pipelineId &&
      status.id === KOMMO_CONFIG.stages.enrolled
    ) {
      enrolledIds.add(event.entity_id);
    }
  }


  const stages = [
    { name: "Entrantes", id: KOMMO_CONFIG.stages.incoming },
    { name: "Clasificación", id: KOMMO_CONFIG.stages.classification },
    { name: "BD campo", id: KOMMO_CONFIG.stages.fieldDatabase },
    { name: "Nutrición", id: KOMMO_CONFIG.stages.nurturing },
    { name: "VIVE IP", id: KOMMO_CONFIG.stages.viveIp },
    { name: "Cita personalizada", id: KOMMO_CONFIG.stages.appointment },
    { name: "Admisión", id: KOMMO_CONFIG.stages.admission },
    { name: "Validación de pago", id: KOMMO_CONFIG.stages.paymentValidation },
    { name: "Matriculado", id: KOMMO_CONFIG.stages.enrolled },
    { name: "Orientación", id: KOMMO_CONFIG.stages.orientation },
    { name: "Enfriados", id: KOMMO_CONFIG.stages.cold },
    { name: "Perdidos", id: KOMMO_CONFIG.stages.lost },
    { name: "Otras atenciones", id: KOMMO_CONFIG.stages.other },
    { name: "Logrado con éxito", id: KOMMO_CONFIG.stages.won },
    { name: "Venta perdida", id: KOMMO_CONFIG.stages.closedLost },
  ].map(stage => ({
    ...stage,
    count: leads.filter(lead => lead.status_id === stage.id).length,
  }));

  const flow = getStageFlow(
  leads,
  events,
  stages,
  from,
  to
);

for (const id of flow.enrolledIds) {
  enrolledIds.add(id);
}

const converted = [...enrolledIds].filter(
  id => leadIds.has(id)
).length;

const conversion = leads.length
  ? (converted / leads.length) * 100
  : 0;

  const assignments = await getAssignmentSummary(
  leads,
  from,
  to,
  dateFrom,
  dateTo
);

let response: Awaited<
  ReturnType<typeof getResponseMetrics>
> | null = null;

try {
  response = await getResponseMetrics(
    leads,
    events,
    stages,
    from,
    to
  );
} catch (error) {
  console.error(
    "Error al obtener métricas de respuesta:",
    error instanceof Error ? error.message : "Error desconocido"
  );
}

  return {
    totalLeads: leads.length,
    enrollments: enrolledIds.size,
    converted,
    conversion: Number(conversion.toFixed(2)),
    stages,
    dateFrom,
    dateTo,
    today,
    assignments,
    updatedAt: new Date().toISOString(),
    flow: flow.summary,
    response,
  };
}