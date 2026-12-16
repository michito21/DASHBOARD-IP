"use client";

import { useEffect, useRef, useState } from "react";
import { Settings, Search } from "lucide-react";

interface Stage {
  id: number;
  name: string;
}

interface Props {
  stages: Stage[];
  hidden: number[];
  label?: string;
  searchPlaceholder?: string;
  onApply: (hidden: number[]) => void;
}

export default function StageFilter({
  stages,
  hidden,
  onApply,
  label = "Filtrar etapas",
  searchPlaceholder = "Buscar etapa...",
}: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function closeOutside(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  function toggleStage(id: number) {
    setDraft(old =>
      old.includes(id)
        ? old.filter(item => item !== id)
        : [...old, id]
    );
  }

  const filtered = stages.filter(stage =>
    stage.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => {
          setDraft([...hidden]);
          setSearch("");
          setOpen(!open);
        }}
        aria-label={label}
        aria-expanded={open}
        className={`rounded-lg border p-2 hover:bg-slate-100 ${
          hidden.length
            ? "border-blue-300 bg-blue-50 text-blue-600"
            : "border-slate-200 text-slate-500"
        }`}
      >
        <Settings size={18} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-3rem)] rounded-lg border border-slate-200 bg-white p-3 shadow-xl">

          <div className="relative mb-3">
            <Search
              size={15}
              className="absolute left-3 top-3 text-slate-400"
            />
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full rounded-md border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 border-b border-slate-200 pb-3 text-sm font-medium">
            <input
              type="checkbox"
              checked={draft.length === 0}
              onChange={e =>
                setDraft(
                  e.target.checked ? [] : stages.map(s => s.id)
                )
              }
              className="accent-blue-600"
            />
            (Seleccionar todo)
          </label>

          <div className="max-h-56 space-y-1 overflow-y-auto py-2">
            {filtered.map(stage => (
              <label
                key={stage.id}
                className="flex cursor-pointer items-center gap-2 rounded px-1 py-1.5 text-sm hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={!draft.includes(stage.id)}
                  onChange={() => toggleStage(stage.id)}
                  className="accent-blue-600"
                />
                {stage.name}
              </label>
            ))}

            {!filtered.length && (
              <p className="py-2 text-sm text-slate-400">
                No se encontraron etapas.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              onClick={() => setOpen(false)}
              className="rounded-md border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50"
            >
              Cancelar
            </button>

            <button
              onClick={() => {
                onApply(draft);
                setOpen(false);
              }}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700"
            >
              Aceptar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}