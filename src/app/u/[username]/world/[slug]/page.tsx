import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CopyLinkButton } from "@/components/shared/copy-link-button";
import { EmptyState } from "@/components/shared/empty-state";
import { ItemCard } from "@/components/shared/item-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { createCaller } from "@/trpc/server";

export async function generateMetadata({ params }: { params: Promise<{ username: string; slug: string }> }): Promise<Metadata> {
  const { username, slug } = await params;
  const user = await prisma.user.findUnique({
    where: { username: username.toLowerCase() },
    select: { id: true, username: true, displayName: true }
  });

  if (!user) {
    return { title: "Taste world" };
  }

  const world = await prisma.world.findUnique({
    where: { userId_slug: { userId: user.id, slug } },
    select: { name: true, description: true, visibility: true }
  });

  if (!world || world.visibility === "PRIVATE") {
    return { title: `${user.displayName} · Taste Graph` };
  }

  const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const url = `${base}/u/${user.username}/world/${slug}`;

  return {
    title: `${world.name} · ${user.displayName} · Taste Graph`,
    description: world.description ?? `A curated taste constellation by ${user.displayName}`,
    openGraph: {
      title: `${world.name} · ${user.displayName}`,
      description: world.description ?? "Taste Graph world",
      url,
      type: "article"
    }
  };
}

export default async function WorldPage({ params }: { params: Promise<{ username: string; slug: string }> }) {
  const { username, slug } = await params;
  const caller = await createCaller();

  let data;
  try {
    data = await caller.world.getBySlug({ username, slug });
  } catch {
    notFound();
  }

  if (!data) {
    notFound();
  }

  const worldUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/u/${data.user.username}/world/${data.world.slug}`;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-6 py-10">
      <Card>
        <CardHeader>
          <CardTitle className="text-4xl">{data.world.name}</CardTitle>
          <p className="text-muted-foreground">
            by {data.user.displayName} (@{data.user.username})
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-muted-foreground">{data.world.description || "No description yet."}</p>
          <CopyLinkButton url={worldUrl} />
        </CardContent>
      </Card>

      {data.world.entries.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.world.entries.map((entry) => (
            <ItemCard
              key={entry.id}
              title={entry.userItem.item.title}
              creator={entry.userItem.item.creator}
              year={entry.userItem.item.year}
              category={entry.userItem.item.category}
              shapedMe={entry.userItem.shapedMe}
              rating={entry.userItem.rating}
              note={entry.note || entry.userItem.context || entry.userItem.note}
              tags={entry.userItem.item.itemTags.map((it) => it.tag.name)}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No items in this world"
          description={data.isOwner ? "Add entries from /me/worlds." : "This world has no public entries yet."}
        />
      )}
    </div>
  );
}
