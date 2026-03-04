"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Category, Intimacy } from "@prisma/client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ItemCard } from "@/components/shared/item-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORY_LABELS, CATEGORY_VALUES } from "@/lib/constants";
import { trpc } from "@/trpc/client";

const existingSchema = z.object({
  itemId: z.string().uuid(),
  shapedMe: z.boolean(),
  rating: z.number().int().min(1).max(5).nullable(),
  intimacy: z.nativeEnum(Intimacy),
  note: z.string().max(2000).optional(),
  context: z.string().max(2000).optional(),
  tagNames: z.string().max(400).optional()
});

const manualSchema = z.object({
  category: z.nativeEnum(Category),
  title: z.string().min(1).max(200),
  creator: z.string().max(160).optional(),
  year: z.number().int().min(1000).max(2100).optional(),
  itemTags: z.string().max(400).optional(),
  shapedMe: z.boolean(),
  rating: z.number().int().min(1).max(5).nullable(),
  intimacy: z.nativeEnum(Intimacy),
  note: z.string().max(2000).optional(),
  context: z.string().max(2000).optional(),
  userTags: z.string().max(400).optional()
});

type ExistingValues = z.infer<typeof existingSchema>;
type ManualValues = z.infer<typeof manualSchema>;

function parseTags(input?: string): string[] {
  if (!input) return [];
  return input
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

export function AddItemForm() {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchCategory, setSearchCategory] = useState<Category | "ALL">("ALL");
  const [message, setMessage] = useState<string | null>(null);

  const utils = trpc.useUtils();

  const search = trpc.item.search.useQuery(
    {
      query: searchQuery,
      category: searchCategory === "ALL" ? undefined : searchCategory,
      limit: 24
    },
    {
      enabled: searchQuery.trim().length >= 2
    }
  );

  const addExisting = trpc.userItem.addExisting.useMutation({
    onSuccess: async () => {
      setMessage("Added to your graph.");
      await Promise.all([
        utils.similarity.getTopMatchesForUser.invalidate(),
        utils.user.getByUsername.invalidate()
      ]);
    }
  });

  const createManual = trpc.item.createManual.useMutation();

  const existingForm = useForm<ExistingValues>({
    resolver: zodResolver(existingSchema),
    defaultValues: {
      itemId: "",
      shapedMe: true,
      rating: 5,
      intimacy: Intimacy.PUBLIC,
      note: "",
      context: "",
      tagNames: ""
    }
  });

  const manualForm = useForm<ManualValues>({
    resolver: zodResolver(manualSchema),
    defaultValues: {
      category: Category.FILM,
      title: "",
      creator: "",
      year: undefined,
      itemTags: "",
      shapedMe: true,
      rating: 5,
      intimacy: Intimacy.PUBLIC,
      note: "",
      context: "",
      userTags: ""
    }
  });

  const selectedItem = search.data?.find((item) => item.id === existingForm.watch("itemId"));

  const submitExisting = existingForm.handleSubmit(async (values) => {
    setMessage(null);
    await addExisting.mutateAsync({
      itemId: values.itemId,
      shapedMe: values.shapedMe,
      rating: values.rating,
      intimacy: values.intimacy,
      note: values.note,
      context: values.context,
      tagNames: parseTags(values.tagNames)
    });
  });

  const submitManual = manualForm.handleSubmit(async (values) => {
    setMessage(null);

    const createdItem = await createManual.mutateAsync({
      category: values.category,
      title: values.title,
      creator: values.creator,
      year: values.year,
      tagNames: parseTags(values.itemTags)
    });

    await addExisting.mutateAsync({
      itemId: createdItem.id,
      shapedMe: values.shapedMe,
      rating: values.rating,
      intimacy: values.intimacy,
      note: values.note,
      context: values.context,
      tagNames: parseTags(values.userTags)
    });

    manualForm.reset({
      ...manualForm.getValues(),
      title: "",
      creator: "",
      year: undefined,
      itemTags: "",
      note: "",
      context: "",
      userTags: ""
    });
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Add from existing graph</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="search">Search title, creator, or tag</Label>
            <Input id="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="e.g. Tarkovsky, ramen, shoegaze" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="categoryFilter">Category filter</Label>
            <Select
              id="categoryFilter"
              value={searchCategory}
              onChange={(e) => setSearchCategory(e.target.value as Category | "ALL")}
            >
              <option value="ALL">All categories</option>
              {CATEGORY_VALUES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_LABELS[category]}
                </option>
              ))}
            </Select>
          </div>

          {searchQuery.trim().length < 2 ? (
            <EmptyState
              title="Search the shared graph"
              description="Type at least 2 characters to find existing taste nodes, then add your own context."
            />
          ) : search.isLoading ? (
            <p className="text-sm text-muted-foreground">Searching...</p>
          ) : search.data?.length ? (
            <div className="max-h-[320px] space-y-2 overflow-auto rounded-lg border border-border/70 p-2">
              {search.data.map((item) => {
                const active = existingForm.watch("itemId") === item.id;
                return (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => existingForm.setValue("itemId", item.id)}
                    className={`w-full rounded-lg border p-2 text-left transition ${
                      active ? "border-primary bg-primary/5" : "border-border/60 hover:border-primary/40"
                    }`}
                  >
                    <p className="font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.creator || "Unknown creator"}</p>
                  </button>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No items found"
              description="Try a broader search term or create it manually in the panel on the right."
            />
          )}

          {selectedItem ? (
            <div className="space-y-3 rounded-lg border border-border/70 p-3">
              <ItemCard
                title={selectedItem.title}
                creator={selectedItem.creator}
                year={selectedItem.year}
                category={selectedItem.category}
                tags={selectedItem.itemTags.map((it) => it.tag.name)}
              />
              <form className="space-y-3" onSubmit={submitExisting}>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={existingForm.watch("shapedMe")}
                    onCheckedChange={(checked) => existingForm.setValue("shapedMe", checked)}
                  />
                  <Label>Shaped me</Label>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Rating</Label>
                    <Input
                      type="number"
                      min={1}
                      max={5}
                      value={existingForm.watch("rating") ?? ""}
                      onChange={(e) =>
                        existingForm.setValue("rating", e.target.value ? Number(e.target.value) : null)
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Privacy</Label>
                    <Select
                      value={existingForm.watch("intimacy")}
                      onChange={(e) => existingForm.setValue("intimacy", e.target.value as Intimacy)}
                    >
                      <option value={Intimacy.PUBLIC}>Public</option>
                      <option value={Intimacy.PRIVATE}>Private</option>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Why this mattered</Label>
                  <Textarea rows={2} value={existingForm.watch("context") || ""} onChange={(e) => existingForm.setValue("context", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Tags (comma separated)</Label>
                  <Input value={existingForm.watch("tagNames") || ""} onChange={(e) => existingForm.setValue("tagNames", e.target.value)} />
                </div>
                <Button type="submit" disabled={addExisting.isPending}>
                  {addExisting.isPending ? "Saving..." : "Add to my graph"}
                </Button>
              </form>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Create a manual item</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-3" onSubmit={submitManual}>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select
                value={manualForm.watch("category")}
                onChange={(e) => manualForm.setValue("category", e.target.value as Category)}
              >
                {CATEGORY_VALUES.map((category) => (
                  <option key={category} value={category}>
                    {CATEGORY_LABELS[category]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label>Title</Label>
                <Input value={manualForm.watch("title")} onChange={(e) => manualForm.setValue("title", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Creator</Label>
                <Input value={manualForm.watch("creator") || ""} onChange={(e) => manualForm.setValue("creator", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Year</Label>
                <Input
                  type="number"
                  value={manualForm.watch("year") ?? ""}
                  onChange={(e) => manualForm.setValue("year", e.target.value ? Number(e.target.value) : undefined)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Global tags (item-level)</Label>
              <Input value={manualForm.watch("itemTags") || ""} onChange={(e) => manualForm.setValue("itemTags", e.target.value)} placeholder="shoegaze, slow cinema" />
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={manualForm.watch("shapedMe")} onCheckedChange={(v) => manualForm.setValue("shapedMe", v)} />
              <Label>Shaped me</Label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Rating</Label>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={manualForm.watch("rating") ?? ""}
                  onChange={(e) => manualForm.setValue("rating", e.target.value ? Number(e.target.value) : null)}
                />
              </div>
              <div className="space-y-2">
                <Label>Privacy</Label>
                <Select value={manualForm.watch("intimacy")} onChange={(e) => manualForm.setValue("intimacy", e.target.value as Intimacy)}>
                  <option value={Intimacy.PUBLIC}>Public</option>
                  <option value={Intimacy.PRIVATE}>Private</option>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Context</Label>
              <Textarea rows={2} value={manualForm.watch("context") || ""} onChange={(e) => manualForm.setValue("context", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Personal tags</Label>
              <Input value={manualForm.watch("userTags") || ""} onChange={(e) => manualForm.setValue("userTags", e.target.value)} placeholder="winter, road trip" />
            </div>
            <Button type="submit" disabled={createManual.isPending || addExisting.isPending}>
              {createManual.isPending || addExisting.isPending ? "Saving..." : "Create and add"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {message ? <p className="lg:col-span-2 text-sm text-primary">{message}</p> : null}
    </div>
  );
}
