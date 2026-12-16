"use client";

import type { getOverview } from "@/lib/metrics/overview";

type Overview = Awaited<ReturnType<typeof getOverview>>;

// PALETA DE COLORES

const palette = [
  "#1e40af",
  "#2563eb",
  "#0891b2",
  "#14b8a6",
  "#7c3aed",
  "#9333ea",
  "#0ea5e9",
  "#64748b",
];

const series = [
  {
    key: "leads",
    name: "Leads",
    color: "#1e40af",
  },
  {
    key: "appointments",
    name: "Citas",
    color: "#0891b2",
  },
  {
    key: "enrollments",
    name: "Matrículas",
    color: "#059669",
  },
] as const;

// COMPONENTE PRINCIPAL

export default function ManagementCharts({
  data,
}: {
  data: Overview;
}) {

  // ESCALA DEL GRÁFICO DIARIO

  const maxValue = Math.max(
    1,
    ...data.daily.flatMap(day => [
      day.leads,
      day.appointments,
      day.enrollments,
    ])
  );

  // DISTRIBUCIÓN DE ETAPAS

  const knownStages: {
    id: number;
    name: string;
    count: number;
    color: string;
  }[] = data.stages
    .filter(stage => stage.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((stage, index) => ({
      ...stage,

      color:
        stage.id === 115033884
          ? "#d97706"
          : stage.id === 115033876
            ? "#059669"
            : stage.id === 112407639 ||
                stage.id === 143
              ? "#dc2626"
              : palette[index % palette.length],
    }));

  const accounted = knownStages.reduce(
    (sum, stage) => sum + stage.count,
    0
  );

  // LEADS QUE NO COINCIDAN CON ETAPAS CONOCIDAS

  const stages = data.totalLeads > accounted
    ? [
        ...knownStages,
        {
          id: -1,
          name: "Otras etapas",
          count: data.totalLeads - accounted,
          color: "#94a3b8",
        },
      ]
    : knownStages;

  const total = stages.reduce(
    (sum, stage) => sum + stage.count,
    0
  );

  // GENERACIÓN DEL GRÁFICO DE DONA

  const segments = stages.map((stage, index) => {
    const previousCount = stages
      .slice(0, index)
      .reduce((sum, item) => sum + item.count, 0);

    const start = total
      ? (previousCount / total) * 100
      : 0;

    const end = total
      ? ((previousCount + stage.count) / total) * 100
      : 0;

    return `${stage.color} ${start}% ${end}%`;
  });

  const gradient = segments.length
    ? `conic-gradient(${segments.join(",")})`
    : "#e2e8f0";

  return (

    <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-5">

      {/* ===================================== */}
      {/* GRÁFICO DE EVOLUCIÓN COMERCIAL         */}
      {/* ===================================== */}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-3">

        <h2 className="text-base font-semibold text-slate-900">
          Evolución comercial por día
        </h2>

        <p className="mt-1 text-xs text-slate-500">
          Leads nuevos, citas y matrículas registradas durante
          el periodo seleccionado.
        </p>

        {/* RESUMEN DEL GRÁFICO */}

        <div className="mt-5 grid grid-cols-3 gap-3">

          <div className="rounded-lg bg-blue-50 p-3">

            <p className="text-xs text-slate-500">
              Leads
            </p>

            <p className="mt-1 text-xl font-bold text-blue-900">
              {data.totalLeads}
            </p>

          </div>

          <div className="rounded-lg bg-cyan-50 p-3">

            <p className="text-xs text-slate-500">
              Citas
            </p>

            <p className="mt-1 text-xl font-bold text-cyan-700">
              {data.appointments}
            </p>

          </div>

          <div className="rounded-lg bg-emerald-50 p-3">

            <p className="text-xs text-slate-500">
              Matrículas
            </p>

            <p className="mt-1 text-xl font-bold text-emerald-700">
              {data.enrollments}
            </p>

          </div>

        </div>

        {/* BARRAS AGRUPADAS */}

        <div className="mt-6 overflow-x-auto">

          <div className="min-w-[420px] pt-6">

            <div className="flex gap-3">

              {data.daily.map(day => (

                <div
                  key={day.date}
                  className="min-w-0 flex-1"
                >

                  <div className="flex h-48 items-end justify-center gap-1 border-b border-slate-200">

                    {series.map(item => {

                      const value = day[item.key];

                      return (

                        <div
                          key={item.key}
                          className="flex h-full w-5 flex-col justify-end sm:w-7"
                        >

                          <div
                            className="relative rounded-t-md transition-all duration-300"

                            title={`${item.name}: ${value}`}

                            style={{
                              height: `${
                                (value / maxValue) * 100
                              }%`,

                              minHeight: value > 0 ? 2 : 0,

                              backgroundColor: item.color,
                            }}
                          >

                            <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[10px] font-semibold tabular-nums text-slate-600">

                              {value}

                            </span>

                          </div>

                        </div>

                      );

                    })}

                  </div>

                  <p className="mt-3 text-center text-xs font-medium text-slate-500">

                    {day.date.slice(8, 10)}/
                    {day.date.slice(5, 7)}

                  </p>

                </div>

              ))}

            </div>

          </div>

        </div>

        {/* LEYENDA */}

        <div className="mt-6 flex flex-wrap justify-center gap-4">

          {series.map(item => (

            <div
              key={item.key}
              className="flex items-center gap-2 text-xs text-slate-600"
            >

              <span
                className="h-3 w-3 rounded-sm"
                style={{
                  backgroundColor: item.color,
                }}
              />

              {item.name}

            </div>

          ))}

        </div>

        <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">

          Las citas corresponden a entradas a Cita personalizada
          de los leads nuevos del periodo. Las matrículas incluyen
          prospectos de fechas anteriores que ingresaron a
          Matriculado dentro del periodo seleccionado.

        </p>

      </section>

      {/* ===================================== */}
      {/* GRÁFICO DE DONA                        */}
      {/* ===================================== */}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">

        <h2 className="text-base font-semibold text-slate-900">
          Participación por etapa
        </h2>

        <p className="mt-1 text-xs text-slate-500">
          Distribución actual de los leads ingresados
          durante el periodo.
        </p>

        <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row xl:flex-col 2xl:flex-row">

          {/* DONA */}

          <div
            role="img"
            aria-label={`Distribución por etapa de ${total} leads`}
            className="relative h-44 w-44 shrink-0 rounded-full"

            style={{
              background: gradient,
            }}
          >

            <div className="absolute inset-6 flex flex-col items-center justify-center rounded-full bg-white">

              <strong className="text-3xl font-bold tabular-nums text-slate-900">

                {total.toLocaleString("es-PE")}

              </strong>

              <span className="text-xs text-slate-500">
                leads
              </span>

            </div>

          </div>

          {/* LEYENDA Y PARTICIPACIÓN */}

          <div className="max-h-72 w-full flex-1 space-y-3 overflow-y-auto">

            {stages.map(stage => (

              <div
                key={stage.id}
                className="flex items-center justify-between gap-3 text-xs"
              >

                <div className="flex min-w-0 items-center gap-2">

                  <span
                    className="h-3 w-3 shrink-0 rounded-sm"

                    style={{
                      backgroundColor: stage.color,
                    }}
                  />

                  <span className="text-slate-600">

                    {stage.name}

                  </span>

                </div>

                <strong className="shrink-0 tabular-nums text-slate-800">

                  {stage.count}

                  <span className="ml-1 font-normal text-slate-500">

                    ·{" "}

                    {total
                      ? (
                          (stage.count / total) *
                          100
                        ).toFixed(1)
                      : "0.0"}

                    %

                  </span>

                </strong>

              </div>

            ))}

            {stages.length === 0 && (

              <p className="py-4 text-center text-sm text-slate-500">
                Sin leads para el periodo seleccionado.
              </p>

            )}

          </div>

        </div>

        <p className="mt-6 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">

          El gráfico muestra la etapa actual de cada lead
          perteneciente al periodo seleccionado.

        </p>

      </section>

    </div>

  );
}
