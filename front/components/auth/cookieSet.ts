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
      // `COOKIE_SECURE` wins when set, so a production build can run over plain
      // http on a trusted network (the same switch the backend exposes in
      // back/src/users/auth/cookie.ts — see docs/docker.md). Without it the
      // cookie is Secure in production builds only, which is why
      // docker-compose.yml sets COOKIE_SECURE=false for local http access.
      secure: process.env.COOKIE_SECURE
        ? process.env.COOKIE_SECURE !== "false"
        : process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
  }
}
