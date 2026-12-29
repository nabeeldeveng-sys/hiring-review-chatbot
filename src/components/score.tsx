import type { ScoreCard } from "@/lib/scoring/types";

const PARTS = [
  { name: "Invoicing", max: 65, color: "bg-invoicing", points: (s: ScoreCard) => s.materialsInvoicing.points },
  { name: "AR follow-through", max: 10, color: "bg-ar", points: (s: ScoreCard) => s.arFollowThrough.points },
  { name: "Payroll", max: 25, color: "bg-payroll", points: (s: ScoreCard) => s.payroll.points },
];

/** Points earned for each scored requirement, against its maximum. */
export function ScoreParts({ score }: { score: ScoreCard }) {
  return (
    <dl className="space-y-3">
      {PARTS.map((p) => (
        <div key={p.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <dt className="text-muted">{p.name}</dt>
            <dd className="font-medium tabular-nums">{p.points(score).toFixed(2)} <span className="font-normal text-muted">of {p.max}</span></dd>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div className={`h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none ${p.color}`} style={{ width: `${(p.points(score) / p.max) * 100}%` }} />
          </div>
        </div>
      ))}
    </dl>
  );
}
