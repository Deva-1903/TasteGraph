import { TRPCError } from "@trpc/server";
import { hash } from "bcryptjs";
import { z } from "zod";

import { createTRPCRouter, publicProcedure } from "@/server/api/trpc";

const signUpInput = z.object({
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/, "Use letters, numbers, and underscore only."),
  displayName: z.string().min(2).max(60),
  email: z.string().email().optional().or(z.literal("")),
  password: z.string().min(8).max(100),
  bio: z.string().max(280).optional(),
  featuredCategories: z.array(z.enum(["FILM", "BOOK", "MUSIC", "FOOD", "PLACE", "IDEA"]))
    .min(1)
    .max(3)
});

export const authRouter = createTRPCRouter({
  signUp: publicProcedure.input(signUpInput).mutation(async ({ ctx, input }) => {
    const username = input.username.toLowerCase();
    const email = input.email?.trim() || null;

    const existing = await ctx.prisma.user.findFirst({
      where: {
        OR: email ? [{ username }, { email }] : [{ username }]
      },
      select: { id: true, username: true, email: true }
    });

    if (existing) {
      throw new TRPCError({ code: "CONFLICT", message: "Username or email already taken." });
    }

    const passwordHash = await hash(input.password, 10);

    const user = await ctx.prisma.user.create({
      data: {
        username,
        displayName: input.displayName,
        email,
        passwordHash,
        bio: input.bio,
        featuredCategories: input.featuredCategories
      },
      select: {
        id: true,
        username: true
      }
    });

    return user;
  })
});
