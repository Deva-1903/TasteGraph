import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";

import { LoginForm } from "@/components/forms/login-form";
import { authOptions } from "@/server/auth/config";

export default async function LoginPage() {
  const session = await getServerSession(authOptions);
  if (session?.user) {
    redirect("/me");
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 py-14">
      <LoginForm />
      <p className="text-center text-sm text-muted-foreground">
        No account yet? <Link href="/signup" className="text-primary underline">Create one</Link>
      </p>
    </div>
  );
}
