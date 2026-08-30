import { cookies } from "next/headers";

export async function setCookieFromResponse(setCookie: string) {
  const cookieStore = await cookies();

  // You'll need to adapt this to the actual cookie
  // returned by your NestJS backend.
  const match = setCookie.match(/^([^=]+)=([^;]+)/);

  if (match) {
    const [, name, value] = match;

    cookieStore.set(name, value, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
  }
}
