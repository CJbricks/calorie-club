/**
 * seed.js
 * A few friendly sample recipes so the app is not empty on first open.
 * They are marked isSample so Reset / Settings can remove them easily.
 * Categories use the four Recipe Book buckets (multi-select).
 */

/** Stable ids for starter recipes — also used to backfill isSample / is_sample. */
export const SAMPLE_RECIPE_IDS = [
  "sample-sheet-pan-chicken",
  "sample-overnight-oats",
  "sample-taco-salad",
  "sample-skillet-brownies",
];

const SAMPLE_RECIPE_ID_SET = new Set(SAMPLE_RECIPE_IDS);

/**
 * True for starter/sample recipes only — never for user-created or imported ones.
 * Prefers the isSample flag; falls back to known seed ids for older local/cloud rows.
 */
export function isSampleRecipe(recipe) {
  if (!recipe || typeof recipe !== "object") return false;
  if (recipe.isSample === true) return true;
  return SAMPLE_RECIPE_ID_SET.has(String(recipe.id || ""));
}

export function createSampleRecipes() {
  const now = new Date().toISOString();
  return [
    {
      id: "sample-sheet-pan-chicken",
      title: "Sheet-Pan Lemon Chicken",
      categories: ["dinner"],
      tags: ["sheet-pan", "lemon"],
      sourceUrl: "",
      servings: 4,
      prepMinutes: 15,
      cookMinutes: 35,
      ovenTemp: "",
      ovenTempUnit: "F",
      caloriesPerServing: 420,
      photoDataUrl: "",
      prepNotes:
        "Marinate chicken in lemon, garlic, and olive oil up to a day ahead. Chop veggies the morning of.",
      ingredients: [
        { id: "i1", quantity: 1.5, unit: "lb", item: "chicken thighs", note: "bone-in" },
        { id: "i2", quantity: 1, unit: "", item: "lemon", note: "zested and juiced" },
        { id: "i3", quantity: 4, unit: "cloves", item: "garlic", note: "minced" },
        { id: "i4", quantity: 2, unit: "tbsp", item: "olive oil", note: "" },
        { id: "i5", quantity: 1, unit: "lb", item: "baby potatoes", note: "halved" },
        { id: "i6", quantity: 1, unit: "bunch", item: "broccoli", note: "florets" },
        { id: "i7", quantity: 1, unit: "tsp", item: "salt", note: "" },
        { id: "i8", quantity: 0.5, unit: "tsp", item: "black pepper", note: "" },
      ],
      steps: [
        { id: "s1", text: "Heat oven to 425°F. Line a sheet pan." },
        { id: "s2", text: "Toss chicken with lemon, garlic, oil, salt, and pepper." },
        { id: "s3", text: "Spread potatoes on the pan; roast 15 minutes." },
        { id: "s4", text: "Add chicken and broccoli; roast 20 more minutes until done." },
        { id: "s5", text: "Rest 5 minutes, then serve with pan juices." },
      ],
      isFavorite: false,
      isSample: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "sample-overnight-oats",
      title: "Berry Overnight Oats",
      categories: ["breakfast", "quick"],
      tags: ["make-ahead"],
      sourceUrl: "",
      servings: 2,
      prepMinutes: 10,
      cookMinutes: 0,
      ovenTemp: "",
      ovenTempUnit: "F",
      caloriesPerServing: 310,
      photoDataUrl: "",
      prepNotes: "Mix jars the night before. Add berries in the morning so they stay bright.",
      ingredients: [
        { id: "i1", quantity: 1, unit: "cup", item: "rolled oats", note: "" },
        { id: "i2", quantity: 1, unit: "cup", item: "milk", note: "dairy or oat" },
        { id: "i3", quantity: 0.5, unit: "cup", item: "Greek yogurt", note: "" },
        { id: "i4", quantity: 1, unit: "tbsp", item: "honey", note: "" },
        { id: "i5", quantity: 1, unit: "cup", item: "mixed berries", note: "fresh or frozen" },
        { id: "i6", quantity: 1, unit: "tsp", item: "vanilla", note: "" },
      ],
      steps: [
        { id: "s1", text: "Stir oats, milk, yogurt, honey, and vanilla in a jar." },
        { id: "s2", text: "Cover and chill overnight (at least 4 hours)." },
        { id: "s3", text: "Top with berries and eat cold, or warm gently." },
      ],
      isFavorite: false,
      isSample: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "sample-taco-salad",
      title: "Weeknight Taco Salad",
      categories: ["dinner", "quick"],
      tags: ["mexican", "weeknight"],
      sourceUrl: "",
      servings: 4,
      prepMinutes: 20,
      cookMinutes: 12,
      ovenTemp: "",
      ovenTempUnit: "F",
      caloriesPerServing: 480,
      photoDataUrl: "",
      prepNotes:
        "Brown the turkey and season it ahead; reheat while you chop lettuce and toppings.",
      ingredients: [
        { id: "i1", quantity: 1, unit: "lb", item: "ground turkey", note: "" },
        { id: "i2", quantity: 1, unit: "packet", item: "taco seasoning", note: "" },
        { id: "i3", quantity: 1, unit: "head", item: "romaine lettuce", note: "chopped" },
        { id: "i4", quantity: 1, unit: "cup", item: "cherry tomatoes", note: "halved" },
        { id: "i5", quantity: 1, unit: "cup", item: "shredded cheese", note: "" },
        { id: "i6", quantity: 1, unit: "can", item: "black beans", note: "drained" },
        { id: "i7", quantity: 1, unit: "", item: "avocado", note: "sliced" },
        { id: "i8", quantity: 0.5, unit: "cup", item: "salsa", note: "" },
      ],
      steps: [
        { id: "s1", text: "Brown turkey in a skillet; stir in taco seasoning and a splash of water." },
        { id: "s2", text: "Chop lettuce and prep toppings while meat finishes." },
        { id: "s3", text: "Build bowls: lettuce, turkey, beans, tomato, cheese, avocado, salsa." },
      ],
      isFavorite: false,
      isSample: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "sample-skillet-brownies",
      title: "Skillet Brownies",
      categories: ["desserts"],
      tags: ["chocolate", "shareable"],
      sourceUrl: "",
      servings: 6,
      prepMinutes: 10,
      cookMinutes: 25,
      ovenTemp: "",
      ovenTempUnit: "F",
      caloriesPerServing: 290,
      photoDataUrl: "",
      prepNotes: "Measure dry ingredients into a jar ahead; dump into the skillet when ready.",
      ingredients: [
        { id: "i1", quantity: 0.5, unit: "cup", item: "butter", note: "" },
        { id: "i2", quantity: 1, unit: "cup", item: "sugar", note: "" },
        { id: "i3", quantity: 2, unit: "", item: "eggs", note: "" },
        { id: "i4", quantity: 0.5, unit: "cup", item: "cocoa powder", note: "" },
        { id: "i5", quantity: 0.5, unit: "cup", item: "flour", note: "" },
        { id: "i6", quantity: 1, unit: "tsp", item: "vanilla", note: "" },
        { id: "i7", quantity: 0.25, unit: "tsp", item: "salt", note: "" },
      ],
      steps: [
        { id: "s1", text: "Heat oven to 350°F. Melt butter in a 10-inch oven-safe skillet." },
        { id: "s2", text: "Stir in sugar, cocoa, salt, vanilla, then eggs and flour." },
        { id: "s3", text: "Bake 20–25 minutes until just set. Scoop warm with ice cream." },
      ],
      isFavorite: false,
      isSample: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

/** Sample meal-plan entries for the current week so Plan/Dinners look alive. */
export function createSampleMealEntries(recipes, anchorDate = new Date()) {
  const dinners = recipes.filter((r) => (r.categories || []).includes("dinner"));
  const breakfast = recipes.find((r) => (r.categories || []).includes("breakfast"));
  if (dinners.length === 0) return [];

  const d = anchorDate instanceof Date ? anchorDate : new Date(anchorDate);
  const day = d.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + mondayOffset);

  const key = (offset) => {
    const x = new Date(monday);
    x.setDate(monday.getDate() + offset);
    const y = x.getFullYear();
    const m = String(x.getMonth() + 1).padStart(2, "0");
    const dd = String(x.getDate()).padStart(2, "0");
    return `${y}-${m}-${dd}`;
  };

  const entries = [
    {
      id: "sample-meal-mon-dinner",
      date: key(0),
      mealSlot: "dinner",
      recipeId: dinners[0].id,
      servings: dinners[0].servings,
    },
    {
      id: "sample-meal-wed-dinner",
      date: key(2),
      mealSlot: "dinner",
      recipeId: dinners[1]?.id || dinners[0].id,
      servings: dinners[1]?.servings || dinners[0].servings,
    },
    {
      id: "sample-meal-fri-dinner",
      date: key(4),
      mealSlot: "dinner",
      recipeId: dinners[0].id,
      servings: dinners[0].servings,
    },
  ];

  if (breakfast) {
    entries.push({
      id: "sample-meal-tue-breakfast",
      date: key(1),
      mealSlot: "breakfast",
      recipeId: breakfast.id,
      servings: breakfast.servings,
    });
  }
  return entries;
}
