/**
 * recipes/new/page.js
 * Create a brand-new recipe and save it into the local Recipe Book.
 */

"use client";

import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { LoadingScreen } from "@/components/LoadingScreen";
import { RecipeForm } from "@/components/RecipeForm";
import { useAppData } from "@/components/DataProvider";
import { createEmptyRecipe } from "@/lib/storage";

export default function NewRecipePage() {
  const router = useRouter();
  const { ready, upsertRecipe } = useAppData();

  if (!ready) return <LoadingScreen />;

  return (
    <AppShell>
      <h1 className="section-title">New recipe</h1>
      <RecipeForm
        initial={createEmptyRecipe()}
        submitLabel="Save recipe"
        onSubmit={async (recipe) => {
          await upsertRecipe(recipe);
          router.replace(`/recipes/${recipe.id}`);
        }}
        onCancel={() => router.back()}
      />
    </AppShell>
  );
}
