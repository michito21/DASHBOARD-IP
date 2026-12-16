"use client";

import {
  useEffect,
  useTransition,
  useSyncExternalStore,
} from "react";

import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

import StageFilter from "./StageFilter";
import DateRangeFilter from "./DateRangeFilter";
import AssignmentPanel from "./AssignmentPanel";
import StageFlowPanel from "./StageFlowPanel";
import DashboardAccordion from "./DashboardAccordion";

import type { getOverview } from "@/lib/metrics/overview";


import ResponsePanel, {
  ResponseTimePanel,
} from "./ResponsePanel";

type Overview = Awaited<ReturnType<typeof getOverview>>;

const STORAGE_KEY = "ip-dashboard-hidden-stages";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("ip-stage-filter", callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("ip-stage-filter", callback);
  };
}

function getSnapshot() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

export default function OverviewPanel({
  data,
}: {
  data: Overview;
}) {
  const router = useRouter();

  const [pending, startTransition] = useTransition();

  const stored = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => "[]"
  );

  let hidden: number[] = [];

  try {
    const parsed = JSON.parse(stored);

    if (Array.isArray(parsed)) {
      hidden = parsed.filter(
        item => typeof item === "number"
      );
    }
  } catch {
    hidden = [];
  }

  function saveHidden(values: number[]) {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(values)
    );

    window.dispatchEvent(
      new Event("ip-stage-filter")
    );
  }

  // Actualización automática cada cinco minutos.
  useEffect(() => {
    const timer = setInterval(() => {
      if (
        !pending &&
        document.visibilityState === "visible"
      ) {
        startTransition(() => router.refresh());
      }
    }, 300000);

    return () => clearInterval(timer);
  }, [router, pending]);

  // Indicadores generales del periodo.
  const cards = [
    {
      label: "Leads ingresados",
      value: data.totalLeads,
    },
    {
      label: "Matrículas del periodo",
      value: data.enrollments,
    },
    {
      label: "Leads convertidos",
      value: data.converted,
    },
    {
      label: "Conversión",
      value: `${data.conversion}%`,
    },
  ];

  // Etapas seleccionadas para el gráfico actual.
  const visible = data.stages.filter(
    stage => !hidden.includes(stage.id)
  );

  return (
    <>
      {/* ENCABEZADO */}

      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-3xl font-bold">
            Dashboard Comercial IP
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            EMBUDO IP · Actualización cada 5 minutos
          </p>
        </div>

        <button
          onClick={() =>
            startTransition(() => router.refresh())
          }
          disabled={pending}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm hover:bg-slate-100 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={pending ? "animate-spin" : ""}
          />

          {pending ? "Actualizando..." : "Actualizar"}
        </button>

      </header>

      {/* FILTRO GLOBAL DE FECHAS */}

      <DateRangeFilter
        key={`${data.dateFrom}-${data.dateTo}`}
        from={data.dateFrom}
        to={data.dateTo}
        today={data.today}
      />

      {/* ÚLTIMA SINCRONIZACIÓN */}

      <p className="mb-4 text-xs text-slate-500">
        Última actualización:{" "}
        {new Date(data.updatedAt).toLocaleString("es-PE", {
          timeZone: "America/Lima",
        })}
      </p>

      {/* INDICADORES PRINCIPALES */}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

        {cards.map(card => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <p className="text-sm text-slate-500">
              {card.label}
            </p>

            <p className="mt-3 text-3xl font-bold text-blue-900">
              {card.value}
            </p>
          </div>
        ))}

      </div>

      {/* ACORDEÓN 1: DISTRIBUCIÓN ACTUAL */}

      <DashboardAccordion
        title="Embudo comercial actual"
        description="Distribución de prospectos en las etapas del embudo"
        defaultOpen={true}
      >

        <section className="bg-white p-6">

          <div className="mb-6 flex items-center justify-between gap-3">

            <div>
              <h2 className="text-lg font-semibold">
                Distribución actual por etapa
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Leads ingresados durante el periodo seleccionado
              </p>
            </div>

            <StageFilter
              stages={data.stages}
              hidden={hidden}
              onApply={saveHidden}
              label="Filtrar etapas"
              searchPlaceholder="Buscar etapa..."
            />

          </div>

          {hidden.length > 0 && (
            <p className="mb-4 text-xs text-blue-600">
              {hidden.length} etapas ocultas
            </p>
          )}

          <div className="space-y-4">

            {visible.map(stage => (
              <div key={stage.id}>

                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <span>{stage.name}</span>

                  <div className="flex items-center gap-3">

                    <span className="text-xs text-slate-500">
                      {data.totalLeads
                        ? (
                            (stage.count / data.totalLeads) *
                            100
                          ).toFixed(1)
                        : "0.0"}
                      %
                    </span>

                    <strong>{stage.count}</strong>

                  </div>
                </div>

                <div className="h-3 overflow-hidden rounded-full bg-slate-100">

                  <div
                    className="h-full rounded-full bg-blue-600 transition-all"
                    style={{
                      width: `${
                        data.totalLeads
                          ? (stage.count / data.totalLeads) * 100
                          : 0
                      }%`,
                    }}
                  />

                </div>

              </div>
            ))}

            {visible.length === 0 && (
              <p className="py-8 text-center text-sm text-slate-500">
                No hay etapas seleccionadas.
              </p>
            )}

          </div>

        </section>

      </DashboardAccordion>

      {/* ACORDEÓN 2: CONVERSIÓN HISTÓRICA */}

      <DashboardAccordion
        title="Conversión histórica"
        description="Avance comercial, citas y enfriamiento de leads"
      >

        <StageFlowPanel data={data.flow} />

      </DashboardAccordion>

      {/* ACORDEÓN 3: DISTRIBUCIÓN DE VENDEDORES */}

      <DashboardAccordion
        title="Distribución y equidad por asesor"
        description="Asignaciones diarias, promedios y comparación de vendedores"
      >

        <AssignmentPanel data={data.assignments} />

      </DashboardAccordion>
{data.response ? (
  <>
    <DashboardAccordion
      title="Respuesta de prospectos"
      description="Leads contactados, respuestas y tasa de respuesta"
    >
      <ResponsePanel data={data.response} />
    </DashboardAccordion>

    <DashboardAccordion
      title="Tiempos de respuesta"
      description="Análisis por vendedor y etapa comercial"
    >
      <ResponseTimePanel data={data.response} />
    </DashboardAccordion>
  </>
) : (
  <DashboardAccordion
    title="Respuesta comercial"
    description="Información temporalmente no disponible"
  >
    <p className="p-6 text-sm text-slate-500">
      No fue posible recuperar los eventos de mensajes.
      Prueba un periodo más corto.
    </p>
  </DashboardAccordion>
)}

    </>
  );
}