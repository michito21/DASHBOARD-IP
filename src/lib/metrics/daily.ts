import { KOMMO_CONFIG } from "@/lib/kommo/config";

interface Lead {
  id: number;
  created_at: number;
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

export function getDailyCommercialMetrics(
  leads: Lead[],
  events: StageEvent[],
  dateFrom: string,
  dateTo: string,
  from: number,
  to: number
) {
  const daily = new Map<
    string,
    {
      date: string;
      leads: number;
      appointments: number;
      enrollments: number;
    }
  >();

  const leadMap = new Map(
    leads.map(lead => [lead.id, lead])
  );

  const seenAppointments = new Set<number>();
  const seenEnrollments = new Set<number>();

  function limaDate(timestamp: number) {
    return new Date(
      timestamp * 1000 - 5 * 3600000
    ).toISOString().slice(0, 10);
  }

  // Inicializar todas las fechas, incluyendo días sin actividad.

  for (
    let day = Date.parse(`${dateFrom}T00:00:00Z`);
    day <= Date.parse(`${dateTo}T00:00:00Z`);
    day += 86400000
  ) {
    const date = new Date(day)
      .toISOString()
      .slice(0, 10);

    daily.set(date, {
      date,
      leads: 0,
      appointments: 0,
      enrollments: 0,
    });
  }

  // Leads ingresados por fecha.

  for (const lead of leads) {
    const row = daily.get(
      limaDate(lead.created_at)
    );

    if (row) {
      row.leads++;
    }
  }

  // Orden cronológico para contar la primera entrada del periodo.

  const sortedEvents = [...events].sort(
    (a, b) => a.created_at - b.created_at
  );

  for (const event of sortedEvents) {
    if (
      event.created_at < from ||
      event.created_at > to
    ) {
      continue;
    }

    const before =
      event.value_before?.[0]?.lead_status;

    const after =
      event.value_after?.[0]?.lead_status;

    if (
      after?.pipeline_id !== KOMMO_CONFIG.pipelineId
    ) {
      continue;
    }

    if (
      before?.pipeline_id === after.pipeline_id &&
      before.id === after.id
    ) {
      continue;
    }

    const row = daily.get(
      limaDate(event.created_at)
    );

    if (!row) continue;

    // Citas de leads ingresados en el periodo.

    const lead = leadMap.get(event.entity_id);

    if (
      after.id === KOMMO_CONFIG.stages.appointment &&
      lead &&
      event.created_at >= lead.created_at &&
      !seenAppointments.has(event.entity_id)
    ) {
      seenAppointments.add(event.entity_id);
      row.appointments++;
    }

    // Matrículas de todos los leads del embudo.

    if (
      after.id === KOMMO_CONFIG.stages.enrolled &&
      !seenEnrollments.has(event.entity_id)
    ) {
      seenEnrollments.add(event.entity_id);
      row.enrollments++;
    }
  }

  const converted = [...seenEnrollments].filter(
    id => leadMap.has(id)
  ).length;

  return {
    daily: [...daily.values()],

    appointments: seenAppointments.size,

    enrollments: seenEnrollments.size,

    converted,

    conversion: leads.length
      ? Number(
          ((converted / leads.length) * 100)
            .toFixed(2)
        )
      : 0,
  };
}