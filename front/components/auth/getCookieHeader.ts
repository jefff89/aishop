import "server-only"; // build-time guard: throws immediately if a Client Component ever imports this
import { cookies } from "next/headers";

export async function getCookieHeader(): Promise<string | null> {
  const store = await cookies(); // Next 15+ — drop the `await` if you're on 14
  const all = store.getAll();
  return all.length
    ? all.map(({ name, value }) => `${name}=${value}`).join("; ")
    : null;
}
