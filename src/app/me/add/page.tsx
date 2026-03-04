import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";

import { AddItemForm } from "@/components/forms/add-item-form";
import { authOptions } from "@/server/auth/config";

export default async function AddPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-6 py-10">
      <div className="space-y-2">
        <h1 className="text-4xl">Add Taste Items</h1>
        <p className="text-muted-foreground">
          Add from the canonical graph or create manually, then explain why it mattered.
        </p>
      </div>
      <AddItemForm />
    </div>
  );
}
