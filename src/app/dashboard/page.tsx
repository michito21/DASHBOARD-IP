import { isDashboardEnabled } from "@/lib/dashboard-access";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getOverview } from "@/lib/metrics/overview";
import OverviewPanel from "@/components/dashboard/OverviewPanel";

type SearchParams = Promise<{
  from?: string | string[];
  to?: string | string[];
}>;

async function DashboardData({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();

  const params = await searchParams;

  const data = await getOverview(
    typeof params.from === "string" ? params.from : undefined,
    typeof params.to === "string" ? params.to : undefined
  );

  return <OverviewPanel data={data} />;
}

export default function DashboardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  if (!isDashboardEnabled()) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <Suspense fallback={<p>Consultando datos de Kommo...</p>}>
          <DashboardData searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
