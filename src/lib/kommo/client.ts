import "server-only";
import { createRequestGate, isRetryableStatus, retryDelayMs } from "./request-policy";

// Shared by modules within one Node.js process, not across serverless instances.
const shared = globalThis as typeof globalThis & {
  ipKommoRequestGate?: ReturnType<typeof createRequestGate>;
};
const gate = shared.ipKommoRequestGate ??= createRequestGate();

type KommoPage<T> = {
  _embedded?: Record<string, T[]>;
  _links?: {
    next?: { href: string };
  };
};

export async function kommoRequest<T>(
  path: string,
  params: Record<string, string> = {}
): Promise<T | null> {

  const domain = process.env.KOMMO_SUBDOMAIN;
  const token = process.env.KOMMO_ACCESS_TOKEN;

  if (!domain || !token) {
    throw new Error("Credenciales de Kommo no configuradas.");
  }

  if (!/^[a-z0-9-]+\.kommo\.com$/i.test(domain)) {
    throw new Error("Dominio de Kommo incorrecto.");
  }

  const url = new URL(`https://${domain}/api/v4${path}`);

  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });

  const maxAttempts = 3;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await gate.acquire();

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });

    if (response.status === 204) return null;
    if (response.ok) return response.json() as Promise<T>;

    const delay = retryDelayMs(response.headers.get("Retry-After"), attempt);
    if (response.status === 429) gate.pause(delay);
    await response.body?.cancel().catch(() => {});

    // Do not retry authentication errors or wait indefinitely.
    if (!isRetryableStatus(response.status) || attempt === maxAttempts - 1 || delay > 30_000) {
      throw new Error(`Kommo API: HTTP ${response.status}`);
    }

    console.warn(`[Kommo] HTTP ${response.status}; reintento ${attempt + 1}/2`);
    if (response.status !== 429) {
      await new Promise<void>(resolve => setTimeout(resolve, delay));
    }
  }

  throw new Error("Kommo API: reintentos agotados.");
}

export async function kommoGetAll<T>(
  path: string,
  collection: string,
  params: Record<string, string> = {},
  maxPages = 40
): Promise<T[]> {

  const results: T[] = [];
  const limit = 250;

  for (let page = 1; page <= maxPages; page++) {

    const data = await kommoRequest<KommoPage<T>>(path, {
      ...params,
      page: String(page),
      limit: String(limit),
    });

    if (!data) return results;

    const items = data._embedded?.[collection] ?? [];

    results.push(...items);

    if (!data._links?.next && items.length < limit) {
      return results;
    }

  }

  throw new Error(
    "Se superó el límite de páginas. Reduce el periodo consultado."
  );
}
