"use server";

import { updateTag, refresh } from "next/cache";

export async function refreshOverview() {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("Acceso no autorizado.");
  }

  updateTag("kommo-overview");
  refresh();
}