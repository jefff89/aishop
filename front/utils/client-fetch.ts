// utils/client-fetch.ts
const apiUrl = () => {
  const url = process.env.NEXT_PUBLIC_API_URL;
  if (!url) {
    throw new Error("API_URL is not set — the backend base URL is required.");
  }
  return url;
};
export async function clientFetch(path: string, options?: RequestInit) {
  return fetch(`${apiUrl()}/${path}`, {
    ...options,
    credentials: "include",
  });
}
