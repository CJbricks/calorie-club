/**
 * AppShell.js
 * Sticky top chrome: Calorie Club wordmark (Mezzotint CF via Adobe Fonts),
 * account icon (top right), and a three-item text-only nav bar. Site footer
 * with Evrgrn credit, social icons, and quick links. Phone-first.
 */

"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";

const NAV = [
  { href: "/", label: "Recipe Book", match: (p) => p === "/" || p.startsWith("/recipes") },
  { href: "/plan", label: "Meal Plan", match: (p) => p.startsWith("/plan") },
  {
    href: "/shopping",
    label: "Shopping List",
    match: (p) => p.startsWith("/shopping"),
  },
];

const QUICK_LINKS = [
  { href: "/", label: "Recipe Book" },
  { href: "/plan", label: "Meal Plan" },
  { href: "/shopping", label: "Shopping List" },
  { href: "/account", label: "Account" },
  { href: "/settings", label: "Settings" },
  { href: "/privacy", label: "Privacy Policy" },
];

function AccountPersonIcon() {
  return (
    <svg
      className="account-icon-svg"
      width="26"
      height="26"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="8" r="3.25" />
      <path d="M5.5 19.25c1.6-3.1 3.9-4.5 6.5-4.5s4.9 1.4 6.5 4.5" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 2C6.477 2 2 6.586 2 12.253c0 4.537 2.865 8.38 6.839 9.738.5.094.683-.223.683-.494 0-.244-.009-.89-.014-1.746-2.782.62-3.369-1.38-3.369-1.38-.455-1.186-1.11-1.502-1.11-1.502-.908-.638.069-.625.069-.625 1.004.072 1.532 1.06 1.532 1.06.892 1.57 2.341 1.116 2.91.854.091-.662.35-1.116.636-1.372-2.22-.26-4.555-1.143-4.555-5.087 0-1.124.39-2.043 1.029-2.764-.103-.26-.446-1.306.098-2.723 0 0 .84-.276 2.75 1.055A9.3 9.3 0 0 1 12 6.912a9.3 9.3 0 0 1 2.504.346c1.909-1.331 2.748-1.055 2.748-1.055.546 1.417.203 2.463.1 2.723.64.721 1.028 1.64 1.028 2.764 0 3.954-2.339 4.824-4.566 5.079.359.318.679.945.679 1.904 0 1.374-.012 2.481-.012 2.818 0 .273.18.593.688.492C19.138 20.63 22 16.787 22 12.253 22 6.586 17.523 2 12 2Z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2Zm0 1.5A4.25 4.25 0 0 0 3.5 7.75v8.5A4.25 4.25 0 0 0 7.75 20.5h8.5a4.25 4.25 0 0 0 4.25-4.25v-8.5A4.25 4.25 0 0 0 16.25 3.5h-8.5Zm8.75 1.75a1.125 1.125 0 1 1 0 2.25 1.125 1.125 0 0 1 0-2.25ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 1.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
    </svg>
  );
}

export function AppShell({ children, title }) {
  const pathname = usePathname();
  const hideChrome = pathname.includes("/cook");
  const { isSignedIn } = useAuth();
  const accountCurrent = pathname.startsWith("/account") || pathname.startsWith("/auth");

  if (hideChrome) {
    return <div className="app-shell">{children}</div>;
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-brand-row">
          <span className="header-brand-balance" aria-hidden="true" />
          <div className="header-brand-center">
            <div className="wordmark">Calorie Club</div>
            {title ? (
              <p className="muted header-brand-subtitle">{title}</p>
            ) : null}
          </div>
          <Link
            href="/account"
            className={`account-icon-btn${isSignedIn ? " is-signed-in" : ""}${accountCurrent ? " is-current" : ""}`}
            aria-label="Account"
            aria-current={accountCurrent ? "page" : undefined}
          >
            <AccountPersonIcon />
            {isSignedIn ? <span className="account-icon-dot" aria-hidden="true" /> : null}
          </Link>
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
      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="site-footer-brand">
            <a
              href="https://evrgrnmarketing.com"
              target="_blank"
              rel="noopener noreferrer"
              className="site-footer-logo-link"
              aria-label="Evrgrn Marketing"
            >
              <Image
                src="/evrgrn-logo.png"
                alt="Evrgrn Marketing"
                width={72}
                height={72}
                className="site-footer-logo"
              />
            </a>
            <p className="site-footer-tagline">Eternally Online</p>
            <p className="site-footer-credit">
              Designed by{" "}
              <a
                href="https://evrgrnmarketing.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                Evrgrn Marketing
              </a>
            </p>
            <div className="site-footer-icons">
              <a
                href="https://github.com/CJbricks/calorie-club"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Calorie Club on GitHub"
              >
                <GitHubIcon />
              </a>
              <a
                href="https://www.instagram.com/evrgrnmarketing/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Evrgrn Marketing on Instagram"
              >
                <InstagramIcon />
              </a>
            </div>
          </div>

          <div className="site-footer-links">
            <h2 className="site-footer-heading">Quick Links</h2>
            <ul>
              {QUICK_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="site-footer-copy">©2026 Calorie Club</p>
      </footer>
    </div>
  );
}
