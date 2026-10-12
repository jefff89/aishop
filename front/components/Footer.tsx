import Image from "next/image";
import Link from "next/link";
import { Globe, Mail, Sparkles } from "lucide-react";

/**
 * Site-wide footer, rendered by the root layout under every route.
 *
 * Deliberately mirrors the landing `Hero`'s treatment — the same `bg-brand-ink`
 * surface, the same soft cyan / violet glow blobs, and the same
 * `from-brand-cyan to-brand-violet` gradient for accents — so the page opens
 * and closes on the brand palette (cyan → blue → violet on near-black ink).
 *
 * FOOTER_LINKS / SOCIAL_LINKS are PLACEHOLDER mock data (there are no real
 * careers, legal, or support pages yet); links to routes that exist point at
 * them, the rest anchor to "#". Swap for real destinations when those pages
 * land.
 */
const FOOTER_COLUMNS = [
  {
    title: "Shop",
    links: [
      { label: "All products", href: "/" },
      { label: "Search the catalog", href: "/search" },
      { label: "New arrivals", href: "/" },
      { label: "Trending now", href: "/" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About ShopAi", href: "/about" },
      { label: "Careers", href: "#" },
      { label: "Press kit", href: "#" },
      { label: "Blog", href: "#" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Help center", href: "#" },
      { label: "Shipping & returns", href: "#" },
      { label: "Track an order", href: "#" },
      { label: "Contact us", href: "#" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy policy", href: "#" },
      { label: "Terms of service", href: "#" },
      { label: "Cookie policy", href: "#" },
    ],
  },
] as const;

const SOCIAL_LINKS = [
  { label: "Community", href: "#", icon: Sparkles },
  { label: "Worldwide shipping", href: "#", icon: Globe },
  { label: "hello@shopai.example", href: "#", icon: Mail },
] as const;

/** Matches the header bar: chrome spans the full viewport width. */
export default function Footer() {
  return (
    <footer className="relative overflow-hidden bg-brand-ink text-white">
      {/* Gradient hairline echoing the logo mark along the top edge. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-brand-cyan via-brand-blue to-brand-violet"
      />
      {/* Same decorative glows as the Hero — aria-hidden, copy stays plain. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-20 size-64 rounded-full bg-brand-cyan/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-12 size-72 rounded-full bg-brand-violet/20 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          {/* Brand column */}
          <div className="lg:col-span-1">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-xl px-1 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan/60"
            >
              <Image src="/logo.png" alt="ShopAi Logo" width={40} height={40} />
              <span className="text-lg font-semibold tracking-tight">ShopAi</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm text-white/70">
              The AI-powered storefront that finds the right product before you
              finish typing.
            </p>
            <Link
              href="/about"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-cyan to-brand-violet px-5 py-2.5 text-sm font-semibold text-brand-ink transition-opacity hover:opacity-90"
            >
              About our AI
            </Link>

            <ul className="mt-6 flex flex-col gap-2.5">
              {SOCIAL_LINKS.map(({ label, href, icon: Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    className="inline-flex items-center gap-2 text-sm text-white/70 transition-colors hover:text-brand-cyan"
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Link columns */}
          {FOOTER_COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="text-xs font-semibold uppercase tracking-widest text-brand-cyan">
                {column.title}
              </h2>
              <ul className="mt-4 flex flex-col gap-2.5">
                {column.links.map(({ label, href }) => (
                  <li key={label}>
                    <Link
                      href={href}
                      className="text-sm text-white/70 transition-colors hover:text-white"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-sm text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} ShopAi. All rights reserved.</p>
          <p>
            Built with Next.js, NestJS &amp; a LangChain AI service — grounded
            in the real catalog.
          </p>
        </div>
      </div>
    </footer>
  );
}
