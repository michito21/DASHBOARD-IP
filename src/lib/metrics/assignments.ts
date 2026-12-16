import "server-only";
import { kommoGetAll } from "@/lib/kommo/client";

interface Lead {
  id: number;
  created_at: number;
}

interface User {
  id: number;
  name: string;
}

interface AssignmentEvent {
  id: string;
  entity_id: number;
  created_at: number;

  value_before?: {
    responsible_user?: { id: number };
  }[];

  value_after?: {
    responsible_user?: { id: number };
  }[];
}

export async function getAssignmentSummary(
  leads: Lead[],
  from: number,
  to: number,
  dateFrom: string,
  dateTo: string
) {
  const users = await kommoGetAll<User>("/users", "users");

  const usersMap = new Map(
    users.map(user => [user.id, user.name])
  );

  const leadMap = new Map(
    leads.map(lead => [lead.id, lead])
  );

  const events = await kommoGetAll<AssignmentEvent>(
    "/events",
    "events",
    {
      "filter[type]": "entity_responsible_changed",
      "filter[entity]": "lead",
      "filter[created_at][from]": String(from),
      "filter[created_at][to]": String(to),
    }
  );

  const sorted = [...events].sort(
    (a, b) => a.created_at - b.created_at
  );

  const assigned = new Set<number>();
  const processedEvents = new Set<string>();

  const advisors = new Map<
    number,
    {
      id: number;
      name: string;
      total: number;
      daily: Record<string, number>;
    }
  >();

  let laterChanges = 0;

  for (const event of sorted) {
    if (processedEvents.has(event.id)) continue;
    processedEvents.add(event.id);

    const lead = leadMap.get(event.entity_id);

    if (!lead || event.created_at < lead.created_at) continue;

    const previousId =
      event.value_before?.[0]?.responsible_user?.id;

    const advisorId =
      event.value_after?.[0]?.responsible_user?.id;

    if (!advisorId || advisorId === previousId) continue;

    if (assigned.has(event.entity_id)) {
      laterChanges++;
      continue;
    }

    assigned.add(event.entity_id);

    const day = new Date(
      event.created_at * 1000 - 5 * 3600000
    ).toISOString().slice(0, 10);

    if (!advisors.has(advisorId)) {
      advisors.set(advisorId, {
        id: advisorId,
        name: usersMap.get(advisorId) ?? `Usuario ${advisorId}`,
        total: 0,
        daily: {},
      });
    }

    const advisor = advisors.get(advisorId)!;

    advisor.total++;
    advisor.daily[day] = (advisor.daily[day] ?? 0) + 1;
  }

  const dates: string[] = [];

  for (
    let date = Date.parse(dateFrom);
    date <= Date.parse(dateTo);
    date += 86400000
  ) {
    dates.push(new Date(date).toISOString().slice(0, 10));
  }

  return {
    totalAssigned: assigned.size,
    withoutAssignmentEvent: leadMap.size - assigned.size,
    laterChanges,
    dates,

    advisors: [...advisors.values()].sort(
      (a, b) => b.total - a.total
    ),
  };
}