import { cookies } from "next/headers";

const apiUrl = () => {
  const url = process.env.API_URL;
  if (!url) {
    throw new Error("API_URL is not set — the backend base URL is required.");
  }
  return url;
};

const cookieHeader = async (): Promise<Record<string, string>> => {
  let store;
  try {
    store = await cookies();
  } catch {
    return {};
  }
  const all = store.getAll();
  return all.length
    ? { cookie: all.map(({ name, value }) => `${name}=${value}`).join("; ") }
    : {};
};

export async function get(path: string): Promise<Response> {
  return fetch(`${apiUrl()}/${path}`, {
    credentials: "include",
    headers: {
      ...(await cookieHeader()),
    },
  });
}

export async function post(path: string, body: unknown): Promise<Response> {
  return fetch(`${apiUrl()}/${path}`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(await cookieHeader()),
    },
    body: JSON.stringify(body),
  });
}

export async function patch(path: string, body: unknown): Promise<Response> {
  return fetch(`${apiUrl()}/${path}`, {
    method: "PATCH",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(await cookieHeader()),
    },
    body: JSON.stringify(body),
  });
}

export async function del(path: string): Promise<Response> {
  return fetch(`${apiUrl()}/${path}`, {
    method: "DELETE",
    credentials: "include",
    headers: {
      ...(await cookieHeader()),
    },
  });
}
