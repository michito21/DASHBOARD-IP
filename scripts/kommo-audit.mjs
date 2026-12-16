const domain = process.env.KOMMO_SUBDOMAIN;
const token = process.env.KOMMO_ACCESS_TOKEN;

if (!domain || !token) {
  console.error("Faltan las credenciales de Kommo.");
  process.exit(1);
}

async function request(path) {
  await new Promise(resolve => setTimeout(resolve, 350));

  try {
    const response = await fetch(`https://${domain}/api/v4${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json"
      }
    });

    console.log(`${path} → HTTP ${response.status}`);

    if (response.status === 204) return {};
    if (!response.ok) return null;

    return await response.json();
  } catch (error) {
    console.error(error.message);
    return null;
  }
}

console.log("\n=== EMBUDOS Y ETAPAS ===");

const pipelines = await request("/leads/pipelines");

for (const pipeline of pipelines?._embedded?.pipelines ?? []) {
  console.log(`\nEmbudo: ${pipeline.name} | ID: ${pipeline.id}`);

  for (const stage of pipeline._embedded?.statuses ?? []) {
    console.log(`  ${stage.id} - ${stage.name}`);
  }
}

console.log("\n=== USUARIOS ===");

const users = await request("/users?limit=250");

console.log(
  "Usuarios recuperados:",
  users?._embedded?.users?.length ?? 0
);

console.log("\n=== LEADS ===");

const leads = await request("/leads?limit=10");

console.log(
  "Leads de prueba recuperados:",
  leads?._embedded?.leads?.length ?? 0
);

console.log("\n=== CAMPOS PERSONALIZADOS ===");

const fields = await request("/leads/custom_fields");

for (const field of fields?._embedded?.custom_fields ?? []) {
  console.log(`${field.id} - ${field.name} (${field.type})`);
}

console.log("\n=== TAREAS ===");

const tasks = await request("/tasks?limit=10");

console.log(
  "Tareas de prueba recuperadas:",
  tasks?._embedded?.tasks?.length ?? 0
);

console.log("\n=== EVENTOS DE LOS ULTIMOS 7 DIAS ===");

const from = Math.floor(Date.now() / 1000) - 7 * 86400;

const eventTypes = [
  "lead_added",
  "lead_status_changed",
  "entity_responsible_changed",
  "incoming_chat_message",
  "outgoing_chat_message",
  "conversation_answered",
  "talk_missed_event",
  "robot_replied"
];

for (const eventType of eventTypes) {
  const data = await request(
    `/events?filter[type]=${eventType}&filter[created_at][from]=${from}&limit=10`
  );

  if (data === null) continue;

  const events = data._embedded?.events ?? [];

  console.log(`${eventType}: ${events.length} eventos de muestra`);

  if (events.length > 0) {
    console.log("  Entidades:", [
      ...new Set(events.map(e => e.entity_type))
    ]);

    console.log("  Campos disponibles:", Object.keys(events[0]));
  }
}

console.log("\n=== AUDITORIA FINALIZADA ===");