"use server";

import { isDashboardEnabled } from "@/lib/dashboard-access";

import { updateTag, refresh } from "next/cache";

export async function refreshOverview() {
  if (!isDashboardEnabled()) {
    throw new Error("Acceso no autorizado.");
  }

  updateTag("kommo-overview");
  refresh();
}
