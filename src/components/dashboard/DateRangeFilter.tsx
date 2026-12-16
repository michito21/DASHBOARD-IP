"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays } from "lucide-react";

interface Props {
  from: string;
  to: string;
  today: string;
}

export default function DateRangeFilter({
  from,
  to,
  today,
}: Props) {
  const router = useRouter();
  const [startDate, setStartDate] = useState(from);
  const [endDate, setEndDate] = useState(to);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function apply() {
    const days =
      (Date.parse(endDate) - Date.parse(startDate)) / 86400000 + 1;

    if (
      !Number.isFinite(days) ||
      days < 1 ||
      endDate > today
    ) {
      setError("Selecciona un rango de fechas válido.");
      return;
    }

    if (days > 7) {
  setError(
    "Por rendimiento, selecciona un periodo máximo de 7 días."
  );
  return;
}

    setError("");

    startTransition(() => {
      router.push(`/dashboard?from=${startDate}&to=${endDate}`);
    });
  }

  return (
    <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-end gap-4">

        <div className="flex items-center gap-2 self-center text-sm font-medium">
          <CalendarDays size={18} />
          Periodo
        </div>

        <label className="flex flex-col gap-1 text-xs text-slate-500">
          Desde
          <input
            type="date"
            value={startDate}
            max={endDate || today}
            onChange={e => setStartDate(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs text-slate-500">
          Hasta
          <input
            type="date"
            value={endDate}
            min={startDate}
            max={today}
            onChange={e => setEndDate(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
          />
        </label>

        <button
          onClick={apply}
          disabled={pending}
          className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {pending ? "Consultando..." : "Aplicar"}
        </button>

      </div>

      {error && (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}