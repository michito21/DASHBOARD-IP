"use client";

import { useState } from "react";
import StageFilter from "./StageFilter";

import type {
  getResponseMetrics,
} from "@/lib/metrics/response";

type ResponseData = Awaited<
  ReturnType<typeof getResponseMetrics>
>;

function formatTime(minutes: number | null) {
  if (minutes === null) return "—";

  const seconds = Math.round(minutes * 60);

  if (seconds < 60) {
    return `${seconds} s`;
  }

  const totalMinutes = Math.floor(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const remaining = totalMinutes % 60;

  return hours > 0
    ? `${hours} h ${remaining} min`
    : `${totalMinutes} min`;
}

export default function ResponsePanel({
  data,
}: {
  data: ResponseData;
}) {
  const unanswered = data.contacted - data.responded;

  const cards = [
    {
      label: "Leads contactados",
      value: data.contacted,
    },
    {
      label: "Leads que respondieron",
      value: data.responded,
    },
    {
      label: "Sin respuesta posterior",
      value: unanswered,
    },
    {
      label: "Tasa de respuesta",
      value: data.contacted
        ? `${data.responseRate}%`
        : "—",
    },
  ];

  return (
    <section className="bg-white p-6">

      <h2 className="text-xl font-semibold">
        Respuesta de prospectos
      </h2>

      <p className="mb-6 mt-2 text-sm text-slate-500">
        Leads del EMBUDO IP con mensajes registrados durante
        el periodo seleccionado.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

        {cards.map(card => (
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

      <div className="mt-8">

        <div className="mb-3 flex justify-between text-sm">

          <span className="text-emerald-700">
            Respondieron: {data.responded}
          </span>

          <span className="text-slate-500">
            Sin respuesta: {unanswered}
          </span>

        </div>

        <div className="flex h-7 overflow-hidden rounded-lg bg-slate-200">

          <div
            className="bg-emerald-500"
            style={{
              width: `${data.responseRate}%`,
            }}
          />

          <div
            className="bg-slate-300"
            style={{
              width: `${
                data.contacted
                  ? 100 - data.responseRate
                  : 0
              }%`,
            }}
          />

        </div>

      </div>

      <p className="mt-5 text-xs text-slate-500">
        Se considera que un lead respondió cuando registra
        un mensaje entrante posterior a un mensaje saliente
        dentro de la misma conversación.
      </p>

    </section>
  );
}

export function ResponseTimePanel({
  data,
}: {
  data: ResponseData;
}) {
  const [hidden, setHidden] = useState<number[]>([]);
  const [selectedStage, setSelectedStage] = useState("");

  const visible = data.byAdvisor.filter(
    advisor => !hidden.includes(advisor.id)
  );

  const details = data.byAdvisorStage.filter(
    row =>
      !hidden.includes(row.advisorId) &&
      (!selectedStage || row.stage === selectedStage)
  );

  const max = Math.max(
    ...data.byAdvisor.map(advisor => advisor.average),
    1
  );

  return (
    <section className="mt-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <h2 className="text-xl font-semibold">
          Tiempos de respuesta
        </h2>

        <StageFilter
          stages={data.byAdvisor}
          hidden={hidden}
          onApply={setHidden}
          label="Filtrar vendedores"
          searchPlaceholder="Buscar vendedor..."
        />

      </div>

      <p className="mb-6 mt-2 text-sm text-slate-500">
        {visible.length} de {data.byAdvisor.length} usuarios visibles.
        Tiempo transcurrido desde el mensaje entrante hasta
        una respuesta atribuida a un usuario registrado.
      </p>

      <div className="grid gap-4 sm:grid-cols-3">

        <div className="rounded-lg bg-slate-50 p-4">
          <p className="text-sm text-slate-500">
            Promedio general
          </p>

          <p className="mt-2 text-2xl font-bold text-blue-900">
            {data.responseCount
              ? formatTime(data.averageResponse)
              : "—"}
          </p>
        </div>

        <div className="rounded-lg bg-slate-50 p-4">
          <p className="text-sm text-slate-500">
            Respuestas analizadas
          </p>

          <p className="mt-2 text-2xl font-bold text-blue-900">
            {data.responseCount}
          </p>
        </div>

        <div className="rounded-lg bg-slate-50 p-4">
          <p className="text-sm text-slate-500">
            Conversaciones pendientes al cierre
          </p>

          <p className="mt-2 text-2xl font-bold text-amber-600">
            {data.pendingConversations}
          </p>
        </div>

      </div>

      <h3 className="mb-4 mt-8 font-semibold">
        Tiempo promedio por asesor
      </h3>

      <div className="space-y-4">

        {visible.map(advisor => (
          <div key={advisor.id}>

            <div className="mb-1 flex justify-between text-sm">
              <span>{advisor.name}</span>

              <strong>
                {formatTime(advisor.average)}
              </strong>
            </div>

            <div className="h-3 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600"
                style={{
                  width: `${(advisor.average / max) * 100}%`,
                }}
              />
            </div>

            <p className="mt-1 text-xs text-slate-500">
              {advisor.responses} respuestas analizadas
            </p>

          </div>
        ))}

      </div>

      <h3 className="mb-4 mt-8 font-semibold">
        Tiempo general por etapa
      </h3>

      <div className="overflow-x-auto">

        <table className="w-full text-sm">

          <thead className="bg-slate-50">
            <tr>
              <th className="p-3 text-left">Etapa</th>
              <th className="p-3 text-center">Respuestas</th>
              <th className="p-3 text-center">Tiempo promedio</th>
            </tr>
          </thead>

          <tbody>

            {data.byStage.map(row => (
              <tr
                key={row.stage}
                className="border-b border-slate-100"
              >
                <td className="p-3">{row.stage}</td>

                <td className="p-3 text-center">
                  {row.responses}
                </td>

                <td className="p-3 text-center font-semibold">
                  {formatTime(row.average)}
                </td>
              </tr>
            ))}

          </tbody>

        </table>

      </div>

      <div className="mb-4 mt-8 flex flex-wrap items-center justify-between gap-3">

        <h3 className="font-semibold">
          Tiempo por asesor y etapa
        </h3>

        <select
          value={selectedStage}
          onChange={event =>
            setSelectedStage(event.target.value)
          }
          aria-label="Filtrar detalle por etapa"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
        >
          <option value="">Todas las etapas</option>

          {data.byStage.map(stage => (
            <option key={stage.stage} value={stage.stage}>
              {stage.stage}
            </option>
          ))}
        </select>

      </div>

      <div className="max-h-96 overflow-auto">

        <table className="w-full whitespace-nowrap text-sm">

          <thead className="sticky top-0 bg-slate-100">
            <tr>
              <th className="p-3 text-left">Asesor</th>
              <th className="p-3 text-left">Etapa</th>
              <th className="p-3 text-center">Respuestas</th>
              <th className="p-3 text-center">Promedio</th>
            </tr>
          </thead>

          <tbody>

            {details.map(row => (
              <tr
                key={`${row.advisorId}-${row.stage}`}
                className="border-b border-slate-100"
              >

                <td className="p-3 font-medium">
                  {row.advisor}
                </td>

                <td className="p-3">
                  {row.stage}
                </td>

                <td className="p-3 text-center">
                  {row.responses}
                </td>

                <td className="p-3 text-center font-semibold">
                  {formatTime(row.average)}
                </td>

              </tr>
            ))}

          </tbody>

        </table>

      </div>

      <p className="mt-5 text-xs text-slate-500">
        Los promedios generales incluyen todos los usuarios
        analizados. Los filtros de vendedores se aplican al
        gráfico de asesores y al detalle por asesor y etapa.
        Los tiempos incluyen horas fuera del horario laboral.
      </p>

    </section>
  );
}
