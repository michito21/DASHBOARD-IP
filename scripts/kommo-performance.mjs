const domain = process.env.KOMMO_SUBDOMAIN;
const token = process.env.KOMMO_ACCESS_TOKEN;

const pipelineId = 14338343;

const stages = [
  110739591, 115033532, 115045164,
  115033588, 115045172, 115033596,
  115033860, 115033868, 115033876,
  115045180, 115033884, 112407639,
  115045188, 142, 143
];

const from = Math.floor(
  Date.now() / 1000
) - 7 * 86400;

async function request(path, params, label) {
  await new Promise(resolve => setTimeout(resolve, 400));

  const start = performance.now();

  const url = new URL(
    `https://${domain}/api/v4${path}`
  );

  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, String(value));
  });

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json"
    }
  });

  const time = Math.round(performance.now() - start);

  console.log(`\n=== ${label} ===`);
  console.log("HTTP:", response.status);
  console.log("Tiempo:", time, "ms");

  if (response.status === 204 || !response.ok) {
    return {};
  }

  return await response.json();
}

const base = {
  "filter[created_at][from]": from,
  "filter[entity]": "lead",
  limit: 250
};

const leads = await request("/leads", {
  "filter[pipeline_id][]": pipelineId,
  "filter[created_at][from]": from,
  limit: 10
}, "LEADS DEL EMBUDO IP");

const ids = (
  leads._embedded?.leads ?? []
).map(lead => lead.id);

console.log("Leads recuperados:", ids.length);

console.log(
  "Embudos recuperados:",
  [...new Set(
    (leads._embedded?.leads ?? []).map(l => l.pipeline_id)
  )]
);

const stageFilters = {};

stages.forEach((id, i) => {
  stageFilters[
    `filter[value_after][leads_statuses][${i}][pipeline_id]`
  ] = pipelineId;

  stageFilters[
    `filter[value_after][leads_statuses][${i}][status_id]`
  ] = id;
});

const filtered = await request("/events", {
  ...base,
  "filter[type]": "lead_status_changed",
  ...stageFilters
}, "CAMBIOS DE ETAPA FILTRADOS");

const events = filtered._embedded?.events ?? [];

console.log("Eventos recuperados:", events.length);
console.log("Tiene siguiente página:", Boolean(filtered._links?.next));

console.log(
  "Embudos encontrados:",
  [...new Set(events.map(
    e => e.value_after?.[0]?.lead_status?.pipeline_id
  ))]
);

console.log(
  "Etapas encontradas:",
  [...new Set(events.map(
    e => e.value_after?.[0]?.lead_status?.id
  ))]
);

if (ids.length) {
  const messages = await request("/events", {
    ...base,
    "filter[type]": "incoming_chat_message,outgoing_chat_message",
    "filter[entity_id]": ids.join(",")
  }, "MENSAJES DE 10 LEADS");

  const items = messages._embedded?.events ?? [];

  console.log("Mensajes recuperados:", items.length);
  console.log("Tiene siguiente página:", Boolean(messages._links?.next));

  console.log(
    "Mensajes entrantes:",
    items.filter(e => e.type === "incoming_chat_message").length
  );

  console.log(
    "Mensajes salientes:",
    items.filter(e => e.type === "outgoing_chat_message").length
  );

  console.log(
    "Eventos fuera del grupo:",
    items.filter(e => !ids.includes(e.entity_id)).length
  );
}