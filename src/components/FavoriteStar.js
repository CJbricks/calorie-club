/**
 * FavoriteStar.js
 * Big phone-friendly star toggle for Family Favorites. Filled accent
 * when starred, outline when not. Stops click bubbling so a star tap
 * on a recipe card does not open the recipe.
 */

"use client";

export function FavoriteStar({
  favorited = false,
  onToggle,
  disabled = false,
  size = "md",
  className = "",
}) {
  const label = favorited ? "Remove from Family Favorites" : "Add to Family Favorites";

  return (
    <button
      type="button"
      className={`favorite-star favorite-star-${size} ${favorited ? "is-on" : "is-off"} ${className}`.trim()}
      aria-label={label}
      aria-pressed={favorited}
      disabled={disabled}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (disabled) return;
        onToggle?.();
      }}
    >
      <svg
        viewBox="0 0 24 24"
        width="1em"
        height="1em"
        aria-hidden="true"
        focusable="false"
      >
        {favorited ? (
          <path
            fill="currentColor"
            d="M12 2.8l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 16.7 6.6 19.6l1-6.1-4.4-4.3 6.1-.9L12 2.8z"
          />
        ) : (
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            d="M12 3.2l2.45 4.96 5.48.8-3.97 3.87.94 5.46L12 15.72 7.1 18.29l.94-5.46-3.97-3.87 5.48-.8L12 3.2z"
          />
        )}
      </svg>
    </button>
  );
}
