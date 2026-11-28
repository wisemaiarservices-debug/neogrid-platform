export type ApiStatus = "connected" | "fallback";

export type CoreConnection = {
  catalogueCount: number | null;
  catalogueStatus: string;
  storageStatus: string;
  checkedAt: string;
};

const API_BASE = (
  import.meta.env.VITE_NOVA_CORE_API_BASE || "https://nova-core-api.neohaven.workers.dev"
);
const NORMALIZED_API_BASE = API_BASE.endsWith("/") ? API_BASE.slice(0, -1) : API_BASE;

async function readJson(path: string) {
  const response = await fetch(`${NORMALIZED_API_BASE}${path}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`NOVA Core returned ${response.status}`);
  return response.json();
}

export async function getDashboardSummary(): Promise<{
  status: ApiStatus;
  data: CoreConnection | null;
}> {
  try {
    const health = await readJson("/health");
    if (health.status !== "ok") throw new Error("NOVA Core health check failed");

    const [catalogue, storage] = await Promise.allSettled([
      readJson("/api/v1/data/catalogue"),
      readJson("/api/v1/storage/status"),
    ]);

    const catalogueValue = catalogue.status === "fulfilled" ? catalogue.value : null;
    const storageValue = storage.status === "fulfilled" ? storage.value : null;

    return {
      status: "connected",
      data: {
        catalogueCount: typeof catalogueValue?.returned === "number" ? catalogueValue.returned : null,
        catalogueStatus: catalogueValue?.status || (catalogue.status === "rejected" ? "unavailable" : "unknown"),
        storageStatus: storageValue?.status || (storage.status === "rejected" ? "unavailable" : "unknown"),
        checkedAt: new Date().toISOString(),
      },
    };
  } catch {
    return { status: "fallback", data: null };
  }
}
