"use client";

import { useState } from "react";
import type { AccountProfileContract } from "@shared/contract";
import SignInPopover from "@/components/auth/Signin";
import SignoutButton from "@/components/auth/Signout";
import UserMenu from "@/components/auth/UserMenu";
import {
  Home,
  LayoutDashboard,
  Menu,
  Search,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { NavLink } from "./navlink";
import { Chat } from "./chat";
import CartLink from "./cart/CartLink";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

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
      <header className="p-4 flex items-center gap-3 bg-gray-800 text-white shadow-lg">
        <button
          onClick={() => setIsOpen(true)}
          className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
          aria-label="Open menu"
        >
          <Menu size={24} />
        </button>

        <h1 className="ml-4 text-xl text-white font-semibold">
          <NavLink href="/" className="px-3 py-2 rounded-lg transition-colors">
            ShopAi
          </NavLink>
        </h1>

        <NavLink
          href="/search"
          className="flex items-center gap-2 px-3 py-2 rounded-lg transition-colors"
        >
          <Search size={18} />
          <span>Search</span>
        </NavLink>

        {isSignedIn && (
          <NavLink
            href="/dashboard"
            className="px-3 py-2 rounded-lg transition-colors"
          >
            Dashboard
          </NavLink>
        )}
        {isSignedIn && (
          <NavLink
            href="/profile"
            className="px-3 py-2 rounded-lg transition-colors"
          >
            Profile
          </NavLink>
        )}
        {isSignedIn && (
          <Dialog>
            <DialogTrigger
              render={<Button variant="ghost">Chat Assistant</Button>}
            />
            <DialogContent className="sm:max-w-sm">
              <Chat />{" "}
            </DialogContent>
          </Dialog>
        )}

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
      </header>

      <aside
        className={`fixed top-0 left-0 h-full w-80 bg-gray-900 text-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-700">
          <h2 className="text-xl font-bold">Navigation</h2>

          <button
            onClick={() => setIsOpen(false)}
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
            aria-label="Close menu"
          >
            <X size={24} />
          </button>
        </div>

        <nav className="flex-1 p-4 overflow-y-auto">
          <NavLink
            href="/"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg transition-colors mb-2"
          >
            <Home size={20} />
            <span className="font-medium">Home</span>
          </NavLink>

          <NavLink
            href="/search"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg transition-colors mb-2"
          >
            <Search size={20} />
            <span className="font-medium">Search</span>
          </NavLink>

          {isSignedIn && (
            <NavLink
              href="/dashboard"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 p-3 rounded-lg transition-colors mb-2"
            >
              <LayoutDashboard size={20} />
              <span className="font-medium">Dashboard</span>
            </NavLink>
          )}

          {isSignedIn && (
            <NavLink
              href="/profile"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 p-3 rounded-lg transition-colors mb-2"
            >
              <User size={20} />
              <span className="font-medium">Profile</span>
            </NavLink>
          )}

          {isSignedIn && (
            <NavLink
              href="/cart"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 p-3 rounded-lg transition-colors mb-2"
            >
              <ShoppingCart size={20} />
              <span className="font-medium">Cart</span>
            </NavLink>
          )}
        </nav>
      </aside>
    </>
  );
}
