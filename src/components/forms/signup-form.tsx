"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type Category } from "@prisma/client";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORY_LABELS, CATEGORY_VALUES } from "@/lib/constants";
import { trpc } from "@/trpc/client";

const categoryEnum = z.enum(["FILM", "BOOK", "MUSIC", "FOOD", "PLACE", "IDEA"]);

const schema = z.object({
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/),
  displayName: z.string().min(2).max(60),
  email: z.string().email().optional().or(z.literal("")),
  password: z.string().min(8),
  bio: z.string().max(280).optional(),
  featuredCategories: z.array(categoryEnum).min(1).max(3)
});

type FormValues = z.infer<typeof schema>;

export function SignupForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const signUp = trpc.auth.signUp.useMutation();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      username: "",
      displayName: "",
      email: "",
      password: "",
      bio: "",
      featuredCategories: ["FILM"]
    }
  });

  const selectedCategories = form.watch("featuredCategories");

  const toggleCategory = (category: Category) => {
    const next = new Set(selectedCategories);
    if (next.has(category)) {
      next.delete(category);
    } else if (next.size < 3) {
      next.add(category);
    }

    if (next.size === 0) {
      next.add("FILM");
    }

    form.setValue("featuredCategories", [...next] as Category[]);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await signUp.mutateAsync(values);
      const login = await signIn("credentials", {
        username: values.username,
        password: values.password,
        redirect: false
      });

      if (login?.error) {
        setError("Account created, but auto-login failed. Please log in manually.");
        router.push("/login");
        return;
      }

      router.push("/me");
      router.refresh();
    } catch (mutationError) {
      setError((mutationError as Error).message || "Failed to create account.");
    }
  });

  return (
    <Card className="mx-auto w-full max-w-lg">
      <CardHeader>
        <CardTitle>Create your taste identity</CardTitle>
        <CardDescription>Pick 1-3 categories to seed your fingerprint.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input id="username" {...form.register("username")} placeholder="ada" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="displayName">Display name</Label>
              <Input id="displayName" {...form.register("displayName")} placeholder="Ada Lovelace" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="email">Email (optional)</Label>
              <Input id="email" type="email" {...form.register("email")} placeholder="ada@example.com" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" {...form.register("password")} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bio">Short bio</Label>
            <Textarea id="bio" rows={3} {...form.register("bio")} placeholder="What shaped your taste?" />
          </div>

          <div className="space-y-2">
            <Label>Featured categories</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CATEGORY_VALUES.map((category) => {
                const active = selectedCategories.includes(category);
                return (
                  <Button
                    type="button"
                    key={category}
                    variant={active ? "default" : "outline"}
                    onClick={() => toggleCategory(category)}
                  >
                    {CATEGORY_LABELS[category]}
                  </Button>
                );
              })}
            </div>
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting || signUp.isPending}>
            {form.formState.isSubmitting || signUp.isPending ? "Creating account..." : "Create account"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
