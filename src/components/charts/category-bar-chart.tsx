"use client";

import { select, scaleBand, scaleLinear, axisBottom, axisLeft, max } from "d3";
import { useEffect, useRef } from "react";

import { CATEGORY_LABELS, CATEGORY_VALUES } from "@/lib/constants";

type Props = {
  values: Record<string, number>;
};

export function CategoryBarChart({ values }: Props) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!ref.current) return;

    const width = 380;
    const height = 220;
    const margin = { top: 16, right: 16, bottom: 40, left: 42 };
    const data = CATEGORY_VALUES.map((category) => ({
      category,
      label: CATEGORY_LABELS[category],
      value: values[category] ?? 0
    }));

    const x = scaleBand<string>()
      .domain(data.map((d) => d.label))
      .range([margin.left, width - margin.right])
      .padding(0.22);

    const y = scaleLinear()
      .domain([0, max(data, (d) => d.value) || 1])
      .nice()
      .range([height - margin.bottom, margin.top]);

    const svg = select(ref.current);
    svg.selectAll("*").remove();

    svg
      .append("g")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(axisBottom(x))
      .attr("font-size", 11);

    svg
      .append("g")
      .attr("transform", `translate(${margin.left},0)`)
      .call(axisLeft(y).ticks(4))
      .attr("font-size", 11);

    svg
      .append("g")
      .selectAll("rect")
      .data(data)
      .enter()
      .append("rect")
      .attr("x", (d) => x(d.label) ?? 0)
      .attr("y", (d) => y(d.value))
      .attr("height", (d) => height - margin.bottom - y(d.value))
      .attr("width", x.bandwidth())
      .attr("rx", 6)
      .attr("fill", "#315fba");
  }, [values]);

  return <svg ref={ref} viewBox="0 0 380 220" className="h-auto w-full" />;
}
