import { Icon } from "./icon";

const GOOD = { text: "text-good", box: "bg-good-soft", icon: "check" } as const;
const PARTIAL = { text: "text-warn", box: "bg-warn-soft", icon: "half" } as const;
const NONE = { text: "text-muted", box: "", icon: "none" } as const;
const LOOK: Record<string, typeof GOOD | typeof PARTIAL> = {
  Yes: GOOD, Met: GOOD, Documented: GOOD, Maybe: PARTIAL, Unverified: PARTIAL, Uncertain: PARTIAL,
};

/** Each rating has its own icon and word, so it never depends on colour. Lists use the plain form. */
export function Rating({ value, plain = false }: { value: string; plain?: boolean }) {
  const { text, box, icon } = LOOK[value] ?? NONE;
  const shape = plain ? "-ml-[3px] flex gap-1.5 text-sm leading-5" : `inline-flex gap-1 rounded-md py-0.5 pl-1.5 pr-2 text-[13px] leading-5 ring-1 ring-inset ring-ink/8 ${box}`;
  return <span className={`items-center whitespace-nowrap font-medium ${shape} ${text}`}><Icon name={icon} className="size-3.5" />{value}</span>;
}

/** Shared with the table header, so "Points" sits exactly above the numbers. */
export const POINTS_GRID = "grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-2";

export function RatingWithPoints({ value, points }: { value: string; points: number }) {
  return (
    <span className={POINTS_GRID}>
      <Rating plain value={value} />
      <span className={`text-right text-sm tabular-nums ${points ? "text-ink" : "text-muted"}`}>{points.toFixed(2)}</span>
    </span>
  );
}
