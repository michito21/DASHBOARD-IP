"use client";

import {
  useState,
  useEffect,
  useTransition,
  useSyncExternalStore,
} from "react";

import { useRouter } from "next/navigation";
import Image from "next/image";

import {
  RefreshCw,
  Users,
  MessageCircle,
  CalendarCheck,
  GraduationCap,
  UserCheck,
  TrendingUp,
} from "lucide-react";

import { refreshOverview } from "@/app/dashboard/actions";

import StageFilter from "./StageFilter";
import DateRangeFilter from "./DateRangeFilter";
import AssignmentPanel from "./AssignmentPanel";
import StageFlowPanel from "./StageFlowPanel";
import DashboardAccordion from "./DashboardAccordion";
import ManagementCharts from "./ManagementCharts";

import DashboardNavigation, {
  type DashboardView,
} from "./DashboardNavigation";

import ResponsePanel, {
  ResponseTimePanel,
} from "./ResponsePanel";

import type { getOverview } from "@/lib/metrics/overview";
import type { getAssignmentSummary } from "@/lib/metrics/assignments";
import type { getResponseMetrics } from "@/lib/metrics/response";
import { useDashboardModule } from "./useDashboardModule";

type Overview = Awaited<ReturnType<typeof getOverview>>;

const STORAGE_KEY = "ip-dashboard-hidden-stages";

// ========================================
// FILTROS PERSISTENTES
// ========================================

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);

  window.addEventListener(
    "ip-stage-filter",
    callback
  );

  return () => {
    window.removeEventListener(
      "storage",
      callback
    );

    window.removeEventListener(
      "ip-stage-filter",
      callback
    );
  };
}

function getSnapshot() {
  try {
    return localStorage.getItem(
      STORAGE_KEY
    ) ?? "[]";
  } catch {
    return "[]";
  }
}

function DashboardModuleStatus({
  loading, error, onRetry,
}: {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <div role="status" className="space-y-3 p-6">
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <RefreshCw size={16} className="animate-spin" />
          Consultando información en Kommo...
        </p>
        <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
      </div>
    );
  }
  if (!error) {
    return <p className="p-6 text-sm text-slate-500">Pendiente de consulta.</p>;
  }
  return (
    <div role="alert" className="p-6">
      <p className="text-sm text-slate-600">{error}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-100"
      >
        Reintentar módulo
      </button>
    </div>
  );
}

// ========================================
// COMPONENTE PRINCIPAL
// ========================================

export default function OverviewPanel({
  data,
}: {
  data: Overview;
}) {

  const router = useRouter();

  const [activeView, setActiveView] =
    useState<DashboardView>("general");

  const [pending, startTransition] =
    useTransition();

  const query = new URLSearchParams({
    from: data.dateFrom,
    to: data.dateTo,
    window: String(data.cacheWindow),
    revision: data.updatedAt,
  }).toString();

  const assignments = useDashboardModule<
    Awaited<ReturnType<typeof getAssignmentSummary>>
  >(
    `/api/dashboard/module?${query}&module=assignments`,
    activeView === "asesores"
  );

  const response = useDashboardModule<
    Awaited<ReturnType<typeof getResponseMetrics>>
  >(
    `/api/dashboard/module?${query}&module=response`,
    activeView === "general" || activeView === "atencion"
  );

  // ======================================
  // CONFIGURACIÓN DE ETAPAS OCULTAS
  // ======================================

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

  // ======================================
  // ACTUALIZACIÓN MANUAL
  // ======================================

  function handleRefresh() {
    startTransition(async () => {
      await refreshOverview();
    });
  }

  // ======================================
  // ACTUALIZACIÓN AUTOMÁTICA CADA 5 MINUTOS
  // ======================================

  useEffect(() => {

    const timer = setInterval(() => {

      if (
        !pending &&
        document.visibilityState === "visible"
      ) {

        startTransition(() => {
          router.refresh();
        });

      }

    }, 300000);

    return () => clearInterval(timer);

  }, [router, pending]);

  // ======================================
  // INDICADORES GERENCIALES
  // ======================================

  const cards = [

    {
      label: "Leads ingresados",

      value: data.totalLeads,

      description:
        "Nuevos prospectos del periodo",

      icon: Users,

      color: "bg-blue-50 text-blue-700",
    },

    {
      label: "Tasa de respuesta",

      value: response.data?.contacted
        ? `${response.data.responseRate}%`
        : "—",

      description: response.data
        ? `${response.data.responded} de ${response.data.contacted} contactados`
        : response.loading
          ? "Consultando respuestas..."
          : response.error
            ? "Consulta no disponible"
            : "Abre Atención comercial",

      icon: MessageCircle,

      color: "bg-cyan-50 text-cyan-700",
    },

    {
      label: "Llegaron a cita",

      value: data.appointments,

      description:
        "Entradas a cita de leads nuevos",

      icon: CalendarCheck,

      color: "bg-amber-50 text-amber-700",
    },

    {
      label: "Matrículas del periodo",

      value: data.enrollments,

      description:
        "Incluye prospectos anteriores",

      icon: GraduationCap,

      color: "bg-emerald-50 text-emerald-700",
    },

    {
      label: "Nuevos leads matriculados",

      value: data.converted,

      description:
        "Leads ingresados en el periodo",

      icon: UserCheck,

      color: "bg-violet-50 text-violet-700",
    },

    {
      label: "Conversión de nuevos leads",

      value: `${data.conversion}%`,

      description:
        "Matriculados / leads nuevos",

      icon: TrendingUp,

      color: "bg-indigo-50 text-indigo-700",
    },

  ];

  // ======================================
  // ETAPAS VISIBLES
  // ======================================

  const visible = data.stages.filter(
    stage => !hidden.includes(stage.id)
  );

  // ======================================
  // INTERFAZ
  // ======================================

  return (

    <>

      {/* ================================== */}
      {/* ENCABEZADO PRINCIPAL               */}
      {/* ================================== */}

      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Image
            src="/brand/logo-ip-blue.png"
            alt=""
            width={940}
            height={210}
            className="h-auto w-36 shrink-0 sm:w-44"
            unoptimized
          />

          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">

              Dashboard Comercial IP

            </h1>

            <p className="mt-1 text-sm text-slate-500">

              Instituto Politécnico · EMBUDO IP

            </p>
          </div>

        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={pending}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium shadow-sm hover:bg-slate-100 disabled:opacity-50"
        >

          <RefreshCw
            size={16}
            className={
              pending ? "animate-spin" : ""
            }
          />

          {pending
            ? "Actualizando..."
            : "Actualizar"}

        </button>

      </header>

      {/* ================================== */}
      {/* NAVEGACIÓN PRINCIPAL               */}
      {/* ================================== */}

      <DashboardNavigation
        active={activeView}
        onChange={setActiveView}
      />

      {/* ================================== */}
      {/* FILTRO GLOBAL DE FECHAS            */}
      {/* ================================== */}

      <DateRangeFilter
        key={`${data.dateFrom}-${data.dateTo}`}
        from={data.dateFrom}
        to={data.dateTo}
        today={data.today}
      />

      {/* MÓDULO 1: VISTA GENERAL */}

      <div hidden={activeView !== "general"}>

        {/* ================================== */}
        {/* PERIODO Y ÚLTIMA ACTUALIZACIÓN     */}
        {/* ================================== */}

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

          <p className="text-xs text-slate-500">

            Periodo:{" "}

            {new Date(
              `${data.dateFrom}T00:00:00-05:00`
            ).toLocaleDateString("es-PE", {
              timeZone: "America/Lima",
            })}

            {" — "}

            {new Date(
              `${data.dateTo}T00:00:00-05:00`
            ).toLocaleDateString("es-PE", {
              timeZone: "America/Lima",
            })}

          </p>

          <div className="flex items-center gap-2 text-xs text-slate-500">

            <span
              className={`h-2 w-2 rounded-full ${
                pending
                  ? "animate-pulse bg-amber-500"
                  : "bg-emerald-500"
              }`}
            />

            {pending ? (

              <span>
                Actualizando información...
              </span>

            ) : (

              <span>

                Última actualización:{" "}

                {new Date(
                  data.updatedAt
                ).toLocaleString("es-PE", {
                  timeZone: "America/Lima",
                })}

                {" · "}

                Cada 5 minutos

              </span>

            )}

          </div>

        </div>

        {/* ================================== */}
        {/* TARJETAS DE INDICADORES            */}
        {/* ================================== */}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">

          {cards.map(card => {

            const Icon = card.icon;

            return (

              <div
                key={card.label}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >

                <div
                  className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${card.color}`}
                >

                  <Icon size={20} />

                </div>

                <p className="text-xs font-medium text-slate-500">

                  {card.label}

                </p>

                <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight text-slate-900">

                  {card.value}

                </p>

                <p className="mt-2 text-xs leading-relaxed text-slate-500">

                  {card.description}

                </p>

              </div>

            );

          })}

        </div>

        {/* GRÁFICOS GERENCIALES */}

        <ManagementCharts data={data} />

        {/* DISTRIBUCIÓN ACTUAL */}

        <DashboardAccordion
          title="Embudo comercial actual"
          description="Distribución detallada de prospectos por etapa"
          defaultOpen={false}
        >

          <section className="bg-white p-6">

            <div className="mb-6 flex items-center justify-between gap-3">

              <div>

                <h2 className="text-lg font-semibold text-slate-900">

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

            {/* BARRAS POR ETAPA */}

            <div className="space-y-4">

              {visible.map(stage => (

                <div key={stage.id}>

                  <div className="mb-1 flex justify-between gap-3 text-sm">

                    <span>
                      {stage.name}
                    </span>

                    <div className="flex items-center gap-3">

                      <span className="text-xs tabular-nums text-slate-500">

                        {data.totalLeads
                          ? (
                              (stage.count /
                                data.totalLeads) *
                              100
                            ).toFixed(1)
                          : "0.0"}

                        %

                      </span>

                      <strong className="tabular-nums">

                        {stage.count}

                      </strong>

                    </div>

                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">

                    <div

                      className={`h-full rounded-full transition-all ${
                        stage.id === 115033876
                          ? "bg-emerald-600"
                          : stage.id === 115033884
                            ? "bg-amber-500"
                            : stage.id === 112407639 ||
                                stage.id === 143
                              ? "bg-red-500"
                              : "bg-blue-600"
                      }`}

                      style={{
                        width: `${
                          data.totalLeads
                            ? (stage.count /
                                data.totalLeads) *
                              100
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

            {/* LEYENDA */}

            <div className="mt-6 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500">

              <span className="flex items-center gap-2">

                <span className="h-3 w-3 rounded bg-blue-600" />

                Etapas comerciales

              </span>

              <span className="flex items-center gap-2">

                <span className="h-3 w-3 rounded bg-emerald-600" />

                Matriculados

              </span>

              <span className="flex items-center gap-2">

                <span className="h-3 w-3 rounded bg-amber-500" />

                Enfriados

              </span>

              <span className="flex items-center gap-2">

                <span className="h-3 w-3 rounded bg-red-500" />

                Perdidos

              </span>

            </div>

          </section>

        </DashboardAccordion>

      </div>

      {/* ================================== */}
      {/* MÓDULO 2: EMBUDO COMERCIAL         */}
      {/* ================================== */}

      <div hidden={activeView !== "embudo"}>

        <DashboardAccordion
          title="Conversión histórica"
          description="Avance comercial, citas, transiciones y enfriamiento de leads"
          defaultOpen={true}
        >

          <StageFlowPanel
            data={data.flow}
          />

        </DashboardAccordion>

      </div>

      {/* ================================== */}
      {/* MÓDULO 3: GESTIÓN DE ASESORES      */}
      {/* ================================== */}

      <div hidden={activeView !== "asesores"}>

        <DashboardAccordion
          title="Distribución y equidad por asesor"
          description="Asignaciones diarias, promedios y comparación de vendedores"
          defaultOpen={true}
        >

          {assignments.data ? (
            <AssignmentPanel data={assignments.data} />
          ) : (
            <DashboardModuleStatus
              loading={assignments.loading}
              error={assignments.error}
              onRetry={assignments.retry}
            />
          )}

        </DashboardAccordion>

      </div>

      {/* ================================== */}
      {/* MÓDULO 4: ATENCIÓN COMERCIAL       */}
      {/* ================================== */}

      <div hidden={activeView !== "atencion"}>

        {response.data ? (

          <>

            <ResponseTimePanel data={response.data} />

            {/* RESPUESTA DE PROSPECTOS */}

            <DashboardAccordion
              title="Respuesta de prospectos"
              description="Leads contactados, respuestas y tasa de respuesta"
              defaultOpen={true}
            >

              <ResponsePanel
                data={response.data}
              />

            </DashboardAccordion>

          </>

        ) : (

          <section className="mt-5 rounded-xl border border-slate-200 bg-white shadow-sm">
            <h2 className="px-6 pt-6 text-xl font-semibold">
              Tiempos de respuesta
            </h2>

            <DashboardModuleStatus
              loading={response.loading}
              error={response.error}
              onRetry={response.retry}
            />

          </section>

        )}

      </div>

      {/* ================================== */}
      {/* PIE DE PÁGINA                     */}
      {/* ================================== */}

      <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 py-5 text-xs text-slate-400">

        <span>

          Instituto Politécnico · Dashboard Comercial

        </span>

        <span>

          Fuente de información: Kommo CRM

        </span>

      </footer>

    </>

  );
}
