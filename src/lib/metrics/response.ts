import "server-only";
import { kommoGetAll } from "@/lib/kommo/client";
import { KOMMO_CONFIG } from "@/lib/kommo/config";

interface Lead {
  id: number;
  status_id: number;
  updated_at: number;
}

interface User {
  id: number;
  name: string;
}

interface MessageEvent {
  id: string;
  entity_id: number;
  type: string;
  created_by: number;
  created_at: number;
  value_after?: {
    message?: {
      id: string;
      talk_id: number;
      origin: string;
    };
  }[];
}

interface StatusValue {
  lead_status?: {
    id: number;
    pipeline_id: number;
  };
}

interface StageEvent {
  entity_id: number;
  created_at: number;
  value_before?: StatusValue[];
  value_after?: StatusValue[];
}

export async function getResponseMetrics(
  leads: Lead[],
  stageEvents: StageEvent[],
  stages: { id: number; name: string }[],
  from: number,
  to: number
) {
  const users = await kommoGetAll<User>("/users", "users");

  const userMap = new Map(
    users.map(user => [user.id, user.name])
  );

  const leadMap = new Map(
    leads.map(lead => [lead.id, lead])
  );

  const stageMap = new Map(
    stages.map(stage => [stage.id, stage.name])
  );

  if (!stageMap.has(110739595)) {
  stageMap.set(110739595, "Etapa inicial histórica");
}

  const historicalStageId = 110739595;

const destinations = new Map<string, number>();

for (const event of stageEvents) {
  const before = event.value_before?.[0]?.lead_status;
  const after = event.value_after?.[0]?.lead_status;

  if (before?.id === historicalStageId && after) {
    const destination =
      stageMap.get(after.id) ?? `Etapa ${after.id}`;

    destinations.set(
      destination,
      (destinations.get(destination) ?? 0) + 1
    );
  }
}

console.log("Movimientos desde etapa histórica:");

console.table(
  [...destinations.entries()].map(([etapa, total]) => ({
    etapa,
    total,
  }))
);

const messageFilters = {
  "filter[created_at][from]": String(from),
  "filter[created_at][to]": String(to),
};

const incomingEvents = await kommoGetAll<MessageEvent>(
  "/events",
  "events",
  {
    ...messageFilters,
    "filter[type]": "incoming_chat_message",
  }
);

const outgoingEvents = await kommoGetAll<MessageEvent>(
  "/events",
  "events",
  {
    ...messageFilters,
    "filter[type]": "outgoing_chat_message",
  }
);

const events = [
  ...incomingEvents,
  ...outgoingEvents,
];

  console.table({
  leadsAnalizados: leads.length,

  eventosRecuperados: events.length,

  mensajesEntrantes: events.filter(
    event => event.type === "incoming_chat_message"
  ).length,

  mensajesSalientes: events.filter(
    event => event.type === "outgoing_chat_message"
  ).length,

  eventosDeLeadsAnalizados: events.filter(
    event => leadMap.has(event.entity_id)
  ).length,

  eventosConConversacion: events.filter(
    event => event.value_after?.[0]?.message?.talk_id
  ).length,
});

  const histories = new Map<number, StageEvent[]>();

  for (const event of stageEvents) {
    if (!histories.has(event.entity_id)) {
      histories.set(event.entity_id, []);
    }

    histories.get(event.entity_id)!.push(event);
  }

  for (const history of histories.values()) {
    history.sort((a, b) => a.created_at - b.created_at);
  }

  function getStage(leadId: number, time: number) {
    const history = histories.get(leadId) ?? [];

    if (history.some(event => event.created_at === time)) {
      return "No determinada";
    }

    const previous = history.filter(
      event => event.created_at < time
    ).at(-1);

    const next = history.find(
      event => event.created_at > time
    );

    const status =
      previous?.value_after?.[0]?.lead_status ??
      next?.value_before?.[0]?.lead_status;

    if (status?.pipeline_id === KOMMO_CONFIG.pipelineId) {
      return stageMap.get(status.id)
  ?? `Etapa no identificada (${status.id})`;
    }

    const lead = leadMap.get(leadId);

    if (!history.length && lead && lead.updated_at <= to) {
      return stageMap.get(lead.status_id)
  ?? `Etapa no identificada (${lead.status_id})`;   
    }

    return "No determinada";
  }

  const conversations = new Map<string, MessageEvent[]>();
  const processed = new Set<string>();

  for (const event of events) {
    if (!leadMap.has(event.entity_id)) continue;

    const message = event.value_after?.[0]?.message;

    if (!message?.talk_id || !message.id) continue;

    const key = `${event.entity_id}:${message.talk_id}`;
    const uniqueKey = `${key}:${event.type}:${message.id}`;

    if (processed.has(uniqueKey)) continue;
    processed.add(uniqueKey);

    if (!conversations.has(key)) {
      conversations.set(key, []);
    }

    conversations.get(key)!.push(event);
  }


  console.log(
  "[Kommo] Conversaciones válidas:",
  conversations.size
);

if (leads.length > 0 && conversations.size === 0) {
  throw new Error(
    "No se recuperaron conversaciones válidas para los leads analizados."
  );
}

  const contacted = new Set<number>();
  const responded = new Set<number>();

  let pendingConversations = 0;

  const samples: {
    advisor: string;
    advisorId: number;
    stage: string;
    minutes: number;
  }[] = [];

  for (const messages of conversations.values()) {
    messages.sort(
      (a, b) => a.created_at - b.created_at
    );

    let outboundAt: number | null = null;
    let waiting: number | null = null;

    for (const event of messages) {
      if (event.type === "incoming_chat_message") {
        if (
          outboundAt !== null &&
          event.created_at > outboundAt
        ) {
          responded.add(event.entity_id);
        }

        if (waiting === null) {
          waiting = event.created_at;
        }

        continue;
      }

      contacted.add(event.entity_id);

      if (outboundAt === null) {
        outboundAt = event.created_at;
      }

      if (
        waiting !== null &&
        event.created_at > waiting &&
        userMap.has(event.created_by) &&
        event.created_by > 0
      ) {
        samples.push({
          advisorId: event.created_by,
          advisor: userMap.get(event.created_by)!,
          stage: getStage(event.entity_id, waiting),
          minutes: (event.created_at - waiting) / 60,
        });

        waiting = null;
      }
    }

    if (waiting !== null) {
      pendingConversations++;
    }
  }

  function average(values: number[]) {
    if (!values.length) return 0;

    return Number(
      (values.reduce((a, b) => a + b, 0) / values.length)
        .toFixed(2)
    );
  }

  const byAdvisor = [...new Set(samples.map(s => s.advisorId))]
    .map(id => {
      const items = samples.filter(s => s.advisorId === id);

      return {
        id,
        name: userMap.get(id) ?? "Usuario",
        responses: items.length,
        average: average(items.map(s => s.minutes)),
      };
    })
    .sort((a, b) => a.average - b.average);

  const byStage = [...new Set(samples.map(s => s.stage))]
    .map(stage => {
      const items = samples.filter(s => s.stage === stage);

      return {
        stage,
        responses: items.length,
        average: average(items.map(s => s.minutes)),
      };
    });

  const byAdvisorStage = byAdvisor.flatMap(advisor =>
    byStage.map(stage => {
      const items = samples.filter(
        sample =>
          sample.advisorId === advisor.id &&
          sample.stage === stage.stage
      );

      return {
        advisorId: advisor.id,
        advisor: advisor.name,
        stage: stage.stage,
        responses: items.length,
        average: items.length
          ? average(items.map(s => s.minutes))
          : null,
      };
    })
  ).filter(row => row.responses > 0);

  return {
    contacted: contacted.size,
    responded: responded.size,

    responseRate: contacted.size
      ? Number(
          ((responded.size / contacted.size) * 100).toFixed(2)
        )
      : 0,

    averageResponse: average(samples.map(s => s.minutes)),
    responseCount: samples.length,
    pendingConversations,
    byAdvisor,
    byStage,
    byAdvisorStage,
  };
}