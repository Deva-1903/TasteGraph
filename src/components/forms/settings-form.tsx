"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { Category } from "@prisma/client";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORY_LABELS, CATEGORY_VALUES } from "@/lib/constants";
import { trpc } from "@/trpc/client";

const schema = z.object({
  displayName: z.string().min(2).max(60),
  bio: z.string().max(280).optional(),
  featuredCategories: z.array(z.enum(["FILM", "BOOK", "MUSIC", "FOOD", "PLACE", "IDEA"]))
    .min(1)
    .max(3)
});

type FormValues = z.infer<typeof schema>;

export function SettingsForm() {
  const { data: session } = useSession();
  const [message, setMessage] = useState<string | null>(null);

  const profile = trpc.user.getByUsername.useQuery(
    { username: session?.user.username ?? "" },
    { enabled: Boolean(session?.user.username) }
  );

  const update = trpc.user.updateProfile.useMutation({
    onSuccess: () => {
      setMessage("Profile updated.");
      profile.refetch();
    }
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      displayName: "",
      bio: "",
      featuredCategories: ["FILM"]
    }
  });

  useEffect(() => {
    if (profile.data) {
      form.reset({
        displayName: profile.data.displayName,
        bio: profile.data.bio ?? "",
        featuredCategories: profile.data.featuredCategories as FormValues["featuredCategories"]
      });
    }
  }, [form, profile.data]);

  const selected = form.watch("featuredCategories");

  const toggleCategory = (category: Category) => {
    const next = new Set(selected);
    if (next.has(category)) {
      next.delete(category);
    } else if (next.size < 3) {
      next.add(category);
    }
    if (next.size === 0) next.add("FILM");
    form.setValue("featuredCategories", [...next] as FormValues["featuredCategories"]);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    await update.mutateAsync(values);
  });

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Profile settings</CardTitle>
      </CardHeader>
      <CardContent>
        {profile.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Display name</Label>
              <Input {...form.register("displayName")} />
            </div>
            <div className="space-y-2">
              <Label>Bio</Label>
              <Textarea rows={3} {...form.register("bio")} />
            </div>
            <div className="space-y-2">
              <Label>Featured categories</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {CATEGORY_VALUES.map((category) => (
                  <Button
                    key={category}
                    type="button"
                    variant={selected.includes(category) ? "default" : "outline"}
                    onClick={() => toggleCategory(category)}
                  >
                    {CATEGORY_LABELS[category]}
                  </Button>
                ))}
              </div>
            </div>

            {message ? <p className="text-sm text-primary">{message}</p> : null}
            <Button type="submit" disabled={update.isPending}>
              {update.isPending ? "Saving..." : "Save settings"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
