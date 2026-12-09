/**
 * account/page.js
 * Account + family sharing: magic-link sign-in, household invites,
 * members, and sign-out. Linked from the header person icon.
 */

"use client";

import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { FamilyAccountPanel } from "@/components/FamilyAccountPanel";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAuth } from "@/components/AuthProvider";
import { PageHero } from "@/components/PageHero";
import { useAppData } from "@/components/DataProvider";

export default function AccountPage() {
  const { ready } = useAppData();
  const { ready: authReady } = useAuth();

  if (!ready || !authReady) return <LoadingScreen />;

  return (
    <AppShell>
      <PageHero
        title="Account"
        subtitle="Share the kitchen with your family."
        imageSrc="/hero-kitchen.jpg"
        imageAlt="A man and woman cooking together at a gas range in a warm kitchen"
        objectPosition="38% 45%"
        priority
      />

      <FamilyAccountPanel />

      <p style={{ marginTop: 24 }}>
        <Link href="/settings" className="muted">
          Settings &amp; backups →
        </Link>
      </p>
    </AppShell>
  );
}
