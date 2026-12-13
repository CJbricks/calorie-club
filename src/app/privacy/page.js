/**
 * privacy/page.js
 * Short Privacy Policy: local storage facts, Unsplash credits, import
 * attribution, fonts, and contact. No claims beyond what the app does.
 */

"use client";

import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { PageHero } from "@/components/PageHero";
import { PHOTO_CREDITS } from "@/lib/photoCredits";

export default function PrivacyPage() {
  return (
    <AppShell>
      <PageHero
        title="Privacy Policy"
        subtitle="Your kitchen stays yours."
        imageSrc="/hero-kitchen.jpg"
        imageAlt="A man and woman cooking together at a gas range in a warm kitchen"
        objectPosition="38% 45%"
        priority
      />

      <article className="privacy-copy">
        <section>
          <h2>Your data</h2>
          <p>
            We don{"\u2019"}t sell or share your data. Your recipes stay private to
            your household.
          </p>
          <p>
            Signed out, Calorie Club keeps recipes, meal plans, shopping lists,
            and related notes in this browser on your device (IndexedDB). We
            don{"\u2019"}t run ads or analytics trackers in the app.
          </p>
          <p>
            When you sign in for family sharing, the same kitchen data syncs to
            your household{"\u2019"}s private Supabase account storage so phones in
            the household stay in sync. That storage is still yours — we don
            {"\u2019"}t sell it or share it with advertisers. Magic-link sign-in
            uses your email only to authenticate you into the household.
          </p>
        </section>

        <section>
          <h2>Photos</h2>
          <p>
            Site photos are from{" "}
            <a
              href="https://unsplash.com"
              target="_blank"
              rel="noopener noreferrer"
            >
              Unsplash
            </a>{" "}
            and used under the{" "}
            <a
              href="https://unsplash.com/license"
              target="_blank"
              rel="noopener noreferrer"
            >
              Unsplash License
            </a>{" "}
            (free to use). Credits:
          </p>
          <ul>
            {PHOTO_CREDITS.map((photo) => (
              <li key={photo.url + photo.label}>
                {photo.label} —{" "}
                <a href={photo.url} target="_blank" rel="noopener noreferrer">
                  {photo.photographer}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>Imported recipes</h2>
          <p>
            Recipes imported from a link belong to the site they came from. We
            keep a link back to the original source on the recipe when the import
            succeeds. We don{"\u2019"}t claim ownership of that content.
          </p>
          <p>
            From-photo and Speak-it import send temporary photos or audio to a
            model through Vercel{"\u2019"}s AI Gateway so we can pre-fill the form.
            Those files are not saved in Calorie Club. Only a daily count of
            imports per household is stored. You review and tap Save before
            anything is kept as a recipe. Step mic dictation may use the same
            path when the browser{"\u2019"}s built-in speech tools are unavailable.
          </p>
        </section>

        <section>
          <h2>Fonts</h2>
          <p>
            Display type uses{" "}
            <a
              href="https://fonts.adobe.com"
              target="_blank"
              rel="noopener noreferrer"
            >
              Adobe Fonts
            </a>{" "}
            (Mezzotint). Body and UI type use{" "}
            <a
              href="https://fonts.google.com"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google Fonts
            </a>{" "}
            (Libre Bodoni and Libre Franklin).
          </p>
        </section>

        <section>
          <h2>Contact</h2>
          <p>
            Questions about this app? Reach{" "}
            <a
              href="https://evrgrnmarketing.com"
              target="_blank"
              rel="noopener noreferrer"
            >
              Evrgrn Marketing
            </a>
            .
          </p>
        </section>

        <p style={{ marginTop: 28 }}>
          <Link href="/" className="muted">
            ← Back to Recipe Book
          </Link>
        </p>
      </article>
    </AppShell>
  );
}
