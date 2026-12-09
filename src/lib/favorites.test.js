/**
 * favorites.test.js
 * Star toggle + Family Favorites filter helpers.
 */

import { describe, expect, it } from "vitest";
import {
  filterFamilyFavorites,
  isFavorite,
  withFavoriteToggled,
} from "@/lib/favorites";

describe("favorite flag", () => {
  it("treats missing or false isFavorite as not favorited", () => {
    expect(isFavorite(undefined)).toBe(false);
    expect(isFavorite({})).toBe(false);
    expect(isFavorite({ isFavorite: false })).toBe(false);
  });

  it("toggles the favorite flag without mutating the original", () => {
    const recipe = { id: "r1", title: "Soup", isFavorite: false };
    const starred = withFavoriteToggled(recipe);
    expect(starred.isFavorite).toBe(true);
    expect(recipe.isFavorite).toBe(false);

    const unstarred = withFavoriteToggled(starred);
    expect(unstarred.isFavorite).toBe(false);
    expect(starred.isFavorite).toBe(true);
  });

  it("filters the Recipe Book to starred Family Favorites", () => {
    const recipes = [
      { id: "a", title: "A", isFavorite: true },
      { id: "b", title: "B" },
      { id: "c", title: "C", isFavorite: false },
      { id: "d", title: "D", isFavorite: true },
    ];
    expect(filterFamilyFavorites(recipes).map((r) => r.id)).toEqual(["a", "d"]);
  });
});
