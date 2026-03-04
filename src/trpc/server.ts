import "server-only";

import { cache } from "react";

import { appRouter } from "@/server/api/root";
import { createTRPCContext } from "@/server/api/trpc";

export const createCaller = cache(async () => appRouter.createCaller(await createTRPCContext()));
