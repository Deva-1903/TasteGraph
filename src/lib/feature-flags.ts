export const featureFlags = {
  tmdb: process.env.FEATURE_TMDB === "true",
  googleBooks: process.env.FEATURE_GOOGLE_BOOKS === "true",
  spotify: process.env.FEATURE_SPOTIFY === "true"
};
