import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { kommoGetAll } from "./client";

type KommoUser = { id: number; name: string };

async function cachedUsers(window: number) {
  "use cache";
  cacheLife({ stale: 30, revalidate: 300, expire: 600 });
  cacheTag("kommo-overview");
  console.log("[Kommo] Directorio de usuarios | Ventana", window);
  const users = await kommoGetAll<KommoUser>("/users", "users");
  return users.map(({ id, name }) => ({ id, name }));
}

export function getKommoUsers() {
  return cachedUsers(Math.floor(Date.now() / 300_000));
}
