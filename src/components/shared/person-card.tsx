import Link from "next/link";

import { Card, CardContent } from "@/components/ui/card";

type PersonCardProps = {
  username: string;
  displayName: string;
  bio?: string | null;
  score?: number;
  href?: string;
};

export function PersonCard({ username, displayName, bio, score, href }: PersonCardProps) {
  const content = (
    <Card className="transition hover:border-primary/40 hover:shadow-md">
      <CardContent className="space-y-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-serif text-lg">{displayName}</h3>
          {typeof score === "number" ? (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold">
              {(score * 100).toFixed(0)}%
            </span>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">@{username}</p>
        <p className="line-clamp-2 text-sm text-muted-foreground">{bio || "No bio yet."}</p>
      </CardContent>
    </Card>
  );

  return href ? <Link href={href}>{content}</Link> : content;
}
