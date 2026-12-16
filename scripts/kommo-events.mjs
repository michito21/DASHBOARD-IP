const domain = process.env.KOMMO_SUBDOMAIN;
const token = process.env.KOMMO_ACCESS_TOKEN;

async function request(path) {
  await new Promise(resolve => setTimeout(resolve, 350));

  const response = await fetch(`https://${domain}/api/v4${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    console.log(`HTTP ${response.status}: ${path}`);
    return {};
  }

  if (response.status === 204) return {};

  return await response.json();
}

function structure(value) {
  if (value === null) return "null";

  if (Array.isArray(value)) {
    return value.slice(0, 2).map(structure);
  }

  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, val]) => [
        key,
        structure(val)
      ])
    );
  }

  return typeof value;
}

const users = await request("/users?limit=250");

const userIds = new Set(
  (users._embedded?.users ?? []).map(user => user.id)
);

const from = Math.floor(Date.now() / 1000) - 7 * 86400;

const types = [
  "lead_added",
  "lead_status_changed",
  "entity_responsible_changed",
  "incoming_chat_message",
  "outgoing_chat_message",
  "conversation_answered"
];

for (const type of types) {
  const data = await request(
    `/events?filter[type]=${type}&filter[created_at][from]=${from}&limit=50`
  );

  const events = data._embedded?.events ?? [];

  console.log(`\n=== ${type} ===`);
  console.log("Eventos de muestra:", events.length);

  console.log(
    "Creados por usuarios registrados:",
    events.filter(e => userIds.has(e.created_by)).length
  );

  console.log(
    "Creados con ID 0:",
    events.filter(e => e.created_by === 0).length
  );

  console.log(
    "Otros autores:",
    events.filter(
      e => e.created_by !== 0 && !userIds.has(e.created_by)
    ).length
  );

  if (events.length) {
    console.log(
      "Estructura anterior:",
      JSON.stringify(structure(events[0].value_before))
    );

    console.log(
      "Estructura posterior:",
      JSON.stringify(structure(events[0].value_after))
    );
  }
}