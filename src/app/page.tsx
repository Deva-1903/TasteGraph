import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LandingPage() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-14 px-6 py-14">
      <section className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div className="space-y-6">
          <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">Cross-media identity map</p>
          <h1 className="text-5xl leading-tight sm:text-6xl">
            Your taste is a graph,<br />
            not a feed.
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground">
            Log the films, books, music, food, places, and ideas that shaped you. Taste Graph turns them into a
            fingerprint, then helps you find people through meaningful overlap and rare shared taste.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/signup">Start mapping</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/explore">Explore constellations</Link>
            </Button>
          </div>
        </div>
        <Card className="border-primary/20 bg-gradient-to-br from-white to-secondary/40">
          <CardHeader>
            <CardTitle className="text-2xl">How discovery works</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>1. Add the things that shaped you and tag them with context.</p>
            <p>2. We compute a fingerprint using rarity-weighted item + tag overlap.</p>
            <p>3. Browse people by constellation map, search, and overlap stories.</p>
            <p className="rounded-lg bg-accent/60 p-3 text-foreground">No infinite feed. No scraping. No dark patterns.</p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
