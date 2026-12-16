import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

interface Props {
  title: string;
  description?: string;
  children: ReactNode;
  defaultOpen?: boolean;
}

export default function DashboardAccordion({
  title,
  description,
  children,
  defaultOpen = false,
}: Props) {
  return (
    <details
      open={defaultOpen}
      className="group mt-5 rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">

        <div>
          <h2 className="font-semibold text-slate-900">
            {title}
          </h2>

          {description && (
            <p className="mt-1 text-xs text-slate-500">
              {description}
            </p>
          )}
        </div>

        <ChevronDown
          size={20}
          className="text-slate-500 transition-transform group-open:rotate-180"
        />
      </summary>

      <div className="border-t border-slate-100 [&>section]:mt-0 [&>section]:rounded-none [&>section]:border-0">
        {children}
      </div>
    </details>
  );
}