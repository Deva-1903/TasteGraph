import type { Category } from "@prisma/client";

export const CATEGORY_VALUES: Category[] = ["FILM", "BOOK", "MUSIC", "FOOD", "PLACE", "IDEA"];

export const CATEGORY_LABELS: Record<Category, string> = {
  FILM: "Film",
  BOOK: "Book",
  MUSIC: "Music",
  FOOD: "Food",
  PLACE: "Place",
  IDEA: "Idea"
};

export const MAX_VISIBLE_CONSTELLATION_NODES = 200;
