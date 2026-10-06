"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

type NavLinkProps = ComponentProps<typeof Link> & {
  /**
   * Classes applied while the link matches the current route. Defaults to the
   * dark-bar pill the drawer has always used, so existing call sites are
   * unchanged; the header passes a lighter, on-brand variant.
   */
  activeClassName?: string;
  /** Classes applied while the link does not match the current route. */
  inactiveClassName?: string;
};

export function NavLink({
  href,
  className = "",
  activeClassName = "bg-gradient-to-r from-brand-cyan to-brand-blue text-brand-ink hover:opacity-90",
  inactiveClassName = "hover:bg-white/10",
  children,
  ...props
}: NavLinkProps) {
  const pathname = usePathname();

  const hrefString = typeof href === "string" ? href : href.pathname;

  const isActive =
    hrefString === "/"
      ? pathname === "/"
      : pathname === hrefString || pathname.startsWith(`${hrefString}/`);

  return (
    <Link
      href={href}
      className={`${className} ${
        isActive ? activeClassName : inactiveClassName
      }`}
      {...props}
    >
      {children}
    </Link>
  );
}
