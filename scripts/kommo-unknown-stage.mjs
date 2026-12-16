const domain = process.env.KOMMO_SUBDOMAIN;
const token = process.env.KOMMO_ACCESS_TOKEN;

const stageId = 110739595;
const pipelineId = 14338343;

const params = new URLSearchParams({
  "filter[type]": "lead_status_changed",
  "filter[value_before][leads_statuses][0][pipeline_id]":
    String(pipelineId),
  "filter[value_before][leads_statuses][0][status_id]":
    String(stageId),
  limit: "250"
});

const response = await fetch(
  `https://${domain}/api/v4/events?${params}`,
  {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json"
    }
  }
);

console.log("HTTP:", response.status);

if (response.ok && response.status !== 204) {
  const data = await response.json();
  const events = data._embedded?.events ?? [];

  const destinations = {};

  for (const event of events) {
    const status = event.value_after?.[0]?.lead_status;

    if (status) {
      const key = `${status.pipeline_id}:${status.id}`;

      destinations[key] = (destinations[key] ?? 0) + 1;
    }
  }

  console.log("Eventos históricos recuperados:", events.length);
  console.log("Etapas de destino:");

  console.table(destinations);
}