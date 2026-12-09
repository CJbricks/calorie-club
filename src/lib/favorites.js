/**
 * favorites.js
 * Starred "Family Favorite" flag on recipes. Separate from the eaten-log
 * ranking used by "What do we eat tonight?" — this is a manual toggle
 * saved on the recipe itself.
 */

/** True when the recipe is marked as a Family Favorite. */
export function isFavorite(recipe) {
  return Boolean(recipe?.isFavorite);
}

/** Return a copy of the recipe with the favorite flag flipped. */
export function withFavoriteToggled(recipe) {
  if (!recipe || typeof recipe !== "object") return recipe;
  return {
    ...recipe,
    isFavorite: !Boolean(recipe.isFavorite),
  };
}

/** Keep only starred Family Favorites (stable order preserved). */
export function filterFamilyFavorites(recipes) {
  return (recipes || []).filter((r) => isFavorite(r));
}
