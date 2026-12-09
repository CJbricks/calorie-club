/**
 * AppShell.js
 * Sticky top chrome: Calorie Club wordmark (Mezzotint CF via Adobe Fonts)
 * plus a three-item text-only nav bar (Recipe Book, Meal Plan, Create
 * Shopping List). Designed for a 390px phone — clean labels, large tap
 * targets, no hamburger, no emojis.
 */

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Recipe Book", match: (p) => p === "/" || p.startsWith("/recipes") },
  { href: "/plan", label: "Meal Plan", match: (p) => p.startsWith("/plan") },
  {
    href: "/shopping",
    label: "Create Shopping List",
    match: (p) => p.startsWith("/shopping"),
  },
];

export function AppShell({ children, title }) {
  const pathname = usePathname();
  const hideChrome = pathname.includes("/cook");

  if (hideChrome) {
    return <div className="app-shell">{children}</div>;
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div style={{ padding: "12px 16px 6px" }}>
          <div className="wordmark">Calorie Club</div>
          {title ? (
            <p
              className="muted"
              style={{ textAlign: "center", margin: "4px 0 0", fontSize: "0.85rem" }}
            >
              {title}
            </p>
          ) : null}
        </div>
        <nav className="top-nav" aria-label="Main">
          {NAV.map((item) => {
            const current = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={current ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="app-main">{children}</main>
      <footer
        style={{
          maxWidth: 960,
          margin: "0 auto",
          padding: "8px 16px calc(12px + var(--safe-bottom))",
          textAlign: "center",
        }}
      >
        <p className="muted" style={{ margin: 0, fontSize: "0.72rem", letterSpacing: "0.02em" }}>
          Photos by{" "}
          <a href="https://unsplash.com/@soroushkarimi" target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>
            Soroush Karimi
          </a>
          {", "}
          <a href="https://unsplash.com/@thoughtcatalog" target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>
            Thought Catalog
          </a>
          {", "}
          <a href="https://unsplash.com/@brittaniburns" target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>
            Brittani Burns
          </a>
          {", "}
          <a href="https://unsplash.com/@rapdelarea" target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>
            Rap Dela Rea
          </a>
          {", "}
          <a href="https://unsplash.com/@ozym" target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>
            Osmany M Leyva Aldana
          </a>
          {", "}
          <a href="https://unsplash.com/@fikrirasyid" target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>
            Fikri Rasyid
          </a>
          {", & "}
          <a href="https://unsplash.com/@beccatapert" target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>
            Becca Tapert
          </a>{" "}
          on Unsplash
          {" · "}
          <Link href="/settings" style={{ color: "inherit", textDecoration: "underline" }}>
            Settings
          </Link>
        </p>
      </footer>
    </div>
  );
}
