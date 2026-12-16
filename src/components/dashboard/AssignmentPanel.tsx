"use client";

import { useState } from "react";
import StageFilter from "./StageFilter";

import type { getAssignmentSummary } from "@/lib/metrics/assignments";

type AssignmentData = Awaited<
  ReturnType<typeof getAssignmentSummary>
>;

export default function AssignmentPanel({
  data,
}: {
  data: AssignmentData;
}) {
  const [hiddenAdvisors, setHiddenAdvisors] = useState<number[]>([]);

const visibleAdvisors = data.advisors.filter(
  advisor => !hiddenAdvisors.includes(advisor.id)
);

const totalVisible = visibleAdvisors.reduce(
  (sum, advisor) => sum + advisor.total,
  0
);

const max = Math.max(
  ...visibleAdvisors.map(advisor => advisor.total),
  1
);

  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex items-center justify-between">
  <h2 className="text-xl font-semibold">
    Distribución de leads por asesor
  </h2>

  <StageFilter
    stages={data.advisors}
    hidden={hiddenAdvisors}
    onApply={setHiddenAdvisors}
    label="Filtrar asesores"
    searchPlaceholder="Buscar asesor..."
  />
</div>

      <p className="mt-1 text-sm text-slate-500">
        Primer cambio de responsable registrado por lead del periodo
      </p>

      <div className="my-6 grid gap-4 sm:grid-cols-3">
        {[
          {
            label: "Asignaciones registradas",
            value: data.totalAssigned,
          },
          {
            label: "Sin evento de asignación",
            value: data.withoutAssignmentEvent,
          },
          {
            label: "Cambios posteriores",
            value: data.laterChanges,
          },
        ].map(card => (
          <div key={card.label} className="rounded-lg bg-slate-50 p-4">
            <p className="text-sm text-slate-500">
              {card.label}
            </p>
            <p className="mt-2 text-2xl font-bold text-blue-900">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mb-8 space-y-4">
        {visibleAdvisors.map(advisor => (
          <div key={advisor.id}>
            <div className="mb-1 flex justify-between text-sm">
              <span>{advisor.name}</span>
              <strong>{advisor.total}</strong>
            </div>

            <div className="h-3 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600"
                style={{
                  width: `${(advisor.total / max) * 100}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <h3 className="mb-4 text-base font-semibold">
        Distribución diaria
      </h3>

      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left">Asesor</th>

              {data.dates.map(date => (
                <th key={date} className="px-4 py-3 text-center">
                  {date.slice(8, 10)}/{date.slice(5, 7)}
                </th>
              ))}

              <th className="px-4 py-3 text-center">Total</th>
            </tr>
          </thead>

          <tbody>
            {visibleAdvisors.map(advisor => (
              <tr key={advisor.id} className="border-b border-slate-100">
                <td className="px-4 py-3 font-medium">
                  {advisor.name}
                </td>

                {data.dates.map(date => (
                  <td key={date} className="px-4 py-3 text-center">
                    {advisor.daily[date] ?? 0}
                  </td>
                ))}

                <td className="px-4 py-3 text-center font-semibold text-blue-900">
                  {advisor.total}
                </td>
              </tr>
            ))}
          </tbody>

          <tfoot className="bg-slate-50 font-semibold">
            <tr>
              <td className="px-4 py-3">Total</td>

              {data.dates.map(date => (
                <td key={date} className="px-4 py-3 text-center">
                  {visibleAdvisors.reduce(
                    (sum, advisor) => sum + (advisor.daily[date] ?? 0),
                    0
                  )}
                </td>
              ))}

              <td className="px-4 py-3 text-center">
                {totalVisible}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}