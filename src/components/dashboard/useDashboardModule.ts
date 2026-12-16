"use client";

import { useEffect, useState } from "react";

type Result<T> = {
  key: string;
  data: T | null;
  error: string | null;
};

export function useDashboardModule<T>(url: string, enabled: boolean) {
  const [result, setResult] = useState<Result<T> | null>(null);
  const [attempt, setAttempt] = useState(0);

  const key = `${url}&attempt=${attempt}`;
  const current = result?.key === key ? result : null;
  const settled = current !== null;

  useEffect(() => {
    if (!enabled || settled) return;
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(key, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          const body: { error?: string } = await response.json();
          throw new Error(body.error ?? "No fue posible cargar el módulo.");
        }
        const data = (await response.json()) as T;

        if (!controller.signal.aborted) {
          setResult({ key, data, error: null });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult({
            key,
            data: null,
            error: error instanceof Error ? error.message : "Error de consulta.",
          });
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [enabled, key, settled]);

  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: enabled && !settled,
    retry: () => setAttempt(previous => previous + 1),
  };
}
