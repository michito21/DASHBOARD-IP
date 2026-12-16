"use client";

import {
  LayoutDashboard,
  Workflow,
  Users,
  MessagesSquare,
} from "lucide-react";

export type DashboardView =
  | "general"
  | "embudo"
  | "asesores"
  | "atencion";

const sections = [
  {
    id: "general",
    label: "Vista general",
    icon: LayoutDashboard,
  },
  {
    id: "embudo",
    label: "Embudo comercial",
    icon: Workflow,
  },
  {
    id: "asesores",
    label: "Gestión de asesores",
    icon: Users,
  },
  {
    id: "atencion",
    label: "Atención comercial",
    icon: MessagesSquare,
  },
] as const;

interface Props {
  active: DashboardView;
  onChange: (view: DashboardView) => void;
}

export default function DashboardNavigation({
  active,
  onChange,
}: Props) {
  return (
    <nav
      aria-label="Secciones del dashboard"
      className="mb-6 flex gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2 shadow-sm"
    >
      {sections.map(section => {
        const Icon = section.icon;
        const selected = active === section.id;

        return (
          <button
            key={section.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(section.id)}
            className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
              selected
                ? "bg-blue-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-blue-900"
            }`}
          >
            <Icon size={18} />

            <span>{section.label}</span>
          </button>
        );
      })}
    </nav>
  );
}