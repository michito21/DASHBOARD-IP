const DOMAIN = process.env.KOMMO_SUBDOMAIN;
const TOKEN = process.env.KOMMO_ACCESS_TOKEN;

const PIPELINE = 14338343;
const MATRICULADO = 115033876;

const dateFrom = process.argv[2] || "2026-12-10";
const dateTo = process.argv[3] || "2026-12-16";

const from = Math.floor(
  Date.parse(`${dateFrom}T00:00:00-05:00`) / 1000
);

const to = Math.min(
  Math.floor(
    Date.parse(`${dateTo}T23:59:59-05:00`) / 1000
  ),
  Math.floor(Date.now() / 1000)
);

if (!DOMAIN || !TOKEN) {
  throw new Error("Credenciales no configuradas");
}

if (!Number.isFinite(from) || !Number.isFinite(to) || from > to) {
  throw new Error("Periodo incorrecto");
}

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

async function request(
  path,
  params = {},
  allowMissing = false
) {
  const url = new URL(
    `https://${DOMAIN}/api/v4${path}`
  );

  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, String(value));
  });

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(20000),
  });

  if (response.status === 204) return null;

  if (allowMissing && response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(
      `${path}: HTTP ${response.status}`
    );
  }

  return response.json();
}

async function getAll(path, collection, params = {}) {
  const results = [];

  for (let page = 1; page <= 40; page++) {
    const data = await request(path, {
      ...params,
      limit: 250,
      page,
    });

    if (!data) return results;

    const items = data._embedded?.[collection] ?? [];

    results.push(...items);

    console.log(
      `${collection} | Página ${page} | Registros: ${items.length}`
    );

    if (!data._links?.next) {
      return results;
    }

    await sleep(400);
  }

  throw new Error("Consulta incompleta: límite de páginas");
}

const dateFilters = {
  "filter[created_at][from]": from,
  "filter[created_at][to]": to,
};

console.log("\n=== PERIODO ANALIZADO ===");
console.log(`${dateFrom} al ${dateTo}`);

// 1. LEADS CREADOS DURANTE EL PERIODO

console.log("\n=== LEADS INGRESADOS ===");

const rawLeads = await getAll(
  "/leads",
  "leads",
  {
    ...dateFilters,
    "filter[pipeline_id][]": PIPELINE,
  }
);

const leads = rawLeads.filter(
  lead =>
    lead.pipeline_id === PIPELINE &&
    lead.created_at >= from &&
    lead.created_at <= to
);

const cohortIds = new Set(
  leads.map(lead => lead.id)
);

// 2. TODOS LOS CAMBIOS HACIA MATRICULADO

console.log("\n=== EVENTOS DE MATRÍCULA ===");

const rawEvents = await getAll(
  "/events",
  "events",
  {
    ...dateFilters,
    "filter[type]": "lead_status_changed",
    "filter[entity]": "lead",

    "filter[value_after][leads_statuses][0][pipeline_id]":
      PIPELINE,

    "filter[value_after][leads_statuses][0][status_id]":
      MATRICULADO,
  }
);

const events = rawEvents.filter(event => {
  const after = event.value_after?.[0]?.lead_status;
  const before = event.value_before?.[0]?.lead_status;

  return (
    event.created_at >= from &&
    event.created_at <= to &&
    after?.pipeline_id === PIPELINE &&
    after.id === MATRICULADO &&
    (
      before?.pipeline_id !== PIPELINE ||
      before?.id !== MATRICULADO
    )
  );
});

const enrolledIds = new Set(
  events.map(event => event.entity_id)
);

// 3. LEADS ACTUALMENTE MATRICULADOS

console.log("\n=== MATRICULADOS ACTUALES ===");

const rawCurrent = await getAll(
  "/leads",
  "leads",
  {
    "filter[statuses][0][pipeline_id]": PIPELINE,
    "filter[statuses][0][status_id]": MATRICULADO,
  }
);

const current = rawCurrent.filter(
  lead =>
    lead.pipeline_id === PIPELINE &&
    lead.status_id === MATRICULADO
);

const knownLeads = new Map(
  [...leads, ...current].map(lead => [lead.id, lead])
);

// 4. COMPROBAR LA FECHA DE CREACIÓN
// DE CADA LEAD MATRICULADO

let createdBefore = 0;
let createdDuring = 0;
let outsideCurrentPipeline = 0;
let inaccessible = 0;

for (const id of enrolledIds) {
  let lead = knownLeads.get(id);

  if (!lead) {
    await sleep(400);

    lead = await request(
      `/leads/${id}`,
      {},
      true
    );
  }

  if (!lead) {
    inaccessible++;
    continue;
  }

  if (lead.created_at < from) {
    createdBefore++;
  } else if (lead.created_at <= to) {
    createdDuring++;
  }

  if (lead.pipeline_id !== PIPELINE) {
    outsideCurrentPipeline++;
  }
}

const convertedCohort = [...enrolledIds].filter(
  id => cohortIds.has(id)
).length;

const currentCohort = current.filter(
  lead => cohortIds.has(lead.id)
);

const currentCohortWithoutEvent = currentCohort.filter(
  lead => !enrolledIds.has(lead.id)
);

// 5. RESUMEN FINAL

console.log("\n=== AUDITORÍA DE MATRÍCULAS ===");

console.table({
  leadsIngresados: cohortIds.size,

  eventosRecuperados: rawEvents.length,

  eventosValidosDeMatricula: events.length,

  eventosDescartados:
    rawEvents.length - events.length,

  matriculasUnicasDelPeriodo:
    enrolledIds.size,

  matriculadosCreadosAntes:
    createdBefore,

  matriculadosCreadosDurante:
    createdDuring,

  conversionesCohorteActual:
    convertedCohort,

  actualmenteEnMatriculado:
    current.length,

  actualmenteMatriculadosDeLaCohorte:
    currentCohort.length,

  matriculadosCohorteSinEvento:
    currentCohortWithoutEvent.length,

  matriculadosMovidosAOtroEmbudo:
    outsideCurrentPipeline,

  leadsNoAccesibles:
    inaccessible,
});

// 6. MATRÍCULAS POR FECHA

const daily = new Map();

for (const event of events) {
  const date = new Date(
    event.created_at * 1000 - 5 * 3600000
  )
    .toISOString()
    .slice(0, 10);

  if (!daily.has(date)) {
    daily.set(date, new Set());
  }

  daily.get(date).add(event.entity_id);
}

console.log("\n=== MATRÍCULAS POR FECHA ===");

console.table(
  [...daily.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, ids]) => ({
      fecha: date,
      matriculados: ids.size,
    }))
);

console.log("\n=== AUDITORÍA FINALIZADA ===");