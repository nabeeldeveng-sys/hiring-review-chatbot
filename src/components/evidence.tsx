"use client";

import { useEffect, useRef } from "react";
import type { CriterionResult, GateResult } from "@/lib/scoring/types";
import type { CandidateSummary } from "./api";
import { Icon } from "./icon";
import { Rating } from "./rating";
import { ScoreParts } from "./score";

function Quote({ text, source }: { text: string; source: string }) {
  return (
    <blockquote className="mt-3 rounded-lg bg-wash px-4 py-3">
      <p className="text-[15px] leading-relaxed text-ink">“{text}”</p>
      <footer className="mt-1.5 text-[13px] leading-snug text-muted">{source}</footer>
    </blockquote>
  );
}

function Criterion({ name, result, fileName }: { name: string; result: CriterionResult; fileName: string }) {
  const source = (e: CriterionResult["evidence"][number]) =>
    `${fileName}, ${e.section || "section not stated"} · ${e.title}, ${e.employer} · ${e.datesAsWritten || "no dates"} · calculated tenure: ${e.tenure.explanation}`;
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{name}</h3>
        <span className="flex items-center gap-3"><Rating value={result.rating} />
          <span className="text-sm tabular-nums text-muted">{result.maxPoints ? `${result.points.toFixed(2)} of ${result.maxPoints}` : "not scored"}</span></span>
      </div>
      {result.missingFact && <p className="mt-3 text-[15px]"><span className="rounded-md bg-warn-soft px-1.5 py-0.5 text-[13px] font-medium text-warn">Missing fact</span> {result.missingFact}</p>}
      {result.evidence.map((e, i) => <Quote key={i} text={e.quote} source={source(e)} />)}
      {result.excludedByTenure.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-medium text-brand-dark">{result.excludedByTenure.length} excluded by tenure (under 12 months)</summary>
          {result.excludedByTenure.map((e, i) => <Quote key={i} text={e.quote} source={source(e)} />)}
        </details>
      )}
    </section>
  );
}

function Gate({ name, result, fileName }: { name: string; result: GateResult; fileName: string }) {
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-semibold">{name}</h3><Rating value={result.status} /></div>
      <p className="mt-1 text-[15px] text-muted">{result.reason}</p>
      {result.evidence.map((e, i) => <Quote key={i} text={e.quote} source={`${fileName}, ${e.section || "section not stated"}`} />)}
    </section>
  );
}

interface PanelProps {
  candidate: CandidateSummary;
  previous?: CandidateSummary;
  next?: CandidateSummary;
  onSelect: (c: CandidateSummary) => void;
  onClose: () => void;
  onAsk: () => void;
}

export function EvidencePanel({ candidate, previous, next, onSelect, onClose, onAsk }: PanelProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => { ref.current?.scrollTo(0, 0); }, [candidate.id]);
  const { score, fileName, notes } = candidate;
  const go = (to?: CandidateSummary) => { if (to) onSelect(to); };
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} aria-labelledby="evidence-name"
      onKeyDown={(e) => { if (e.key === "ArrowLeft") go(previous); if (e.key === "ArrowRight") go(next); }}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-[640px] overflow-y-auto bg-wash text-ink shadow-float">
      <div className="sticky top-0 z-[1] flex items-center gap-1 border-b border-line bg-white px-3 py-2 sm:px-4">
        <button onClick={() => go(previous)} disabled={!previous} aria-label="Previous candidate" className="grid size-11 place-items-center rounded-lg text-body hover:bg-wash disabled:opacity-35 sm:size-9"><Icon name="previous" /></button>
        <button onClick={() => go(next)} disabled={!next} aria-label="Next candidate" className="grid size-11 place-items-center rounded-lg text-body hover:bg-wash disabled:opacity-35 sm:size-9"><Icon name="next" /></button>
        <button onClick={onAsk} className="btn btn-primary ml-auto mr-1"><Icon name="chat" className="size-4" />Ask about this resume</button>
        <button onClick={() => ref.current?.close()} aria-label="Close" className="grid size-11 place-items-center rounded-lg text-body hover:bg-wash sm:size-9"><Icon name="close" /></button>
      </div>
      <header className="border-b border-line bg-white px-5 pb-6 pt-5 sm:px-6">
        <div className="mb-5 flex items-end justify-between gap-6">
          <div>
            <p className="text-sm text-muted">Rank {candidate.rank}</p>
            <h2 id="evidence-name" className="mt-0.5 text-balance text-2xl font-semibold leading-tight tracking-tight">{candidate.name}</h2>
          </div>
          <p className="whitespace-nowrap text-sm text-muted"><span className="text-[32px] font-semibold leading-none tracking-[-0.02em] text-ink">{score.total.toFixed(2)}</span> of 100</p>
        </div>
        <ScoreParts score={score} />
      </header>
      <div key={candidate.id} className="space-y-3 p-3 sm:p-4">
        {notes.length > 0 && (
          <section className="rounded-xl bg-warn-soft p-5 text-warn ring-1 ring-inset ring-warn/15">
            <h3 className="font-semibold">Check by hand</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">{notes.map((n, i) => <li key={i} className="wrap-anywhere">{n}</li>)}</ul>
          </section>
        )}
        <Criterion name="Customer materials invoicing" result={score.materialsInvoicing} fileName={fileName} />
        <Criterion name="AR follow-through" result={score.arFollowThrough} fileName={fileName} />
        <Criterion name="Payroll" result={score.payroll} fileName={fileName} />
        <Gate name="Accounting degree" result={score.degreeGate} fileName={fileName} />
        <Gate name="Advanced Excel" result={score.excelGate} fileName={fileName} />
        <Criterion name="Vendor AP" result={score.vendorAp} fileName={fileName} />
      </div>
    </dialog>
  );
}
