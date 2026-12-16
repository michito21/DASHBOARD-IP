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

  const globalAverage = data.advisors.length
    ? data.totalAssigned / data.advisors.length
    : 0;

  const visibleAverage = visibleAdvisors.length
    ? totalVisible / visibleAdvisors.length
    : 0;

  const totals = visibleAdvisors.map(advisor => advisor.total);

  const difference = totals.length
    ? Math.max(...totals) - Math.min(...totals)
    : 0;

  const scale = Math.max(
    ...data.advisors.map(advisor => advisor.total),
    1
  ) * 1.1;

  const daily = data.dates.map(date => ({
    date,
    total: visibleAdvisors.reduce(
      (sum, advisor) => sum + (advisor.daily[date] ?? 0),
      0
    ),
  }));

  const dailyMax = Math.max(
    ...daily.map(day => day.total),
    1
  );

  const periodStart = data.dates[0] ?? "";
  const periodEnd = data.dates[data.dates.length - 1] ?? "";

  function formatDate(date: string) {
    return date.split("-").reverse().join("/");
  }

  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">

      <div className="flex items-center justify-between gap-4">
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

      <p className="mt-2 text-sm text-slate-500">
        EMBUDO IP · {formatDate(periodStart)} al{" "}
        {formatDate(periodEnd)} · {visibleAdvisors.length} de{" "}
        {data.advisors.length} asesores visibles
      </p>

      <p className="mt-1 text-xs text-slate-500">
        Base del cálculo: leads ingresados en el periodo que
        pertenecen al EMBUDO IP, agrupados por la fecha del
        primer cambio de responsable registrado.
      </p>

      <div className="my-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Asignaciones visibles",
            value: totalVisible,
          },
          {
            label: "Promedio por asesor visible",
            value: visibleAverage.toFixed(2),
          },
          {
            label: "Diferencia máxima",
            value: difference,
          },
          {
            label: "Cambios posteriores · General",
            value: data.laterChanges,
          },
        ].map(card => (
          <div
            key={card.label}
            className="rounded-lg bg-slate-50 p-4"
          >
            <p className="text-sm text-slate-500">
              {card.label}
            </p>

            <p className="mt-2 text-2xl font-bold text-blue-900">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-4 text-xs">
        <span className="flex items-center gap-2 text-slate-600">
          <span className="h-2 w-5 rounded bg-blue-600" />
          Leads asignados
        </span>

        <span className="flex items-center gap-2 text-amber-700">
          <span className="w-5 border-t-2 border-dashed border-amber-500" />
          Promedio general: {globalAverage.toFixed(2)}
        </span>
      </div>

      <div className="mb-8 space-y-4">
        {visibleAdvisors.map(advisor => {
          const delta = advisor.total - globalAverage;

          return (
            <div key={advisor.id}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span>{advisor.name}</span>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-500">
                    {delta > 0 ? "+" : ""}
                    {delta.toFixed(2)} vs. promedio
                  </span>

                  <strong>{advisor.total}</strong>
                </div>
              </div>

              <div className="relative h-3 rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{
                    width: `${(advisor.total / scale) * 100}%`,
                  }}
                />

                <div
                  className="absolute -bottom-1 -top-1 border-l-2 border-dashed border-amber-500"
                  style={{
                    left: `${(globalAverage / scale) * 100}%`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {!visibleAdvisors.length && (
        <p className="py-6 text-center text-sm text-slate-500">
          No hay asesores seleccionados.
        </p>
      )}

      <div className="mb-8 border-t border-slate-100 pt-6">
        <h3 className="font-semibold">
          Leads asignados por fecha
        </h3>

        <p className="mb-5 mt-1 text-xs text-slate-500">
          Total diario de los asesores seleccionados
        </p>

        <div className="overflow-x-auto">
          <div
            className="flex items-end justify-around gap-3"
            style={{
              minWidth: `${Math.max(daily.length * 55, 300)}px`,
            }}
          >
            {daily.map(day => (
              <div
                key={day.date}
                className="flex min-w-10 flex-1 flex-col items-center"
              >
                <strong className="mb-1 text-xs">
                  {day.total}
                </strong>

                <div className="flex h-28 w-full items-end justify-center">
                  <div
                    className="w-full max-w-12 rounded-t bg-blue-600"
                    style={{
                      height: `${(day.total / dailyMax) * 100}%`,
                    }}
                  />
                </div>

                <span className="mt-2 text-xs text-slate-500">
                  {day.date.slice(8, 10)}/
                  {day.date.slice(5, 7)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <h3 className="mb-4 font-semibold">
        Distribución diaria por asesor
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
              <th className="px-4 py-3 text-center">Promedio diario</th>
            </tr>
          </thead>

          <tbody>
            {visibleAdvisors.map(advisor => (
              <tr
                key={advisor.id}
                className="border-b border-slate-100"
              >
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

                <td className="px-4 py-3 text-center">
                  {(advisor.total / Math.max(data.dates.length, 1)).toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>

          <tfoot className="bg-slate-50 font-semibold">
            <tr>
              <td className="px-4 py-3">Total visible</td>

              {daily.map(day => (
                <td key={day.date} className="px-4 py-3 text-center">
                  {day.total}
                </td>
              ))}

              <td className="px-4 py-3 text-center">
                {totalVisible}
              </td>

              <td className="px-4 py-3 text-center">
                {(totalVisible / Math.max(data.dates.length, 1)).toFixed(2)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Sin evento de asignación registrado:{" "}
        {data.withoutAssignmentEvent} leads del periodo general.
      </p>

    </section>
  );
}