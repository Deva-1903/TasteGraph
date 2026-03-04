import { Category } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import {
  computeFingerprintsAndSimilarityForAll,
  computeFingerprintAndSimilarityForUser
} from "@/lib/services/matching";
import { createTRPCRouter, adminProcedure, protectedProcedure, publicProcedure } from "@/server/api/trpc";

const categoryEnum = z.nativeEnum(Category);

function orderedPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export const similarityRouter = createTRPCRouter({
  computeAll: adminProcedure.mutation(async ({ ctx }) => {
    return computeFingerprintsAndSimilarityForAll(ctx.prisma);
  }),

  getForPair: publicProcedure
    .input(
      z.object({
        usernameA: z.string().min(1),
        usernameB: z.string().min(1)
      })
    )
    .query(async ({ ctx, input }) => {
      const [userA, userB] = await Promise.all([
        ctx.prisma.user.findUnique({
          where: { username: input.usernameA.toLowerCase() },
          select: { id: true, username: true, displayName: true, fingerprint: true }
        }),
        ctx.prisma.user.findUnique({
          where: { username: input.usernameB.toLowerCase() },
          select: { id: true, username: true, displayName: true, fingerprint: true }
        })
      ]);

      if (!userA || !userB) {
        return null;
      }

      const [userAId, userBId] = orderedPair(userA.id, userB.id);

      let similarity = await ctx.prisma.similarityCache.findUnique({
        where: {
          userAId_userBId: { userAId, userBId }
        }
      });

      if (!similarity) {
        await computeFingerprintAndSimilarityForUser(ctx.prisma, userA.id);
        similarity = await ctx.prisma.similarityCache.findUnique({
          where: {
            userAId_userBId: { userAId, userBId }
          }
        });
      }

      return {
        users: [userA, userB],
        similarity
      };
    }),

  getTopMatchesForUser: publicProcedure
    .input(
      z.object({
        username: z.string().min(1).optional(),
        categoryFocus: categoryEnum.optional(),
        rareOverlapOnly: z.boolean().default(false),
        limit: z.number().min(1).max(50).default(20)
      })
    )
    .query(async ({ ctx, input }) => {
      const username = input.username?.toLowerCase() ?? ctx.session?.user.username;

      if (!username) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Username required." });
      }

      const user = await ctx.prisma.user.findUnique({
        where: { username },
        select: { id: true }
      });

      if (!user) {
        return [];
      }

      const rows = await ctx.prisma.similarityCache.findMany({
        where: {
          OR: [{ userAId: user.id }, { userBId: user.id }]
        },
        orderBy: {
          scoreOverall: "desc"
        },
        take: input.limit * 3
      });

      const otherIds = rows.map((row) => (row.userAId === user.id ? row.userBId : row.userAId));
      const others = await ctx.prisma.user.findMany({
        where: { id: { in: otherIds } },
        select: { id: true, username: true, displayName: true, bio: true, image: true }
      });
      const otherMap = new Map(others.map((other) => [other.id, other]));

      let mapped = rows.map((row) => {
        const otherId = row.userAId === user.id ? row.userBId : row.userAId;
        const other = otherMap.get(otherId);
        const scoreByCategory = row.scoreByCategory as Record<Category, number>;
        const overlapsTop = row.overlapsTop as {
          sharedItemsTop: Array<{ weight: number; title: string }>;
          sharedTagsTop: Array<{ weight: number; tag: string }>;
        };

        return {
          other,
          scoreOverall: row.scoreOverall,
          scoreByCategory,
          overlapsTop,
          computedAt: row.computedAt,
          categoryScore: input.categoryFocus ? scoreByCategory[input.categoryFocus] ?? 0 : row.scoreOverall
        };
      });

      mapped = mapped.filter((entry) => Boolean(entry.other));

      if (input.rareOverlapOnly) {
        mapped = mapped.filter((entry) => (entry.overlapsTop.sharedItemsTop?.[0]?.weight ?? 0) > 0.9);
      }

      mapped.sort((a, b) => b.categoryScore - a.categoryScore || b.scoreOverall - a.scoreOverall);

      return mapped.slice(0, input.limit);
    }),

  getForCurrentUser: protectedProcedure.query(async ({ ctx }) => {
    return ctx.prisma.similarityCache.findMany({
      where: {
        OR: [{ userAId: ctx.session.user.id }, { userBId: ctx.session.user.id }]
      },
      orderBy: { scoreOverall: "desc" },
      take: 30
    });
  })
});
