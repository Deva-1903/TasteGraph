import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function TagChip({ tag, weight, className }: { tag: string; weight?: number; className?: string }) {
  return (
    <Badge variant="outline" className={cn("border-border/70 bg-background/70 text-xs", className)}>
      #{tag}
      {typeof weight === "number" ? ` · ${weight.toFixed(2)}` : ""}
    </Badge>
  );
}
