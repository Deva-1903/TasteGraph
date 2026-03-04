import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { computeFingerprintAndSimilarityForUser } from "@/lib/services/matching";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";

export const fingerprintRouter = createTRPCRouter({
  computeForUser: protectedProcedure
    .input(
      z
        .object({
          userId: z.string().uuid().optional()
        })
        .optional()
    )
    .mutation(async ({ ctx, input }) => {
      const targetUserId = input?.userId ?? ctx.session.user.id;
      const self = targetUserId === ctx.session.user.id;
      const isDevOrAdmin = process.env.NODE_ENV !== "production" || ctx.session.user.username === "admin";

      if (!self && !isDevOrAdmin) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Not allowed." });
      }

      return computeFingerprintAndSimilarityForUser(ctx.prisma, targetUserId);
    })
});
