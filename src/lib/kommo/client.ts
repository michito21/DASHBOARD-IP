import "server-only";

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

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (response.status === 204) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Kommo API: HTTP ${response.status}`);
  }

  return response.json() as Promise<T>;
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

    await new Promise(resolve => setTimeout(resolve, 350));
  }

  throw new Error(
    "Se superó el límite de páginas. Reduce el periodo consultado."
  );
}