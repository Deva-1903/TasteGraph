"use client";

import { CATEGORY_VALUES } from "@/lib/constants";

type MiniNode = {
  id: string;
  category: (typeof CATEGORY_VALUES)[number];
  title: string;
};

export function MiniConstellation({ items }: { items: MiniNode[] }) {
  const grouped = CATEGORY_VALUES.map((category, row) => ({
    category,
    row,
    items: items.filter((item) => item.category === category).slice(0, 8)
  }));

  return (
    <div className="relative h-[250px] overflow-hidden rounded-xl border border-border/70 bg-white/70 p-4">
      <svg viewBox="0 0 800 250" className="h-full w-full">
        {grouped.map((group) => (
          <g key={group.category}>
            <text x={20} y={30 + group.row * 38} fill="#334155" fontSize={12}>
              {group.category}
            </text>
            {group.items.map((item, index) => {
              const x = 140 + index * 72;
              const y = 24 + group.row * 38 + (index % 2 ? 8 : 0);
              return (
                <g key={item.id}>
                  <circle cx={x} cy={y} r={6} fill={group.row % 2 ? "#f19142" : "#3a68bf"} />
                  {index > 0 ? <line x1={x - 72} y1={y} x2={x} y2={y} stroke="#cbd5e1" strokeWidth={1} /> : null}
                </g>
              );
            })}
          </g>
        ))}
      </svg>
    </div>
  );
}
