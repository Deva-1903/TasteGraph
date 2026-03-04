import { initTRPC, TRPCError } from "@trpc/server";
import { getServerSession } from "next-auth";
import superjson from "superjson";
import { ZodError } from "zod";

import { prisma } from "@/lib/prisma";
import { authOptions } from "@/server/auth/config";

export async function createTRPCContext() {
  const session = await getServerSession(authOptions);

  return {
    prisma,
    session
  };
}

const t = initTRPC.context<Awaited<ReturnType<typeof createTRPCContext>>>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError: error.cause instanceof ZodError ? error.cause.flatten() : null
      }
    };
  }
});

export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Please sign in." });
  }

  return next({
    ctx: {
      ...ctx,
      session: ctx.session
    }
  });
});

export const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  const allowed = process.env.NODE_ENV !== "production" || ctx.session.user.username === "admin";

  if (!allowed) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin/dev only." });
  }

  return next();
});
