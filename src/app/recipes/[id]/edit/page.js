/**
 * recipes/[id]/edit/page.js
 * Edit an existing recipe in the Recipe Book.
 */

"use client";

import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { AppShell } from "@/components/AppShell";
import { LoadingScreen } from "@/components/LoadingScreen";
import { PageHero } from "@/components/PageHero";
import { RecipeForm } from "@/components/RecipeForm";
import { useAppData } from "@/components/DataProvider";

export default function EditRecipePage() {
  const params = useParams();
  const router = useRouter();
  const { ready, recipes, upsertRecipe } = useAppData();
  const recipe = useMemo(
    () => recipes.find((r) => r.id === params.id),
    [recipes, params.id],
  );

  if (!ready) return <LoadingScreen />;
  if (!recipe) {
    return (
      <AppShell>
        <h1 className="section-title">Recipe not found</h1>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageHero
        title="Edit recipe"
        subtitle="Tweak and save when it looks right."
        imageSrc="/hero-kitchen.jpg"
        imageAlt="A man and woman cooking together at a gas range in a warm kitchen"
        objectPosition="38% 45%"
      />
      <RecipeForm
        initial={structuredClone(recipe)}
        submitLabel="Save changes"
        onSubmit={async (next) => {
          await upsertRecipe(next);
          router.replace(`/recipes/${next.id}`);
        }}
        onCancel={() => router.back()}
      />
    </AppShell>
  );
}
