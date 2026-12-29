import { memo } from "react";
import type { BatchSummary } from "./api";

export const Overview = memo(function Overview({ batch }: { batch: BatchSummary }) {
  const stats: [string, number][] = [
    ["Resumes scored", batch.candidates.length],
    ["Both requirements met", batch.candidates.filter((c) => c.score.bothGatesMet).length],
    ["Needs checking", batch.candidates.filter((c) => c.notes.length).length],
    ["Could not be assessed", batch.unassessed.length],
  ];
  return (
    <section className="card overflow-hidden">
      <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
        {stats.map(([name, value]) => (
          <div key={name} className="bg-white px-5 py-4 sm:px-6">
            <dt className="text-[13px] text-muted">{name}</dt>
            <dd className="mt-1 text-[28px] font-semibold leading-none tracking-tight">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
});
