import { WorldVisibility, type PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { slugify } from "@/lib/utils";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "@/server/api/trpc";

async function ensureWorldSlug(
  prisma: PrismaClient,
  userId: string,
  rawName: string
) {
  const base = slugify(rawName).slice(0, 60) || "world";
  let slug = base;
  let i = 2;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const exists = await prisma.world.findUnique({
      where: { userId_slug: { userId, slug } },
      select: { id: true }
    });
    if (!exists) return slug;
    slug = `${base}-${i}`;
    i += 1;
  }
}

export const worldRouter = createTRPCRouter({
  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(120),
        description: z.string().max(500).optional(),
        visibility: z.nativeEnum(WorldVisibility).default(WorldVisibility.PUBLIC)
      })
    )
    .mutation(async ({ ctx, input }) => {
      const slug = await ensureWorldSlug(ctx.prisma, ctx.session.user.id, input.name);

      return ctx.prisma.world.create({
        data: {
          userId: ctx.session.user.id,
          name: input.name,
          slug,
          description: input.description,
          visibility: input.visibility
        }
      });
    }),

  addItem: protectedProcedure
    .input(
      z.object({
        worldId: z.string().uuid(),
        userItemId: z.string().uuid(),
        note: z.string().max(500).optional(),
        sortOrder: z.number().int().default(0)
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [world, userItem] = await Promise.all([
        ctx.prisma.world.findUnique({ where: { id: input.worldId }, select: { id: true, userId: true } }),
        ctx.prisma.userItem.findUnique({ where: { id: input.userItemId }, select: { id: true, userId: true } })
      ]);

      if (!world || world.userId !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Cannot edit this world." });
      }

      if (!userItem || userItem.userId !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Cannot add someone else's item." });
      }

      return ctx.prisma.worldEntry.upsert({
        where: {
          worldId_userItemId: {
            worldId: input.worldId,
            userItemId: input.userItemId
          }
        },
        update: {
          note: input.note,
          sortOrder: input.sortOrder
        },
        create: {
          worldId: input.worldId,
          userItemId: input.userItemId,
          note: input.note,
          sortOrder: input.sortOrder
        }
      });
    }),

  removeItem: protectedProcedure
    .input(
      z.object({
        worldId: z.string().uuid(),
        userItemId: z.string().uuid()
      })
    )
    .mutation(async ({ ctx, input }) => {
      const world = await ctx.prisma.world.findUnique({ where: { id: input.worldId }, select: { userId: true } });
      if (!world || world.userId !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Cannot edit this world." });
      }

      await ctx.prisma.worldEntry.deleteMany({
        where: {
          worldId: input.worldId,
          userItemId: input.userItemId
        }
      });

      return { success: true };
    }),

  getBySlug: publicProcedure
    .input(
      z.object({
        username: z.string().min(1),
        slug: z.string().min(1)
      })
    )
    .query(async ({ ctx, input }) => {
      const username = input.username.toLowerCase();
      const user = await ctx.prisma.user.findUnique({
        where: { username },
        select: { id: true, username: true, displayName: true }
      });

      if (!user) {
        return null;
      }

      const world = await ctx.prisma.world.findUnique({
        where: {
          userId_slug: {
            userId: user.id,
            slug: input.slug
          }
        },
        include: {
          entries: {
            include: {
              userItem: {
                include: {
                  item: {
                    include: {
                      itemTags: {
                        include: {
                          tag: true
                        }
                      }
                    }
                  }
                }
              }
            },
            orderBy: { sortOrder: "asc" }
          }
        }
      });

      if (!world) {
        return null;
      }

      const isOwner = ctx.session?.user.id === user.id;
      if (world.visibility === "PRIVATE" && !isOwner) {
        throw new TRPCError({ code: "FORBIDDEN", message: "This world is private." });
      }

      return {
        user,
        world,
        isOwner
      };
    })
});
