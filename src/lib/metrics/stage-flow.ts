import { KOMMO_CONFIG } from "@/lib/kommo/config";

interface Lead {
  id: number;
  status_id: number;
  created_at: number;
  updated_at: number;
}

interface Stage {
  id: number;
  name: string;
}

interface StatusValue {
  lead_status?: {
    id: number;
    pipeline_id: number;
  };
}

interface StageEvent {
  id: string;
  entity_id: number;
  created_at: number;
  value_before?: StatusValue[];
  value_after?: StatusValue[];
}

export function getStageFlow(
  leads: Lead[],
  events: StageEvent[],
  stages: Stage[],
  from: number,
  to: number
) {
  const leadMap = new Map(
    leads.map(lead => [lead.id, lead])
  );

  const stageNames = new Map(
    stages.map(stage => [stage.id, stage.name])
  );

  const reached = new Map<number, Set<number>>();

  const transitions = new Map<
    string,
    {
      fromId: number;
      toId: number;
      leads: Set<number>;
    }
  >();

  function record(stageId: number, leadId: number) {
    if (!reached.has(stageId)) {
      reached.set(stageId, new Set());
    }

    reached.get(stageId)!.add(leadId);
  }

  for (const lead of leads) {
    if (
      lead.created_at >= from &&
      lead.updated_at <= to
    ) {
      record(lead.status_id, lead.id);
    }
  }

  for (const event of events) {
    const lead = leadMap.get(event.entity_id);

    if (
      !lead ||
      event.created_at < lead.created_at ||
      event.created_at < from ||
      event.created_at > to
    ) {
      continue;
    }

    const before = event.value_before?.[0]?.lead_status;
    const after = event.value_after?.[0]?.lead_status;

    if (before?.pipeline_id === KOMMO_CONFIG.pipelineId) {
      record(before.id, lead.id);
    }

    if (after?.pipeline_id === KOMMO_CONFIG.pipelineId) {
      record(after.id, lead.id);
    }

    if (
      !before ||
      !after ||
      before.pipeline_id !== KOMMO_CONFIG.pipelineId ||
      after.pipeline_id !== KOMMO_CONFIG.pipelineId ||
      before.id === after.id
    ) {
      continue;
    }

    const key = `${before.id}-${after.id}`;

    if (!transitions.has(key)) {
      transitions.set(key, {
        fromId: before.id,
        toId: after.id,
        leads: new Set(),
      });
    }

    transitions.get(key)!.leads.add(lead.id);
  }

  const total = leadMap.size;

  const percentage = (count: number, base: number) =>
    base ? Number(((count / base) * 100).toFixed(1)) : 0;

  const rows = stages.map(stage => {
    const count = reached.get(stage.id)?.size ?? 0;

    return {
      id: stage.id,
      name: stage.name,
      count,
      percentage: percentage(count, total),
    };
  });

  const movements = [...transitions.values()]
    .map(item => ({
      fromId: item.fromId,
      toId: item.toId,
      from: stageNames.get(item.fromId) ?? "Otra etapa",
      to: stageNames.get(item.toId) ?? "Otra etapa",
      count: item.leads.size,
      percentage: percentage(
        item.leads.size,
        reached.get(item.fromId)?.size ?? 0
      ),
    }))
    .sort((a, b) => b.count - a.count);

  const appointments =
    reached.get(KOMMO_CONFIG.stages.appointment)?.size ?? 0;

  const cold =
    reached.get(KOMMO_CONFIG.stages.cold)?.size ?? 0;

  return {
    summary: {
      stages: rows,
      movements,
      appointments,
      appointmentRate: percentage(appointments, total),
      cold,
      coldRate: percentage(cold, total),

      coldOrigins: movements.filter(
        item => item.toId === KOMMO_CONFIG.stages.cold
      ),
    },

    enrolledIds: [
      ...(reached.get(KOMMO_CONFIG.stages.enrolled) ?? []),
    ],
  };
}