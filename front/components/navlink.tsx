"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

type NavLinkProps = ComponentProps<typeof Link>;

export function NavLink({
  href,
  className = "",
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
        isActive ? "bg-cyan-600 hover:bg-cyan-700" : "hover:bg-gray-700"
      }`}
      {...props}
    >
      {children}
    </Link>
  );
}
