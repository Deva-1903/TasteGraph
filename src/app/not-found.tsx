import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-4xl flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-5xl">Not found</h1>
      <p className="text-muted-foreground">This page doesn’t exist or isn’t publicly available.</p>
      <div className="flex gap-2">
        <Button asChild>
          <Link href="/">Go home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/explore">Explore</Link>
        </Button>
      </div>
    </div>
  );
}
