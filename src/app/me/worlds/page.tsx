import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";

import { WorldsManager } from "@/components/forms/worlds-manager";
import { authOptions } from "@/server/auth/config";

export default async function WorldsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-6 py-10">
      <div className="space-y-2">
        <h1 className="text-4xl">Worlds</h1>
        <p className="text-muted-foreground">Curate named constellations of your taste identity.</p>
      </div>
      <WorldsManager />
    </div>
  );
}
