import { ExploreView } from "@/components/forms/explore-view";

export default function ExplorePage() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <div className="space-y-2">
        <h1 className="text-4xl">Explore</h1>
        <p className="text-muted-foreground">
          Browse people by overlap and rare shared tastes. No feed, just constellations and search.
        </p>
      </div>
      <ExploreView />
    </div>
  );
}
