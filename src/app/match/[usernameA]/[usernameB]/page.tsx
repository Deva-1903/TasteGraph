import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CategoryBarChart } from "@/components/charts/category-bar-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { TagChip } from "@/components/shared/tag-chip";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CATEGORY_LABELS, CATEGORY_VALUES } from "@/lib/constants";
import { createCaller } from "@/trpc/server";

export async function generateMetadata({
  params
}: {
  params: Promise<{ usernameA: string; usernameB: string }>;
}): Promise<Metadata> {
  const { usernameA, usernameB } = await params;

  return {
    title: `Overlap story: ${usernameA} × ${usernameB} · Taste Graph`,
    description: `Compare taste fingerprints between ${usernameA} and ${usernameB}.`
  };
}

export default async function MatchPage({ params }: { params: Promise<{ usernameA: string; usernameB: string }> }) {
  const { usernameA, usernameB } = await params;
  const caller = await createCaller();
  const data = await caller.similarity.getForPair({ usernameA, usernameB });

  if (!data || !data.similarity) {
    notFound();
  }

  const similarity = data.similarity;
  const userA = data.users[0];
  const userB = data.users[1];

  const scoreByCategory = similarity.scoreByCategory as Record<string, number>;
  const overlaps = similarity.overlapsTop as {
    sharedItemsTop: Array<{ title: string; category: keyof typeof CATEGORY_LABELS; weight: number }>;
    sharedTagsTop: Array<{ tag: string; weight: number }>;
  };

  const fingerprintA = (userA.fingerprint?.vector as { categoryWeights?: Record<string, number> } | null) ?? {};
  const fingerprintB = (userB.fingerprint?.vector as { categoryWeights?: Record<string, number> } | null) ?? {};

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-6 py-10">
      <Card>
        <CardHeader>
          <CardTitle className="text-4xl">Overlap Story</CardTitle>
          <p className="text-muted-foreground">
            {userA.displayName} (@{userA.username}) × {userB.displayName} (@{userB.username})
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-5xl font-semibold">{(similarity.scoreOverall * 100).toFixed(0)}%</p>
          <p className="text-sm text-muted-foreground">Overall similarity score (tag + item rarity + category balance)</p>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Compare fingerprints</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-sm text-muted-foreground">{userA.displayName}</p>
              <CategoryBarChart values={fingerprintA.categoryWeights ?? {}} />
            </div>
            <div>
              <p className="mb-2 text-sm text-muted-foreground">{userB.displayName}</p>
              <CategoryBarChart values={fingerprintB.categoryWeights ?? {}} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Score by category</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {CATEGORY_VALUES.map((category) => (
              <div key={category} className="flex items-center justify-between rounded border border-border/70 px-3 py-2">
                <span>{CATEGORY_LABELS[category]}</span>
                <span>{((scoreByCategory[category] ?? 0) * 100).toFixed(0)}%</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Unexpected overlaps</CardTitle>
          </CardHeader>
          <CardContent>
            {overlaps.sharedItemsTop.length ? (
              <div className="space-y-2">
                {overlaps.sharedItemsTop.slice(0, 12).map((item) => (
                  <div key={`${item.title}-${item.category}`} className="rounded border border-border/70 px-3 py-2">
                    <p className="font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {CATEGORY_LABELS[item.category]} · rarity {item.weight.toFixed(2)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No shared items"
                description="Try adding more public entries or compare with another profile."
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Shared tags</CardTitle>
          </CardHeader>
          <CardContent>
            {overlaps.sharedTagsTop.length ? (
              <div className="flex flex-wrap gap-2">
                {overlaps.sharedTagsTop.slice(0, 20).map((tag, index) => (
                  <TagChip key={`${tag.tag}-${index}`} tag={tag.tag} weight={tag.weight} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No shared tags"
                description="Tag context is key for matching. Add tags to your items to improve overlap quality."
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
