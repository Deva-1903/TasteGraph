import { Intimacy, type PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { computeFingerprintAndSimilarityForUser } from "@/lib/services/matching";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";

const updateFields = {
  rating: z.number().int().min(1).max(5).nullable().optional(),
  shapedMe: z.boolean().optional(),
  note: z.string().max(2000).nullable().optional(),
  context: z.string().max(2000).nullable().optional(),
  intimacy: z.nativeEnum(Intimacy).optional(),
  tagNames: z.array(z.string().min(1).max(40)).max(12).optional()
};

async function replaceUserItemTags(
  prisma: PrismaClient,
  userItemId: string,
  tagNames: string[]
) {
  const cleanTags = [...new Set(tagNames.map((tag) => tag.trim().toLowerCase()).filter(Boolean))];

  await prisma.userItemTag.deleteMany({ where: { userItemId } });

  if (!cleanTags.length) {
    return;
  }

  const tags = await Promise.all(
    cleanTags.map((name) =>
      prisma.tag.upsert({
        where: { name },
        update: {},
        create: { name }
      })
    )
  );

  await prisma.userItemTag.createMany({
    data: tags.map((tag) => ({
      userItemId,
      tagId: tag.id
    }))
  });
}

export const userItemRouter = createTRPCRouter({
  addExisting: protectedProcedure
    .input(
      z.object({
        itemId: z.string().uuid(),
        rating: z.number().int().min(1).max(5).nullable().optional(),
        shapedMe: z.boolean().default(false),
        intimacy: z.nativeEnum(Intimacy).default(Intimacy.PUBLIC),
        note: z.string().max(2000).optional(),
        context: z.string().max(2000).optional(),
        tagNames: z.array(z.string().min(1).max(40)).max(12).optional()
      })
    )
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.prisma.item.findUnique({
        where: { id: input.itemId },
        select: { id: true }
      });

      if (!item) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Item not found." });
      }

      const userItem = await ctx.prisma.userItem.upsert({
        where: {
          userId_itemId: {
            userId: ctx.session.user.id,
            itemId: input.itemId
          }
        },
        create: {
          userId: ctx.session.user.id,
          itemId: input.itemId,
          rating: input.rating,
          shapedMe: input.shapedMe,
          intimacy: input.intimacy,
          note: input.note,
          context: input.context
        },
        update: {
          rating: input.rating,
          shapedMe: input.shapedMe,
          intimacy: input.intimacy,
          note: input.note,
          context: input.context
        }
      });

      if (input.tagNames) {
        await replaceUserItemTags(ctx.prisma, userItem.id, input.tagNames);
      }

      await computeFingerprintAndSimilarityForUser(ctx.prisma, ctx.session.user.id);

      return ctx.prisma.userItem.findUnique({
        where: { id: userItem.id },
        include: {
          item: true,
          userItemTags: {
            include: { tag: true }
          }
        }
      });
    }),

  update: protectedProcedure
    .input(
      z.object({
        userItemId: z.string().uuid(),
        ...updateFields
      })
    )
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.userItem.findUnique({ where: { id: input.userItemId } });

      if (!existing || existing.userId !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Cannot update this item." });
      }

      const { userItemId, tagNames, ...payload } = input;

      const updated = await ctx.prisma.userItem.update({
        where: { id: userItemId },
        data: payload,
        include: {
          item: true,
          userItemTags: {
            include: { tag: true }
          }
        }
      });

      if (tagNames) {
        await replaceUserItemTags(ctx.prisma, userItemId, tagNames);
      }

      await computeFingerprintAndSimilarityForUser(ctx.prisma, ctx.session.user.id);

      return updated;
    })
});
