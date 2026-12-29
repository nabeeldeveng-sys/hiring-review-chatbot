"use client";

import { Fragment, memo, useCallback, useState, useSyncExternalStore } from "react";
import type { BatchSummary, CandidateSummary } from "./api";
import { Icon } from "./icon";
import { POINTS_GRID, Rating, RatingWithPoints } from "./rating";

const COLUMNS = [
  { name: "Rank", width: "5%" }, { name: "Candidate", width: "13.8%" }, { name: "Total", width: "6%", right: true },
  { name: "Invoicing", width: "13%", points: true, afterNumber: true }, { name: "AR follow-through", width: "15.6%", points: true },
  { name: "Combined AR", width: "8.7%", right: true }, { name: "Payroll", width: "13%", points: true, afterNumber: true },
  { name: "Vendor AP", width: "7.4%" }, { name: "Degree", width: "8.8%" }, { name: "Excel", width: "8.7%" },
];
const gateLabel = (status: string) => (status === "Documented mismatch" ? "Mismatch" : status);
const VIEWS = {
  All: () => true,
  "Both requirements met": (c: CandidateSummary) => c.score.bothGatesMet,
  "Needs checking": (c: CandidateSummary) => c.notes.length > 0,
};
type View = keyof typeof VIEWS;

const groupTitle = (met: boolean) => (met ? "Both requirements met" : "A requirement is unverified or not met. Needs human review, not a rejection.");

function ToCheck({ count }: { count: number }) {
  return count ? <span className="whitespace-nowrap rounded-md bg-warn-soft px-1.5 text-xs font-medium leading-5 text-warn">{count} to check</span> : null;
}

interface ItemProps { c: CandidateSummary; onSelect: (c: CandidateSummary) => void }

const Card = memo(function Card({ c, onSelect }: ItemProps) {
  const s = c.score;
  const facts: [string, string, number?][] = [
    ["Materials invoicing", s.materialsInvoicing.rating, s.materialsInvoicing.points], ["AR follow-through", s.arFollowThrough.rating, s.arFollowThrough.points],
    ["Payroll", s.payroll.rating, s.payroll.points], ["Vendor AP", s.vendorAp.rating], ["Accounting degree", s.degreeGate.status], ["Advanced Excel", s.excelGate.status],
  ];
  return (
    <li className="card p-4 transition-shadow hover:shadow-lift">
      <button onClick={() => onSelect(c)} className="flex w-full items-start gap-3 text-left">
        <span className="flex-1"><span className="block font-semibold leading-snug">{c.name}</span>
          <span className="mt-1 flex items-center gap-2 text-sm text-muted">Rank {c.rank} <ToCheck count={c.notes.length} /></span></span>
        <span className="text-xl font-semibold tracking-tight tabular-nums">{s.total.toFixed(2)}</span>
      </button>
      <dl className="mt-3 grid gap-y-2 border-t border-line pt-3 text-sm">
        {facts.map(([name, value, points]) => (
          <div key={name} className="grid grid-cols-[minmax(0,1fr)_5.5rem_2.75rem] items-center gap-2">
            <dt className="text-muted">{name}</dt><dd><Rating plain value={gateLabel(value)} /></dd>
            <dd className={`text-right tabular-nums ${points ? "" : "text-muted"}`}>{points?.toFixed(2)}</dd>
          </div>
        ))}
        <div className="flex justify-between"><dt className="text-muted">Combined AR score</dt><dd className="tabular-nums">{s.arScore.toFixed(2)}</dd></div>
      </dl>
    </li>
  );
});

const Row = memo(function Row({ c, onSelect }: ItemProps) {
  const s = c.score;
  return (
    <tr onClick={() => onSelect(c)} className="h-14 cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-wash">
      <td className="pl-6 pr-2 tabular-nums text-muted">{c.rank}</td>
      <td className="px-2">
        <button onClick={(e) => { e.stopPropagation(); onSelect(c); }} title={c.name} className="block max-w-full truncate text-left font-medium leading-5 hover:text-brand-dark">{c.name}</button>
        {c.notes.length > 0 && <span className="block text-xs font-medium leading-4 text-warn">{c.notes.length} to check</span>}
      </td>
      <td className="px-2 text-right font-semibold tabular-nums">{s.total.toFixed(2)}</td>
      <td className="pl-5 pr-2"><RatingWithPoints value={s.materialsInvoicing.rating} points={s.materialsInvoicing.points} /></td>
      <td className="px-2"><RatingWithPoints value={s.arFollowThrough.rating} points={s.arFollowThrough.points} /></td>
      <td className="px-2 text-right tabular-nums">{s.arScore.toFixed(2)}</td>
      <td className="pl-5 pr-2"><RatingWithPoints value={s.payroll.rating} points={s.payroll.points} /></td>
      <td className="px-2"><Rating plain value={s.vendorAp.rating} /></td>
      <td className="px-2"><Rating plain value={gateLabel(s.degreeGate.status)} /></td>
      <td className="px-2"><Rating plain value={gateLabel(s.excelGate.status)} /></td>
    </tr>
  );
});

const PAGE = 30;
/** Draws the next rows shortly before the reader reaches the end, so opening a tab stays fast. */
function LoadMore({ onVisible }: { onVisible: () => void }) {
  const watch = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) onVisible(); }, { rootMargin: "900px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [onVisible]);
  return <div ref={watch} className="h-px" />;
}

const WIDE = "(min-width: 1360px)";
function onWidthChange(callback: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
/** Only one layout is drawn. Building both and hiding one made every tab slow. */
const useWide = () => useSyncExternalStore(onWidthChange, () => window.matchMedia(WIDE).matches, () => true);

export const Ranking = memo(function Ranking({ batch, onSelect }: { batch: BatchSummary; onSelect: (c: CandidateSummary) => void }) {
  const wide = useWide();
  const [filter, setFilter] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const showMore = useCallback(() => setLimit((n) => n + PAGE), []);
  const [view, setView] = useState<View>("All");
  const matches = batch.candidates.filter((c) => VIEWS[view](c) && c.name.toLowerCase().includes(filter.trim().toLowerCase()));
  const rows = matches.slice(0, limit);
  const startsGroup = (i: number) => i === 0 || rows[i - 1].score.bothGatesMet !== rows[i].score.bothGatesMet;

  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-lg font-semibold tracking-tight max-sm:w-full">Candidates</h2>
        <div role="group" aria-label="Show" className="flex flex-wrap gap-0.5 rounded-lg bg-ink/6 p-0.5">
          {(Object.keys(VIEWS) as View[]).map((v) => (
            <button key={v} onClick={() => { setView(v); setLimit(PAGE); }} aria-pressed={view === v}
              className={`min-h-10 rounded-md px-3 text-sm font-medium transition-colors sm:min-h-9 ${view === v ? "bg-white text-ink shadow-card" : "text-muted hover:text-ink"}`}>
              {v}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-60">
          <Icon name="search" className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-muted" />
          <input id="filter" value={filter} onChange={(e) => { setFilter(e.target.value); setLimit(PAGE); }} placeholder="Find a candidate" aria-label="Filter by name" className="field pl-9" />
        </div>
      </div>

      {rows.length === 0 && (
        <p className="card mt-4 px-6 py-16 text-center text-muted">{batch.candidates.length ? "No candidate matches. Try another name or view." : "No resumes yet. Add some in Upload to see the ranking."}</p>
      )}

      {rows.length > 0 && (wide ? (
          <div className="card mt-4 overflow-clip">
            <table className="w-full table-fixed text-left text-sm">
              <colgroup>{COLUMNS.map((c) => <col key={c.name} style={{ width: c.width }} />)}</colgroup>
              <thead>
                <tr className="text-[13px] text-muted">
                  {COLUMNS.map((c) => <th key={c.name} scope="col" className={`sticky top-0 z-[1] border-b border-line bg-white whitespace-nowrap px-2 py-3.5 font-medium leading-5 first:pl-6 ${c.right ? "text-right" : ""} ${c.afterNumber ? "pl-5" : ""}`}>{c.points ? <span className={POINTS_GRID}>{c.name}<span className="text-right">Points</span></span> : c.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((c, i) => {
                  return (
                    <Fragment key={c.id}>
                      {startsGroup(i) && <tr><th colSpan={COLUMNS.length} scope="colgroup" className="border-b border-line bg-wash px-6 py-2 text-[13px] font-medium text-body">{groupTitle(c.score.bothGatesMet)}</th></tr>}
                      <Row c={c} onSelect={onSelect} />
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
      ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {rows.map((c, i) => (
              <Fragment key={c.id}>
                {startsGroup(i) && <li className="pt-3 text-sm font-medium leading-snug text-body md:col-span-2">{groupTitle(c.score.bothGatesMet)}</li>}
                <Card c={c} onSelect={onSelect} />
              </Fragment>
            ))}
          </ul>
      ))}
      {matches.length > rows.length && <LoadMore key={rows.length} onVisible={showMore} />}
    </section>
  );
});
