"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Check my home", match: (p: string) => p === "/" || p.startsWith("/home") || p.startsWith("/brief") },
  { href: "/appeal", label: "How to appeal", match: (p: string) => p.startsWith("/appeal") },
  { href: "/county", label: "My county", match: (p: string) => p.startsWith("/county") },
  { href: "/method", label: "How it works", match: (p: string) => p.startsWith("/method") || p.startsWith("/demo") },
  { href: "/about", label: "About", match: (p: string) => p.startsWith("/about") },
];

export default function Nav() {
  const path = usePathname() ?? "/";
  return (
    <nav className="nav" aria-label="Main">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={l.match(path) ? "page" : undefined}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
