const domain = process.env.KOMMO_SUBDOMAIN;
const token = process.env.KOMMO_ACCESS_TOKEN;

const ids = process.argv.slice(2).map(Number);

const response = await fetch(
  `https://${domain}/api/v4/leads/pipelines`,
  {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json"
    }
  }
);

if (!response.ok) {
  throw new Error(`Kommo API: HTTP ${response.status}`);
}

const data = await response.json();

const stages = (
  data._embedded?.pipelines ?? []
).flatMap(pipeline =>
  (pipeline._embedded?.statuses ?? []).map(stage => ({
    id: stage.id,
    etapa: stage.name,
    embudo: pipeline.name,
    pipelineId: pipeline.id
  }))
);

if (!ids.length) {
  console.table(stages);
} else {
  for (const id of ids) {
    const matches = stages.filter(stage => stage.id === id);

    if (matches.length) {
      console.table(matches);
    } else {
      console.log(
        `ID ${id}: no encontrado en los embudos disponibles.`
      );
    }
  }
}