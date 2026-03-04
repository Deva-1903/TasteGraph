import { Category, ItemSource, type PrismaClient } from "@prisma/client";
import { z } from "zod";

import { slugify } from "@/lib/utils";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "@/server/api/trpc";

async function ensureUniqueSlug(prisma: PrismaClient, base: string) {
  let slug = base;
  let i = 2;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const exists = await prisma.item.findUnique({ where: { canonicalSlug: slug }, select: { id: true } });
    if (!exists) return slug;
    slug = `${base}-${i}`;
    i += 1;
  }
}

const categoryEnum = z.nativeEnum(Category);

export const itemRouter = createTRPCRouter({
  search: publicProcedure
    .input(
      z.object({
        query: z.string().min(1).max(120),
        category: categoryEnum.optional(),
        limit: z.number().min(1).max(50).default(20)
      })
    )
    .query(async ({ ctx, input }) => {
      const query = input.query.trim();

      return ctx.prisma.item.findMany({
        where: {
          ...(input.category ? { category: input.category } : {}),
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { creator: { contains: query, mode: "insensitive" } },
            {
              itemTags: {
                some: {
                  tag: {
                    name: { contains: query, mode: "insensitive" }
                  }
                }
              }
            }
          ]
        },
        include: {
          itemTags: {
            include: { tag: true }
          }
        },
        take: input.limit,
        orderBy: [{ title: "asc" }]
      });
    }),

  createManual: protectedProcedure
    .input(
      z.object({
        category: categoryEnum,
        title: z.string().min(1).max(200),
        creator: z.string().max(160).optional(),
        year: z.number().int().min(1000).max(2100).optional(),
        coverImageUrl: z.string().url().optional(),
        tagNames: z.array(z.string().min(1).max(40)).max(12).optional()
      })
    )
    .mutation(async ({ ctx, input }) => {
      const baseSlug = slugify(`${input.category.toLowerCase()}-${input.title}`);
      const canonicalSlug = await ensureUniqueSlug(ctx.prisma, baseSlug);

      const cleanTags = (input.tagNames ?? []).map((tag) => tag.trim().toLowerCase()).filter(Boolean);

      const item = await ctx.prisma.item.create({
        data: {
          category: input.category,
          title: input.title,
          creator: input.creator,
          year: input.year,
          coverImageUrl: input.coverImageUrl,
          source: ItemSource.MANUAL,
          canonicalSlug,
          itemTags: cleanTags.length
            ? {
                create: await Promise.all(
                  cleanTags.map(async (name) => {
                    const tag = await ctx.prisma.tag.upsert({
                      where: { name },
                      update: {},
                      create: { name, categoryScope: input.category }
                    });
                    return { tagId: tag.id };
                  })
                )
              }
            : undefined
        },
        include: {
          itemTags: {
            include: {
              tag: true
            }
          }
        }
      });

      return item;
    })
});
