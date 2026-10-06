/**
 * Static landing-feed hero (Phase 4), rendered at the very top of the homepage.
 *
 * Uses a CSS gradient background rather than an image so there is NO untrusted
 * image URL to validate (T-04-02 — the safest option is no remote URL at all).
 * All copy is a fixed constant rendered as escaped JSX children (T-04-01).
 *
 * HERO_COPY is a PLACEHOLDER merchandising choice (no CONTEXT.md to source real
 * brand copy from) — swap for real campaign copy when merchandising lands.
 */
const HERO_COPY = {
  eyebrow: "New season",
  headline: "Discover the catalog, curated for you",
  subcopy:
    "Browse featured picks and the full collection — fresh arrivals, every day.",
  cta: "Shop the collection",
} as const;

export default function Hero() {
  return (
    <section
      aria-label="Featured promotion"
      className="relative overflow-hidden rounded-2xl bg-brand-ink px-8 py-14 text-white sm:px-12 sm:py-20"
    >
      {/* Soft cyan / violet glows echoing the logo gradient — decorative only,
          so they stay aria-hidden and the copy remains plain text on ink. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-20 size-64 rounded-full bg-brand-cyan/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-12 size-72 rounded-full bg-brand-violet/25 blur-3xl"
      />
      <div className="relative">
        <p className="text-xs font-semibold uppercase tracking-widest text-brand-cyan">
          {HERO_COPY.eyebrow}
        </p>
        <h2 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
          {HERO_COPY.headline}
        </h2>
        <p className="mt-4 max-w-xl text-sm text-white/70 sm:text-base">
          {HERO_COPY.subcopy}
        </p>
        <span className="mt-8 inline-flex items-center rounded-full bg-gradient-to-r from-brand-cyan to-brand-violet px-6 py-2.5 text-sm font-semibold text-brand-ink">
          {HERO_COPY.cta}
        </span>
      </div>
    </section>
  );
}
