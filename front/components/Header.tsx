"use client";

import { useState } from "react";
import Link from "next/link";
import type { AccountProfileContract } from "@shared/contract";
import SignInPopover from "@/components/auth/Signin";
import SignoutButton from "@/components/auth/Signout";
import UserMenu from "@/components/auth/UserMenu";
import {
  Home,
  LayoutDashboard,
  Menu,
  Search,
  ShoppingBag,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { NavLink } from "./navlink";
import { Chat } from "./chat";
import CartLink from "./cart/CartLink";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import Image from "next/image";

// The bar is always dark, so its links share one palette: a quiet text pill at
// rest, a filled pill on hover, and a brand-cyan pill for the current route.
const HEADER_LINK =
  "inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors";
const HEADER_LINK_ACTIVE =
  "bg-brand-cyan/15 text-brand-cyan ring-1 ring-inset ring-brand-cyan/30";
const HEADER_LINK_INACTIVE = "text-zinc-300 hover:bg-white/10 hover:text-white";

// The drawer keeps the same palette but lays the links out as full-width rows.
const DRAWER_LINK =
  "mb-1 flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors";
const DRAWER_LINK_ACTIVE =
  "bg-brand-cyan/15 text-brand-cyan ring-1 ring-inset ring-brand-cyan/25";
const DRAWER_LINK_INACTIVE = "text-zinc-300 hover:bg-white/10 hover:text-white";

export default function Header({
  isSignedIn,
  profile,
}: {
  isSignedIn: boolean;
  /**
   * The signed-in shopper's identity (name, email, avatar) resolved by the root
   * layout. Null when nobody is signed in, or when that read failed — in which
   * case the header degrades to the plain sign-out button.
   */
  profile: AccountProfileContract | null;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-brand-ink/90 text-white shadow-lg backdrop-blur-md">
        {/* Spans the full viewport width — no `mx-auto max-w-*` inset — so the
            bar's edge reads as chrome, not as page content. */}
        <div className="flex h-16 w-full items-center gap-2 px-4">
          <button
            onClick={() => setIsOpen(true)}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-zinc-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan/60"
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>

          <h1 className="shrink-0">
            {/* The brand is a logo, not a nav pill — a plain link so it never
                picks up the active-route treatment the nav links use. */}
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-xl px-1.5 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan/60"
            >
              {/* <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-cyan-400 to-cyan-600 text-gray-900 shadow-sm shadow-cyan-500/30"> */}
              {/* <ShoppingBag className="size-5" aria-hidden="true" /> */}
              <Image src="/logo.png" alt="ShopAi Logo" width={60} height={60} />
              {/* </span> */}
              {/* <span className="text-lg font-semibold tracking-tight text-white">
                ShopAi
              </span> */}
            </Link>
          </h1>

          {/* Search is inline from the tablet breakpoint; the signed-in extras
              (Dashboard, Profile, Chat) only join it on wider screens, so the
              bar never crowds — the drawer always carries the full set. */}
          <nav className="ml-3 hidden items-center gap-1 md:flex">
            <NavLink
              href="/search"
              className={HEADER_LINK}
              activeClassName={HEADER_LINK_ACTIVE}
              inactiveClassName={HEADER_LINK_INACTIVE}
            >
              <Search size={18} aria-hidden="true" />
              <span>Search</span>
            </NavLink>

            {isSignedIn && (
              <div className="hidden items-center gap-1 lg:flex">
                <NavLink
                  href="/dashboard"
                  className={HEADER_LINK}
                  activeClassName={HEADER_LINK_ACTIVE}
                  inactiveClassName={HEADER_LINK_INACTIVE}
                >
                  Dashboard
                </NavLink>

                <NavLink
                  href="/profile"
                  className={HEADER_LINK}
                  activeClassName={HEADER_LINK_ACTIVE}
                  inactiveClassName={HEADER_LINK_INACTIVE}
                >
                  Profile
                </NavLink>

                <Dialog>
                  <DialogTrigger
                    render={
                      <Button
                        variant="ghost"
                        className="h-auto rounded-full px-3.5 py-2 text-sm font-medium text-zinc-300 hover:bg-white/10 hover:text-white"
                      >
                        Chat Assistant
                      </Button>
                    }
                  />
                  <DialogContent className="sm:max-w-sm">
                    <Chat />{" "}
                  </DialogContent>
                </Dialog>
              </div>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {isSignedIn && <CartLink />}
            {!isSignedIn ? (
              <SignInPopover />
            ) : profile ? (
              <UserMenu profile={profile} />
            ) : (
              <SignoutButton />
            )}
          </div>
        </div>
      </header>

      <aside
        className={`fixed top-0 left-0 h-full w-80 bg-brand-ink text-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 p-4">
          <h2 className="text-lg font-semibold tracking-tight">Navigation</h2>

          <button
            onClick={() => setIsOpen(false)}
            className="grid size-9 place-items-center rounded-lg text-zinc-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan/60"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-4">
          <NavLink
            href="/"
            onClick={() => setIsOpen(false)}
            className={DRAWER_LINK}
            activeClassName={DRAWER_LINK_ACTIVE}
            inactiveClassName={DRAWER_LINK_INACTIVE}
          >
            <Home size={20} />
            <span>Home</span>
          </NavLink>

          <NavLink
            href="/search"
            onClick={() => setIsOpen(false)}
            className={DRAWER_LINK}
            activeClassName={DRAWER_LINK_ACTIVE}
            inactiveClassName={DRAWER_LINK_INACTIVE}
          >
            <Search size={20} />
            <span>Search</span>
          </NavLink>

          {isSignedIn && (
            <NavLink
              href="/dashboard"
              onClick={() => setIsOpen(false)}
              className={DRAWER_LINK}
              activeClassName={DRAWER_LINK_ACTIVE}
              inactiveClassName={DRAWER_LINK_INACTIVE}
            >
              <LayoutDashboard size={20} />
              <span>Dashboard</span>
            </NavLink>
          )}

          {isSignedIn && (
            <NavLink
              href="/profile"
              onClick={() => setIsOpen(false)}
              className={DRAWER_LINK}
              activeClassName={DRAWER_LINK_ACTIVE}
              inactiveClassName={DRAWER_LINK_INACTIVE}
            >
              <User size={20} />
              <span>Profile</span>
            </NavLink>
          )}

          {isSignedIn && (
            <NavLink
              href="/cart"
              onClick={() => setIsOpen(false)}
              className={DRAWER_LINK}
              activeClassName={DRAWER_LINK_ACTIVE}
              inactiveClassName={DRAWER_LINK_INACTIVE}
            >
              <ShoppingCart size={20} />
              <span>Cart</span>
            </NavLink>
          )}
        </nav>
      </aside>
    </>
  );
}
