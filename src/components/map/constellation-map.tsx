"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";

import { MAX_VISIBLE_CONSTELLATION_NODES } from "@/lib/constants";

const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), { ssr: false });

type NodeObject = {
  x?: number;
  y?: number;
};

export type GraphNode = NodeObject & {
  id: string;
  label: string;
  group: number;
  score?: number;
  href?: string;
};

export type GraphLink = {
  source: string;
  target: string;
  weight?: number;
};

export function ConstellationMap({
  nodes,
  links,
  onNodeClick,
  height = 460
}: {
  nodes: GraphNode[];
  links: GraphLink[];
  onNodeClick?: (node: GraphNode) => void;
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<any>(null);
  const [width, setWidth] = useState(0);

  const graphData = useMemo(() => {
    const safeNodes = nodes.slice(0, MAX_VISIBLE_CONSTELLATION_NODES);
    const nodeSet = new Set(safeNodes.map((node) => node.id));
    const safeLinks = links.filter((link) => nodeSet.has(String(link.source)) && nodeSet.has(String(link.target)));
    return { nodes: safeNodes, links: safeLinks };
  }, [nodes, links]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setWidth(Math.max(280, Math.floor(entry.contentRect.width)));
    });

    observer.observe(element);
    setWidth(Math.max(280, Math.floor(element.getBoundingClientRect().width)));

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!graphRef.current || !graphData.nodes.length) return;
    const timer = setTimeout(() => {
      graphRef.current.zoomToFit(350, 42);
    }, 450);
    return () => clearTimeout(timer);
  }, [graphData]);

  const palette = ["#315fba", "#f19142", "#2f9d71", "#9a5ecb", "#d9485f", "#1f7f88"];

  return (
    <div
      ref={containerRef}
      className="relative h-full min-h-[420px] w-full overflow-hidden rounded-xl border border-border/70 bg-gradient-to-br from-slate-50 via-white to-sky-50"
    >
      {width > 0 ? (
        <ForceGraph2D
          ref={graphRef}
          graphData={graphData}
          width={width}
          height={height}
          backgroundColor="rgba(0,0,0,0)"
          cooldownTicks={120}
          nodeLabel={(node) => (node as GraphNode).label}
          linkColor={(link) => {
            const weight = Number((link as GraphLink).weight ?? 0.35);
            const alpha = Math.max(0.16, Math.min(0.58, weight));
            return `rgba(58, 104, 191, ${alpha.toFixed(2)})`;
          }}
          linkWidth={(link) => Math.max(0.7, Number((link as GraphLink).weight ?? 0.4) * 2)}
          nodeCanvasObject={(node, ctx, scale) => {
            const graphNode = node as GraphNode;
            const x = node.x ?? 0;
            const y = node.y ?? 0;
            const center = graphNode.id.startsWith("center-");
            const radius = center ? 9.5 : Math.max(4, (graphNode.score ?? 0.35) * 8);
            const color = center ? "#0f4da8" : palette[graphNode.group % palette.length];

            ctx.beginPath();
            ctx.arc(x, y, radius + 3, 0, 2 * Math.PI, false);
            ctx.fillStyle = center ? "rgba(15,77,168,0.16)" : "rgba(15,23,42,0.08)";
            ctx.fill();

            ctx.beginPath();
            ctx.arc(x, y, radius, 0, 2 * Math.PI, false);
            ctx.fillStyle = color;
            ctx.fill();
            ctx.lineWidth = center ? 2 : 1;
            ctx.strokeStyle = "rgba(255,255,255,0.9)";
            ctx.stroke();

            const showLabel = center || (graphNode.score ?? 0) > 0.72 || scale < 1.25;
            if (!showLabel) return;

            const fontSize = Math.max(9, 11 / scale);
            ctx.font = `${fontSize}px "Avenir Next", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "top";

            const textWidth = ctx.measureText(graphNode.label).width;
            const labelHeight = fontSize + 4;
            const labelY = y + radius + 5;
            ctx.fillStyle = "rgba(255,255,255,0.86)";
            ctx.fillRect(x - textWidth / 2 - 5, labelY - 1, textWidth + 10, labelHeight);
            ctx.fillStyle = "rgba(15,23,42,0.9)";
            ctx.fillText(graphNode.label, x, labelY + 1);
          }}
          onNodeClick={(node) => onNodeClick?.(node as GraphNode)}
        />
      ) : null}

      <div className="pointer-events-none absolute left-3 top-3 rounded-md border border-border/70 bg-background/85 px-2 py-1 text-[11px] text-muted-foreground">
        Drag to explore · Scroll to zoom · Click a node for preview
      </div>
    </div>
  );
}
