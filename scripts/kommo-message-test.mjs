const domain = process.env.KOMMO_SUBDOMAIN;
const token = process.env.KOMMO_ACCESS_TOKEN;

const from = Math.floor(Date.now() / 1000) - 7 * 86400;

async function request(label, params) {
  await new Promise(resolve => setTimeout(resolve, 350));

  const url = new URL(
    `https://${domain}/api/v4/events`
  );

  Object.entries({
    "filter[entity]": "lead",
    "filter[created_at][from]": from,
    limit: 50,
    ...params
  }).forEach(([key, value]) => {
    url.searchParams.set(key, String(value));
  });

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json"
    }
  });

  console.log(`\n=== ${label} ===`);
  console.log("HTTP:", response.status);

  if (response.status === 204 || !response.ok) {
    return [];
  }

  const json = await response.json();
  const events = json._embedded?.events ?? [];

  console.log("Eventos:", events.length);

  console.log(
    "Tipos:",
    [...new Set(events.map(event => event.type))]
  );

  console.log(
    "Mensajes con talk_id:",
    events.filter(
      event => event.value_after?.[0]?.message?.talk_id
    ).length
  );

  return events;
}

const incoming = await request(
  "MENSAJES ENTRANTES GENERALES",
  {
    "filter[type]": "incoming_chat_message"
  }
);

const ids = [...new Set(
  incoming.map(event => event.entity_id)
)].slice(0, 10);

if (ids.length > 0) {
  await request(
    "CONSULTA POR UN LEAD CON MENSAJES",
    {
      "filter[type]": "incoming_chat_message",
      "filter[entity_id]": ids[0]
    }
  );

  await request(
    "CONSULTA MÚLTIPLES LEADS",
    {
      "filter[type]": "incoming_chat_message",
      "filter[entity_id]": ids.join(",")
    }
  );

  await request(
    "MENSAJES ENTRANTES Y SALIENTES",
    {
      "filter[type]": "incoming_chat_message,outgoing_chat_message",
      "filter[entity_id]": ids.join(",")
    }
  );
}