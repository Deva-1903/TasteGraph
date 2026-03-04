import { authRouter } from "@/server/api/routers/auth";
import { fingerprintRouter } from "@/server/api/routers/fingerprint";
import { itemRouter } from "@/server/api/routers/item";
import { similarityRouter } from "@/server/api/routers/similarity";
import { userItemRouter } from "@/server/api/routers/user-item";
import { userRouter } from "@/server/api/routers/user";
import { worldRouter } from "@/server/api/routers/world";
import { createTRPCRouter } from "@/server/api/trpc";

export const appRouter = createTRPCRouter({
  auth: authRouter,
  user: userRouter,
  item: itemRouter,
  userItem: userItemRouter,
  fingerprint: fingerprintRouter,
  similarity: similarityRouter,
  world: worldRouter
});

export type AppRouter = typeof appRouter;
