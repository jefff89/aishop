import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Heart,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export const metadata: Metadata = {
  title: "About ShopAi",
  description:
    "ShopAi is an AI-powered storefront: semantic search, a shopping assistant, and grounded recommendations built on the real product catalog.",
};

/**
 * /about — explains what the AI shop is and how its AI features work.
 *
 * Server component with static copy only (no client state, no fetches). The
 * hero section deliberately repeats the landing `Hero` treatment —
 * `bg-brand-ink`, cyan/violet glow blobs, and the `from-brand-cyan
 * to-brand-violet` gradient — so the page reads as part of the same brand
 * bookend as the footer. Feature copy describes the AI service's actual
 * capabilities (search, chat, RAG-grounded answers, ranking); it does not
 * promise anything the backend does not do.
 */
const FEATURES = [
  {
    icon: Search,
    title: "Semantic search",
    description:
      "Describe what you need in plain language — \u201ca quiet laptop under $1,000\u201d — and the search understands meaning, not just keywords, then filters by category, price, and rating.",
  },
  {
    icon: Bot,
    title: "Shopping assistant",
    description:
      "A chat assistant answers questions about products, compares options, and builds recommendations through conversation, right from the header on any page.",
  },
  {
    icon: ShieldCheck,
    title: "Grounded answers",
    description:
      "Product answers are retrieval-augmented: the AI reads the actual catalog before it speaks, so prices, stock, and specs come from real data — never invented.",
  },
  {
    icon: Sparkles,
    title: "Personalized ranking",
    description:
      "Recommendations learn from your preferences — direction, importance, and attributes you care about — and rank across every category, not just one product type.",
  },
] as const;

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Ask",
    description:
      "Type a search, open the assistant, or browse the feed. Intent is classified first, so the system knows whether you want to find, compare, or ask.",
  },
  {
    step: "02",
    title: "Retrieve & rank",
    description:
      "Catalog filters narrow the field, then retrieval and ranking models order the results by relevance to what you actually asked for.",
  },
  {
    step: "03",
    title: "Buy with confidence",
    description:
      "Every answer points at real products with real prices and stock. Add to cart, check out, and track it all from your dashboard.",
  },
] as const;

export default function AboutPage() {
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-8">
      {/* Hero — same ink + glow + gradient treatment as the homepage Hero. */}
      <section
        aria-label="About ShopAi"
        className="relative overflow-hidden rounded-2xl bg-brand-ink px-8 py-14 text-white sm:px-12 sm:py-20"
      >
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
            About us
          </p>
          <h1 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
            Shopping that understands what you mean
          </h1>
          <p className="mt-4 max-w-xl text-sm text-white/70 sm:text-base">
            ShopAi is an AI-powered storefront. Search in plain language, ask
            the assistant anything, and get recommendations grounded in the real
            catalog — not guesswork.
          </p>
          <Link
            href="/search"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-cyan to-brand-violet px-6 py-2.5 text-sm font-semibold text-brand-ink transition-opacity hover:opacity-90"
          >
            Start searching
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Mission */}
      <section className="max-w-3xl">
        <h2 className="text-2xl font-bold tracking-tight text-foreground">
          Why we built ShopAi
        </h2>
        <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base">
          Online stores are great at showing you everything and bad at showing
          you the right thing. ShopAi flips that: instead of endless filter
          panels, you describe what you want once — and the AI does the
          narrowing. Behind the scenes, a dedicated AI service classifies your
          intent, retrieves matching products from the live catalog, and ranks
          them with models trained on how shoppers actually choose.
        </p>
        <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base">
          The same assistant can answer product questions, compare options, and
          remember your preferences for next time. Everything it says is
          grounded in real catalog data, so prices, stock levels, and specs are
          facts — never hallucinations.
        </p>
      </section>

      {/* Features */}
      <section>
        <h2 className="mb-6 text-2xl font-bold tracking-tight text-foreground">
          What the AI does
        </h2>
        <div className="grid gap-6 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-border bg-card p-6 text-card-foreground"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-brand-cyan to-brand-violet text-brand-ink">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-semibold tracking-tight">
                {title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>



      {/* How it works */}
      <section>
        <h2 className="mb-6 text-2xl font-bold tracking-tight text-foreground">
          How it works
        </h2>
        <ol className="grid gap-6 md:grid-cols-3">
          {HOW_IT_WORKS.map(({ step, title, description }) => (
            <li
              key={step}
              className="rounded-2xl border border-border bg-card p-6 text-card-foreground"
            >
              <span className="text-xs font-semibold uppercase tracking-widest text-brand-cyan">
                {step}
              </span>
              <h3 className="mt-2 text-lg font-semibold tracking-tight">
                {title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {description}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Values + closing CTA */}
      <section className="relative overflow-hidden rounded-2xl bg-brand-ink px-8 py-12 text-white sm:px-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-12 size-64 rounded-full bg-brand-violet/25 blur-3xl"
        />
        <div className="relative flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
              <Heart className="size-5 text-brand-cyan" aria-hidden="true" />
              Our promise
            </h2>
            <p className="mt-3 max-w-xl text-sm text-white/70 sm:text-base">
              Honest answers over persuasive ones. If the AI is unsure, it says
              so. If a product doesn&apos;t exist, it doesn&apos;t invent it.
              Your preferences stay yours.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-gradient-to-r from-brand-cyan to-brand-violet px-6 py-2.5 text-sm font-semibold text-brand-ink transition-opacity hover:opacity-90"
          >
            Explore the catalog
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </main>
  );
}

