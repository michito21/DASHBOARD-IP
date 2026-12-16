"use client";

import { useState } from "react";
import StageFilter from "./StageFilter";
import type { getStageFlow } from "@/lib/metrics/stage-flow";

type FlowData = ReturnType<typeof getStageFlow>["summary"];

export default function StageFlowPanel({
  data,
}: {
  data: FlowData;
}) {
  const [hidden, setHidden] = useState<number[]>([]);

  const visible = data.stages.filter(
    stage => !hidden.includes(stage.id)
  );

  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">

      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-xl font-semibold">
          Conversión histórica por etapa
        </h2>

        <StageFilter
          stages={data.stages}
          hidden={hidden}
          onApply={setHidden}
        />
      </div>

      <p className="mb-6 text-sm text-slate-500">
        Leads del periodo que llegaron a cada etapa
      </p>

      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-blue-50 p-5">
          <p className="text-sm text-slate-600">
            Leads que llegaron a cita
          </p>
          <p className="mt-2 text-3xl font-bold text-blue-900">
            {data.appointments}
          </p>
          <p className="mt-1 text-sm text-blue-700">
            {data.appointmentRate}% de conversión
          </p>
        </div>

        <div className="rounded-xl bg-amber-50 p-5">
          <p className="text-sm text-slate-600">
            Leads que llegaron a enfriados
          </p>
          <p className="mt-2 text-3xl font-bold text-amber-700">
            {data.cold}
          </p>
          <p className="mt-1 text-sm text-amber-700">
            {data.coldRate}% del total
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {visible.map(stage => (
          <div key={stage.id}>
            <div className="mb-1 flex justify-between gap-3 text-sm">
              <span>{stage.name}</span>
              <span>
                <strong>{stage.count}</strong>
                <span className="ml-2 text-slate-500">
                  ({stage.percentage}%)
                </span>
              </span>
            </div>

            <div className="h-4 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600"
                style={{ width: `${stage.percentage}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <h3 className="mb-3 mt-8 font-semibold">
        Movimientos registrados entre etapas
      </h3>

      <div className="max-h-96 overflow-auto">
        <table className="w-full whitespace-nowrap text-sm">
          <thead className="sticky top-0 bg-slate-100">
            <tr>
              <th className="p-3 text-left">Etapa anterior</th>
              <th className="p-3 text-left">Etapa siguiente</th>
              <th className="p-3 text-center">Leads</th>
              <th className="p-3 text-center">Conversión</th>
            </tr>
          </thead>

          <tbody>
            {data.movements.map(movement => (
              <tr
                key={`${movement.fromId}-${movement.toId}`}
                className="border-b border-slate-100"
              >
                <td className="p-3">{movement.from}</td>
                <td className="p-3">{movement.to}</td>
                <td className="p-3 text-center font-medium">
                  {movement.count}
                </td>
                <td className="p-3 text-center">
                  {movement.percentage}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="mb-4 mt-8 font-semibold">
        ¿Desde qué etapa se enfrían los leads?
      </h3>

      <div className="space-y-3">
        {data.coldOrigins.map(origin => (
          <div
            key={origin.fromId}
            className="flex items-center justify-between rounded-lg bg-amber-50 p-3 text-sm"
          >
            <span>{origin.from}</span>
            <strong className="text-amber-700">
              {origin.count} leads
            </strong>
          </div>
        ))}

        {!data.coldOrigins.length && (
          <p className="text-sm text-slate-500">
            No se registraron movimientos hacia Enfriados.
          </p>
        )}
      </div>
    </section>
  );
}