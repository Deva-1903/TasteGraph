import type { Category } from "@prisma/client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CATEGORY_LABELS } from "@/lib/constants";

type ItemCardProps = {
  title: string;
  creator?: string | null;
  year?: number | null;
  category: Category;
  shapedMe?: boolean;
  rating?: number | null;
  note?: string | null;
  tags?: string[];
};

export function ItemCard({ title, creator, year, category, shapedMe, rating, note, tags }: ItemCardProps) {
  const displayTags = [...new Set((tags ?? []).map((tag) => tag.trim()).filter(Boolean))].slice(0, 4);

  return (
    <Card className="h-full">
      <CardContent className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="line-clamp-2 font-serif text-lg leading-tight">{title}</h3>
            <p className="text-sm text-muted-foreground">
              {[creator, year].filter(Boolean).join(" · ") || "No creator/year yet"}
            </p>
          </div>
          <Badge>{CATEGORY_LABELS[category]}</Badge>
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          {typeof rating === "number" ? <span>Rating: {rating}/5</span> : <span>Unrated</span>}
          {shapedMe ? <span>Shaped me</span> : null}
        </div>
        {note ? <p className="line-clamp-3 text-sm text-muted-foreground">{note}</p> : null}
        {displayTags.length ? (
          <div className="flex flex-wrap gap-1">
            {displayTags.map((tag, index) => (
              <Badge key={`${tag}-${index}`} variant="outline" className="text-[11px]">
                {tag}
              </Badge>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
