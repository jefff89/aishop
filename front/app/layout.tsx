import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Providers from "./providers";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import authenticated from "@/components/auth/authenticated";
import AuthProvider from "@/components/auth/AuthProvider";
import { getAccountProfile } from "@/data/profile/profile";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AI Shop",
  description: "Smart Tools. Better Shop.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const isSignedIn = await authenticated();
  // The header avatar menu needs the account's name and photo, which the JWT
  // does not carry, so resolve them here (only for a signed-in visitor — the
  // read 401s for everyone else). Rendering the identity with the layout keeps
  // it in the first paint and refreshes it along with the rest of the tree
  // after a profile save.
  const profile = isSignedIn ? await getAccountProfile() : null;

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <link rel="icon" href="/ai-shop-favicon.ico?v=2" type="image/x-icon" />
      </head>
      <body className="min-h-full">
        <Providers>
          <AuthProvider isSignedIn={isSignedIn}>
            <Header isSignedIn={isSignedIn} profile={profile} />
            {children}
            <Footer />
          </AuthProvider>
        </Providers>
      </body>
    </html>
  );
}
