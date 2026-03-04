"use client";

import { Category } from "@prisma/client";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { ConstellationMap, type GraphLink, type GraphNode } from "@/components/map/constellation-map";
import { EmptyState } from "@/components/shared/empty-state";
import { PersonCard } from "@/components/shared/person-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CATEGORY_LABELS, CATEGORY_VALUES } from "@/lib/constants";
import { trpc } from "@/trpc/client";

const DEMO_STEPS = [
  {
    title: "Step 1: Pick an anchor profile",
    description: "Search for a person and choose who the constellation should center around.",
    actionLabel: "Use @devaanand"
  },
  {
    title: "Step 2: Dial discovery settings",
    description: "Apply a category focus and turn on rare overlap mode to surface surprising matches.",
    actionLabel: "Apply rare overlap preset"
  },
  {
    title: "Step 3: Open an overlap story",
    description: "Click any suggestion and open the match page to show the full overlap narrative.",
    actionLabel: "Open top match"
  }
] as const;

export function ExploreView() {
  const { data: session } = useSession();
  const [searchQuery, setSearchQuery] = useState("");
  const [targetUsername, setTargetUsername] = useState<string>(session?.user.username ?? "devaanand");
  const [categoryFocus, setCategoryFocus] = useState<Category | "ALL">("ALL");
  const [rareOverlapOnly, setRareOverlapOnly] = useState(false);
  const [demoStep, setDemoStep] = useState(0);
  const [selectedPerson, setSelectedPerson] = useState<{
    username: string;
    displayName: string;
    bio?: string | null;
    score: number;
  } | null>(null);

  const peopleSearch = trpc.user.searchPeople.useQuery(
    { query: searchQuery, limit: 12 },
    { enabled: searchQuery.trim().length >= 2 }
  );

  const matches = trpc.similarity.getTopMatchesForUser.useQuery({
    username: targetUsername,
    categoryFocus: categoryFocus === "ALL" ? undefined : categoryFocus,
    rareOverlapOnly,
    limit: session?.user ? 20 : 10
  });

  const topMatch = matches.data?.find((match) => match.other)?.other;

  const graph = useMemo(() => {
    const nodes: GraphNode[] = [
      {
        id: `center-${targetUsername}`,
        label: `@${targetUsername}`,
        group: 0,
        score: 1
      }
    ];

    const links: GraphLink[] = [];

    for (const [index, row] of (matches.data ?? []).entries()) {
      if (!row.other) continue;
      nodes.push({
        id: row.other.id,
        label: row.other.displayName,
        group: index % 6,
        score: row.scoreOverall,
        href: `/u/${row.other.username}`
      });
      links.push({
        source: `center-${targetUsername}`,
        target: row.other.id,
        weight: row.scoreOverall
      });
    }

    return { nodes, links };
  }, [matches.data, targetUsername]);

  const runStepAction = () => {
    if (demoStep === 0) {
      setSearchQuery("deva");
      setTargetUsername("devaanand");
      return;
    }

    if (demoStep === 1) {
      setCategoryFocus(Category.IDEA);
      setRareOverlapOnly(true);
      return;
    }

    matches.refetch();
  };

  return (
    <div className="space-y-5">
      <Card className="border-primary/30 bg-gradient-to-r from-white to-primary/5">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Badge variant="outline" className="border-primary/30 text-primary">
              Demo tour
            </Badge>
            <div className="flex items-center gap-1.5">
              {DEMO_STEPS.map((step, index) => (
                <span
                  key={step.title}
                  className={`h-2.5 w-2.5 rounded-full ${index === demoStep ? "bg-primary" : "bg-border"}`}
                />
              ))}
            </div>
          </div>
          <CardTitle className="text-2xl">{DEMO_STEPS[demoStep].title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <p className="text-sm text-muted-foreground">{DEMO_STEPS[demoStep].description}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={runStepAction}>
              {DEMO_STEPS[demoStep].actionLabel}
            </Button>
            {demoStep === 2 && topMatch ? (
              <Button asChild size="sm">
                <Link href={`/match/${targetUsername}/${topMatch.username}`}>Open top match now</Link>
              </Button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button variant="ghost" size="sm" onClick={() => setDemoStep((step) => Math.max(0, step - 1))}>
              Previous
            </Button>
            <Button
              size="sm"
              onClick={() => setDemoStep((step) => (step === DEMO_STEPS.length - 1 ? 0 : step + 1))}
            >
              {demoStep === DEMO_STEPS.length - 1 ? "Restart" : "Next"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Search and filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Find by username</Label>
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search people"
              />
            </div>
            <div className="space-y-2">
              <Label>Category focus</Label>
              <Select
                value={categoryFocus}
                onChange={(e) => setCategoryFocus(e.target.value as Category | "ALL")}
              >
                <option value="ALL">All categories</option>
                {CATEGORY_VALUES.map((category) => (
                  <option key={category} value={category}>
                    {CATEGORY_LABELS[category]}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={rareOverlapOnly} onCheckedChange={setRareOverlapOnly} />
            <Label>Rare overlap only</Label>
          </div>

          {searchQuery.trim().length >= 2 ? (
            <div className="flex flex-wrap gap-2">
              {peopleSearch.isLoading ? (
                <p className="text-sm text-muted-foreground">Searching people...</p>
              ) : peopleSearch.data?.length ? (
                peopleSearch.data.map((person) => (
                  <Button
                    key={person.id}
                    size="sm"
                    variant={targetUsername === person.username ? "default" : "outline"}
                    onClick={() => setTargetUsername(person.username)}
                  >
                    @{person.username}
                  </Button>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No people found. Try another query.</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Tip: type at least 2 characters to pick a different anchor person.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Constellation map</CardTitle>
          </CardHeader>
          <CardContent>
            <ConstellationMap
              nodes={graph.nodes}
              links={graph.links}
              height={420}
              onNodeClick={(node) => {
                if (node.id.startsWith("center-")) return;
                const row = matches.data?.find((entry) => entry.other?.id === node.id);
                if (!row?.other) return;
                setSelectedPerson({
                  username: row.other.username,
                  displayName: row.other.displayName,
                  bio: row.other.bio,
                  score: row.scoreOverall
                });
              }}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>People you overlap with</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {matches.isLoading ? (
              <p className="text-sm text-muted-foreground">Computing matches...</p>
            ) : matches.data?.length ? (
              <div className="space-y-3">
                {matches.data.map((match) => {
                  if (!match.other) return null;
                  return (
                    <div key={match.other.id} className="space-y-2">
                      <PersonCard
                        username={match.other.username}
                        displayName={match.other.displayName}
                        bio={match.other.bio}
                        score={match.scoreOverall}
                        href={`/u/${match.other.username}`}
                      />
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/match/${targetUsername}/${match.other.username}`}>View overlap story</Link>
                      </Button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="No matches yet"
                description="Add more public items and shapedMe context, then return here to see overlap stories."
                ctaHref="/me/add"
                ctaLabel="Add taste items"
              />
            )}
          </CardContent>
        </Card>
      </div>

      {selectedPerson ? (
        <div className="fixed inset-x-4 bottom-4 z-50 w-auto rounded-xl border border-border bg-background p-4 shadow-xl sm:left-auto sm:right-4 sm:max-w-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-serif text-xl">{selectedPerson.displayName}</h3>
              <p className="text-sm text-muted-foreground">@{selectedPerson.username}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setSelectedPerson(null)}>
              Close
            </Button>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{selectedPerson.bio || "No bio."}</p>
          <p className="mt-2 text-sm">Similarity: {(selectedPerson.score * 100).toFixed(0)}%</p>
          <div className="mt-3 flex gap-2">
            <Button asChild size="sm">
              <Link href={`/u/${selectedPerson.username}`}>Open profile</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/match/${targetUsername}/${selectedPerson.username}`}>Compare</Link>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
