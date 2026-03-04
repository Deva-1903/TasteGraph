import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";

import { SettingsForm } from "@/components/forms/settings-form";
import { authOptions } from "@/server/auth/config";

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-6 py-10">
      <div className="space-y-2">
        <h1 className="text-4xl">Settings</h1>
        <p className="text-muted-foreground">Adjust your public identity and featured categories.</p>
      </div>
      <SettingsForm />
    </div>
  );
}
