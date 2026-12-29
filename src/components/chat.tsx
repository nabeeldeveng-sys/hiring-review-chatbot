"use client";

import { memo, useEffect, useRef, useState, type FormEvent } from "react";
import type { Answer, Claim } from "@/lib/chat/types";
import { request, type BatchSummary } from "./api";
import { Icon } from "./icon";
import { Rating } from "./rating";

interface Turn { question: string; answer?: Answer; error?: string }
const EXAMPLES = [
  "Who has at least 12 months issuing customer invoices for physical products?",
  "Who meets both the accounting degree and advanced Excel requirements?",
  "Who are the top 5 candidates?",
  "Who mentions QuickBooks?",
];
const FIRST_SHOWN = 6;

function groupByCandidate(claims: Claim[]) {
  const groups = new Map<string, Claim[]>();
  for (const c of claims) groups.set(c.fileName, [...(groups.get(c.fileName) ?? []), c]);
  return [...groups.values()];
}

function AnswerView({ answer }: { answer: Answer }) {
  const [all, setAll] = useState(false);
  const groups = groupByCandidate(answer.claims);
  return (
    <div>
      <p className="text-pretty text-[17px] font-semibold leading-snug tracking-tight">{answer.summary}</p>
      {answer.coverage && <p className="mt-1.5 text-sm text-muted">{answer.coverage.reviewed} resumes reviewed, {answer.coverage.notAssessed} could not be assessed.</p>}
      <ul className="mt-4">
        {(all ? groups : groups.slice(0, FIRST_SHOWN)).map((claims) => (
          <li key={claims[0].fileName} className="border-t border-line py-4">
            <p className="font-semibold">{claims[0].candidate}</p>
            {claims.map((c, i) => (
              <div key={i} className="mt-2.5">
                <Rating value={c.label} />
                <p className="mt-2 text-[15px] leading-relaxed text-body">{c.claim}</p>
                {c.quote && <p className="mt-2 rounded-lg bg-wash px-4 py-2.5 text-[15px] leading-relaxed">“{c.quote}”</p>}
                <p className="mt-1 text-[13px] text-muted">{c.fileName}{c.quote ? `, ${c.section ?? "section not identified"}` : ""}</p>
              </div>
            ))}
          </li>
        ))}
      </ul>
      {!all && groups.length > FIRST_SHOWN && <button onClick={() => setAll(true)} className="btn btn-plain">Show all {groups.length} candidates</button>}
    </div>
  );
}

export const Chat = memo(function Chat({ batch, candidateId, onCandidate }: { batch: BatchSummary; candidateId: string; onCandidate: (id: string) => void }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const last = useRef<HTMLElement>(null);
  useEffect(() => { last.current?.scrollIntoView({ block: "start" }); }, [turns.length]);

  async function ask(text: string) {
    if (!text.trim() || busy) return;
    setBusy(true);
    setQuestion("");
    setTurns((t) => [...t, { question: text }]);
    const result: Partial<Turn> = await request<Answer>("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: text, candidateId: candidateId || undefined }),
    }).then((answer) => ({ answer }), (e: Error) => ({ error: e.message }));
    setTurns((t) => t.map((turn, i) => (i === t.length - 1 ? { ...turn, ...result } : turn)));
    setBusy(false);
  }

  return (
    <div className="mx-auto flex -mb-28 min-h-[calc(100dvh-7rem)] lg:-mb-12 max-w-[760px] flex-col">
      <div className="flex-1 pb-8 sm:pt-10">
        {turns.length === 0 && (
          <>
            <h2 className="text-3xl font-semibold leading-tight tracking-[-0.02em]">Ask the resumes</h2>
            <p className="mt-2 max-w-[56ch] text-base text-muted">Every answer quotes the resume it came from. Questions about the whole batch check every resume.</p>
            <ul className="card mt-8 divide-y divide-line overflow-hidden">
              {EXAMPLES.map((e) => <li key={e}><button onClick={() => void ask(e)} className="group flex min-h-14 w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-[15px] font-medium leading-snug transition-colors hover:bg-wash">{e}<Icon name="next" className="size-4 text-muted group-hover:text-brand" /></button></li>)}
            </ul>
          </>
        )}
        <div className="space-y-10" aria-live="polite">
          {turns.map((t, i) => (
            <article key={i} ref={i === turns.length - 1 ? last : undefined} className="scroll-mt-24">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-night px-4 py-2.5 text-[15px] leading-relaxed text-white">{t.question}</p>
              <div className="card mt-4 p-5 sm:p-6">
                {t.answer ? <AnswerView answer={t.answer} /> : t.error ? <p role="alert" className="font-medium text-warn">{t.error}</p>
                  : <p className="flex items-center gap-3 text-[15px] text-muted"><span className="flex gap-1" aria-hidden="true">{[0, 150, 300].map((d) => <span key={d} className="working size-1.5 rounded-full bg-brand" style={{ animationDelay: `${d}ms` }} />)}</span>Checking resumes…</p>}
              </div>
            </article>
          ))}
        </div>
      </div>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); void ask(question); }} className="sticky bottom-0 -mx-2 bg-linear-to-t from-wash from-80% to-transparent px-2 pb-21 pt-8 lg:pb-6">
        <div className="rounded-2xl bg-white p-2 shadow-float transition-shadow focus-within:shadow-[0_0_0_1px_var(--color-brand),0_0_0_4px_rgb(11_127_82/0.16),0_18px_48px_-12px_rgb(18_24_21/0.28)]">
          <input id="question" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask a question" aria-label="Question" maxLength={1000} autoComplete="off" className="min-h-11 w-full px-3 text-base outline-none placeholder:text-muted" />
          <div className="flex items-center justify-between gap-2">
            <select id="candidate" value={candidateId} onChange={(e) => onCandidate(e.target.value)} aria-label="Candidate" className="min-h-11 min-w-0 max-w-64 rounded-lg bg-white px-2 text-sm text-muted transition-colors hover:bg-wash hover:text-ink sm:min-h-10">
              <option value="">About: whole batch</option>
              {[...batch.candidates].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>About: {c.name}</option>)}
            </select>
            <button disabled={busy || !question.trim()} className="btn btn-primary">Ask<Icon name="send" className="size-4" /></button>
          </div>
        </div>
      </form>
    </div>
  );
});
