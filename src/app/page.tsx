import { redirect } from "next/navigation";
import { isDashboardEnabled } from "@/lib/dashboard-access";

export default function Home() {
  if (isDashboardEnabled()) redirect("/dashboard");
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 text-slate-900">
      <div className="max-w-lg rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold">Dashboard Comercial IP</h1>
        <p className="mt-3 text-sm text-slate-600">El acceso al dashboard todavía no está habilitado.</p>
      </div>
    </main>
  );
}
