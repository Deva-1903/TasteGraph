import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";

import { SignupForm } from "@/components/forms/signup-form";
import { authOptions } from "@/server/auth/config";

export default async function SignupPage() {
  const session = await getServerSession(authOptions);
  if (session?.user) {
    redirect("/me");
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 py-14">
      <SignupForm />
      <p className="text-center text-sm text-muted-foreground">
        Already have an account? <Link href="/login" className="text-primary underline">Log in</Link>
      </p>
    </div>
  );
}
