"use client";

import { useState } from "react";
import { ChevronDown, ArrowRight } from "lucide-react";
import StageFilter from "./StageFilter";
import type { getStageFlow } from "@/lib/metrics/stage-flow";

type FlowData = ReturnType<typeof getStageFlow>["summary"];

export default function StageMovementMatrix({
  data,
}: {
  data: FlowData;
}) {
  const [hidden, setHidden] = useState<number[]>([]);
  const [selected, setSelected] = useState(115033532);

  // Etapas actuales e históricas identificadas.
  const stageMap = new Map(
    data.stages.map(stage => [stage.id, stage.name])
  );

  function addStage(id: number, name: string) {
    if (!stageMap.has(id)) {
      stageMap.set(
        id,
        id === 110739595
          ? "Etapa inicial histórica"
          : name === "Otra etapa"
            ? `Etapa histórica (${id})`
            : name
      );
    }
  }

  for (const movement of data.movements) {
    addStage(movement.fromId, movement.from);
    addStage(movement.toId, movement.to);
  }

  const stages = Array.from(
    stageMap,
    ([id, name]) => ({ id, name })
  );

  const visible = stages.filter(
    stage => !hidden.includes(stage.id)
  );

  const origin =
    visible.find(stage => stage.id === selected) ??
    visible[0];

  const matrix = new Map(
    data.movements.map(movement => [
      `${movement.fromId}-${movement.toId}`,
      movement.count,
    ])
  );

  function getCount(from: number, to: number) {
    return matrix.get(`${from}-${to}`) ?? 0;
  }

  const destinations = origin
    ? visible
        .filter(stage => stage.id !== origin.id)
        .map(stage => ({
          ...stage,
          count: getCount(origin.id, stage.id),
        }))
        .sort((a, b) => b.count - a.count)
    : [];

  const topDestination = destinations.find(
    stage => stage.count > 0
  );

  const maxCount = Math.max(
    1,
    ...data.movements.map(movement => movement.count)
  );

  const maxDestination = Math.max(
    1,
    ...destinations.map(stage => stage.count)
  );

  function getColor(stageId: number) {
    if (stageId === 115033884) return "#d97706";
    if (stageId === 115033876) return "#16a34a";

    if (
      stageId === 112407639 ||
      stageId === 143
    ) {
      return "#dc2626";
    }

    return "#2563eb";
  }

  function getCellStyle(count: number, stageId: number) {
    if (count === 0) return {};

    const rgb =
      stageId === 115033884
        ? "217, 119, 6"
        : stageId === 115033876
          ? "22, 163, 74"
          : stageId === 112407639 || stageId === 143
            ? "220, 38, 38"
            : "37, 99, 235";

    return {
      backgroundColor: `rgba(${rgb}, ${
        0.07 + (count / maxCount) * 0.28
      })`,
    };
  }

  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5">

      {/* ENCABEZADO */}

      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">
            Movimientos entre etapas
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Analiza hacia dónde avanzaron los prospectos
            ingresados en el periodo seleccionado.
          </p>
        </div>

        <StageFilter
          stages={stages}
          hidden={hidden}
          onApply={setHidden}
          label="Filtrar etapas de la matriz"
        />
      </div>

      {visible.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">
          Selecciona las etapas que deseas visualizar.
        </p>
      ) : (
        <>
          {/* SELECTOR DE ORIGEN */}

          <div className="mb-6">
            <label
              htmlFor="movement-origin"
              className="mb-2 block text-sm font-medium"
            >
              ¿Desde qué etapa deseas analizar los movimientos?
            </label>

            <select
              id="movement-origin"
              value={origin?.id ?? ""}
              onChange={event =>
                setSelected(Number(event.target.value))
              }
              className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm outline-none focus:border-blue-500 sm:max-w-md"
            >
              {visible.map(stage => (
                <option key={stage.id} value={stage.id}>
                  {stage.name}
                </option>
              ))}
            </select>
          </div>

          {/* RESUMEN */}

          <div className="mb-6 grid gap-4 sm:grid-cols-2">

            <div className="rounded-xl bg-slate-50 p-5">
              <p className="text-xs text-slate-500">
                Etapa de origen
              </p>

              <p className="mt-2 text-xl font-bold text-slate-900">
                {origin?.name}
              </p>
            </div>

            <div className="rounded-xl bg-blue-50 p-5">
              <p className="text-xs text-slate-500">
                Destino visible más frecuente
              </p>

              <p className="mt-2 text-xl font-bold text-blue-900">
                {topDestination?.name ?? "Sin movimientos"}
              </p>

              {topDestination && (
                <p className="mt-1 text-sm text-blue-700">
                  {topDestination.count} leads
                </p>
              )}
            </div>
          </div>

          {/* DISTRIBUCIÓN POR DESTINO */}

          <div className="mb-3 flex items-center gap-2">
            <ArrowRight size={17} className="text-blue-600" />

            <h4 className="font-semibold text-slate-800">
              ¿A qué etapas pasaron?
            </h4>
          </div>

          <div className="space-y-4">

            {destinations
              .filter(stage => stage.count > 0)
              .map(stage => (
                <div key={stage.id}>

                  <div className="mb-1 flex justify-between gap-3 text-sm">
                    <span>{stage.name}</span>

                    <strong style={{ color: getColor(stage.id) }}>
                      {stage.count}
                    </strong>
                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${
                          (stage.count / maxDestination) * 100
                        }%`,
                        backgroundColor: getColor(stage.id),
                      }}
                    />
                  </div>

                </div>
              ))}

            {!topDestination && (
              <p className="py-4 text-sm text-slate-500">
                No se registraron movimientos hacia
                las etapas visibles.
              </p>
            )}

          </div>

          {/* MATRIZ COMPLETA */}

          <details className="group mt-8 rounded-xl border border-slate-200">

            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-semibold text-slate-800 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
              Ver todas las etapas y sus destinos

              <ChevronDown
                size={18}
                className="transition-transform group-open:rotate-180"
              />
            </summary>

            <div className="border-t border-slate-200">

              <p className="p-4 text-xs text-slate-500">
                Filas: etapa de origen. Columnas: etapa de destino.
                Cada celda muestra leads distintos por ruta.
              </p>

              <div className="max-h-[600px] overflow-auto">

                <table className="w-full border-separate border-spacing-0 text-xs">

                  <thead className="sticky top-0 z-20">

                    <tr>
                      <th
                        scope="col"
                        className="sticky left-0 z-30 min-w-44 border-b border-r border-slate-200 bg-slate-100 p-4 text-left"
                      >
                        Desde ↓ / Hacia →
                      </th>

                      {visible.map(stage => (
                        <th
                          key={stage.id}
                          scope="col"
                          className="min-w-28 border-b border-slate-200 bg-slate-100 p-3 text-center"
                        >
                          {stage.name}
                        </th>
                      ))}
                    </tr>

                  </thead>

                  <tbody>

                    {visible.map(from => (
                      <tr key={from.id}>

                        <th
                          scope="row"
                          className="sticky left-0 z-10 border-b border-r border-slate-200 bg-white p-3 text-left font-medium"
                        >
                          {from.name}
                        </th>

                        {visible.map(to => {
                          const count = getCount(from.id, to.id);
                          const same = from.id === to.id;

                          return (
                            <td
                              key={to.id}
                              title={`${from.name} → ${to.name}: ${
                                same ? "No aplica" : `${count} leads`
                              }`}
                              className={`border-b border-slate-100 p-4 text-center ${
                                same
                                  ? "bg-slate-100 text-slate-400"
                                  : count
                                    ? "font-bold text-slate-900"
                                    : "text-slate-400"
                              }`}
                              style={
                                same
                                  ? undefined
                                  : getCellStyle(count, to.id)
                              }
                            >
                              {same ? "—" : count}
                            </td>
                          );
                        })}

                      </tr>
                    ))}

                  </tbody>

                </table>

              </div>
            </div>
          </details>

          {/* LEYENDA */}

          <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500">

            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-blue-500" />
              Movimientos comerciales
            </span>

            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-amber-500" />
              Enfriados
            </span>

            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-green-600" />
              Matriculados
            </span>

            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-red-500" />
              Perdidos
            </span>

          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Un lead puede aparecer en varias rutas si pasó por
            diferentes etapas. Las cantidades corresponden a
            movimientos registrados dentro del periodo analizado.
          </p>

        </>
      )}

    </section>
  );
}