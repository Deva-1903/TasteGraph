import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CategoryBarChart } from "@/components/charts/category-bar-chart";
import { MiniConstellation } from "@/components/map/mini-constellation";
import { CopyLinkButton } from "@/components/shared/copy-link-button";
import { EmptyState } from "@/components/shared/empty-state";
import { ItemCard } from "@/components/shared/item-card";
import { TagChip } from "@/components/shared/tag-chip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CATEGORY_LABELS, CATEGORY_VALUES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { createCaller } from "@/trpc/server";

type Fingerprint = {
  categoryWeights: Record<string, number>;
  topTags: Array<{ tag: string; weight: number }>;
  signatureItems: Array<{
    itemId: string;
    title: string;
    category: keyof typeof CATEGORY_LABELS;
    canonicalSlug: string;
    weight: number;
  }>;
};

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  const user = await prisma.user.findUnique({
    where: { username: username.toLowerCase() },
    select: { username: true, displayName: true, bio: true }
  });

  if (!user) {
    return {
      title: "Taste Graph profile"
    };
  }

  const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const url = `${base}/u/${user.username}`;

  return {
    title: `${user.displayName} (@${user.username}) · Taste Graph`,
    description: user.bio ?? `${user.displayName}'s taste fingerprint on Taste Graph`,
    openGraph: {
      title: `${user.displayName} on Taste Graph`,
      description: user.bio ?? "Explore this cross-media taste identity map.",
      url,
      type: "profile"
    }
  };
}

export default async function UserProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const caller = await createCaller();
  const data = await caller.user.getByUsername({ username });

  if (!data) {
    notFound();
  }

  const fingerprint = (data.fingerprint?.vector as Fingerprint | null) ?? {
    categoryWeights: CATEGORY_VALUES.reduce(
      (acc, category) => {
        acc[category] = 0;
        return acc;
      },
      {} as Record<string, number>
    ),
    topTags: [],
    signatureItems: []
  };

  const groupedItems = CATEGORY_VALUES.map((category) => ({
    category,
    items: data.userItems.filter((userItem) => userItem.item.category === category)
  }));

  const profileUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/u/${data.username}`;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-6 py-10">
      <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-4xl">{data.displayName}</CardTitle>
            <p className="text-muted-foreground">@{data.username}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="max-w-2xl text-muted-foreground">{data.bio || "This profile has no bio yet."}</p>
            <div className="flex flex-wrap gap-2">
              {data.featuredCategories.map((category) => (
                <TagChip key={category} tag={CATEGORY_LABELS[category]} />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <CopyLinkButton url={profileUrl} />
              {data.isOwner ? (
                <>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/me/add">Add items</Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/me/worlds">Manage worlds</Link>
                  </Button>
                </>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Taste fingerprint</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <CategoryBarChart values={fingerprint.categoryWeights} />
            <div className="flex flex-wrap gap-2">
              {fingerprint.topTags.length ? (
                fingerprint.topTags
                  .slice(0, 10)
                  .map((tag, index) => <TagChip key={`${tag.tag}-${index}`} tag={tag.tag} weight={tag.weight} />)
              ) : (
                <p className="text-sm text-muted-foreground">No tags yet. Add items with context and tags.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Signature items</CardTitle>
          </CardHeader>
          <CardContent>
            {fingerprint.signatureItems.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {fingerprint.signatureItems.map((item) => (
                  <ItemCard key={item.itemId} title={item.title} category={item.category} note={`Rarity weight: ${item.weight.toFixed(2)}`} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No fingerprint yet"
                description="Add public items and mark what shaped you to generate your taste fingerprint."
                ctaHref={data.isOwner ? "/me/add" : undefined}
                ctaLabel={data.isOwner ? "Add taste item" : undefined}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Mini constellation</CardTitle>
          </CardHeader>
          <CardContent>
            <MiniConstellation
              items={fingerprint.signatureItems.map((item) => ({
                id: item.itemId,
                category: item.category,
                title: item.title
              }))}
            />
          </CardContent>
        </Card>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl">By category</h2>
        </div>
        <div className="space-y-8">
          {groupedItems.map((group) => (
            <div key={group.category} className="space-y-3">
              <h3 className="text-xl">{CATEGORY_LABELS[group.category]}</h3>
              {group.items.length ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((userItem) => (
                    <ItemCard
                      key={userItem.id}
                      title={userItem.item.title}
                      creator={userItem.item.creator}
                      year={userItem.item.year}
                      category={userItem.item.category}
                      shapedMe={userItem.shapedMe}
                      rating={userItem.rating}
                      note={userItem.context || userItem.note}
                      tags={Array.from(
                        new Set([
                          ...userItem.item.itemTags.map((tagRef) => tagRef.tag.name),
                          ...userItem.userItemTags.map((tagRef) => tagRef.tag.name)
                        ])
                      )}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title={`No ${CATEGORY_LABELS[group.category]} items yet`}
                  description={
                    data.isOwner
                      ? `Add your first ${CATEGORY_LABELS[group.category].toLowerCase()} item to shape your fingerprint.`
                      : `${data.displayName} has not shared ${CATEGORY_LABELS[group.category].toLowerCase()} items yet.`
                  }
                  ctaHref={data.isOwner ? "/me/add" : undefined}
                  ctaLabel={data.isOwner ? "Add item" : undefined}
                />
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-3xl">Worlds</h2>
        {data.worlds.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {data.worlds.map((world) => (
              <Card key={world.id}>
                <CardHeader>
                  <CardTitle className="text-xl">{world.name}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">{world.description || "No description yet."}</p>
                  <p className="text-sm text-muted-foreground">{world.entries.length} items</p>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/u/${data.username}/world/${world.slug}`}>Open world</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No worlds yet"
            description={data.isOwner ? "Create worlds to curate themed taste constellations." : "No public worlds yet."}
            ctaHref={data.isOwner ? "/me/worlds" : undefined}
            ctaLabel={data.isOwner ? "Create world" : undefined}
          />
        )}
      </section>
    </div>
  );
}
