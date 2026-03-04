import { z } from "zod";

import { createTRPCRouter, protectedProcedure, publicProcedure } from "@/server/api/trpc";

export const userRouter = createTRPCRouter({
  searchPeople: publicProcedure
    .input(
      z.object({
        query: z.string().min(1).max(80),
        limit: z.number().min(1).max(30).default(15)
      })
    )
    .query(async ({ ctx, input }) => {
      const query = input.query.trim();
      return ctx.prisma.user.findMany({
        where: {
          OR: [
            { username: { contains: query, mode: "insensitive" } },
            { displayName: { contains: query, mode: "insensitive" } }
          ]
        },
        select: {
          id: true,
          username: true,
          displayName: true,
          bio: true,
          image: true
        },
        take: input.limit,
        orderBy: [{ username: "asc" }]
      });
    }),

  getByUsername: publicProcedure
    .input(
      z.object({
        username: z.string().min(1)
      })
    )
    .query(async ({ ctx, input }) => {
      const requestedUsername = input.username.toLowerCase();

      const user = await ctx.prisma.user.findUnique({
        where: { username: requestedUsername },
        select: {
          id: true,
          username: true,
          displayName: true,
          bio: true,
          image: true,
          featuredCategories: true,
          createdAt: true,
          fingerprint: true
        }
      });

      if (!user) {
        return null;
      }

      const viewerId = ctx.session?.user?.id;
      const isOwner = viewerId === user.id;

      const [userItems, worlds] = await Promise.all([
        ctx.prisma.userItem.findMany({
          where: {
            userId: user.id,
            ...(isOwner ? {} : { intimacy: "PUBLIC" })
          },
          include: {
            item: {
              include: {
                itemTags: {
                  include: {
                    tag: true
                  }
                }
              }
            },
            userItemTags: {
              include: {
                tag: true
              }
            }
          },
          orderBy: { addedAt: "desc" }
        }),
        ctx.prisma.world.findMany({
          where: {
            userId: user.id,
            ...(isOwner ? {} : { visibility: "PUBLIC" })
          },
          include: {
            entries: {
              include: {
                userItem: {
                  include: {
                    item: true
                  }
                }
              },
              orderBy: { sortOrder: "asc" }
            }
          },
          orderBy: { createdAt: "desc" }
        })
      ]);

      return {
        ...user,
        isOwner,
        userItems,
        worlds
      };
    }),

  updateProfile: protectedProcedure
    .input(
      z.object({
        displayName: z.string().min(2).max(60),
        bio: z.string().max(280).optional(),
        featuredCategories: z
          .array(z.enum(["FILM", "BOOK", "MUSIC", "FOOD", "PLACE", "IDEA"]))
          .min(1)
          .max(3)
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.user.update({
        where: { id: ctx.session.user.id },
        data: {
          displayName: input.displayName,
          bio: input.bio,
          featuredCategories: input.featuredCategories
        },
        select: {
          id: true,
          username: true,
          displayName: true,
          bio: true,
          featuredCategories: true
        }
      });
    })
});
