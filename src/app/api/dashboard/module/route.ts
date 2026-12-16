import { getDashboardModule } from "@/lib/metrics/overview";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  // Mantener este control hasta implementar autenticación.
  if (process.env.NODE_ENV !== "development") {
    return new Response(null, { status: 404, headers });
  }

  const params = new URL(request.url).searchParams;
  const moduleName = params.get("module");
  const from = params.get("from");
  const to = params.get("to");
  const window = params.get("window");

  if (
    (moduleName !== "assignments" && moduleName !== "response") ||
    !from || !to || !window
  ) {
    return Response.json(
      { error: "Solicitud de módulo inválida." },
      { status: 400, headers }
    );
  }

  try {
    const data = await getDashboardModule(moduleName, from, to, Number(window));

    if (!data) {
      return Response.json(
        { error: "Periodo o ventana no válida. Actualiza el dashboard." },
        { status: 400, headers }
      );
    }

    return Response.json(data, { headers });
  } catch (error) {
    console.error(
      "[Kommo] Error del módulo", moduleName,
      error instanceof Error ? error.message : "Error desconocido"
    );

    return Response.json(
      { error: "No fue posible recuperar este módulo. Reintenta la consulta." },
      { status: 502, headers }
    );
  }
}
