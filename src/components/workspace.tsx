"use client";

import { useCallback, useEffect, useState } from "react";
import { request, type BatchSummary, type CandidateSummary } from "./api";
import { Chat } from "./chat";
import { EvidencePanel } from "./evidence";
import { Icon, Logo } from "./icon";
import { Overview } from "./overview";
import { Ranking } from "./ranking";
import { Upload } from "./upload";

const TABS = ["Ranking", "Chat", "Upload"] as const;
const ICONS = { Ranking: "ranking", Chat: "chat", Upload: "upload" } as const;

function Skeleton() {
  return (
    <div role="status" aria-label="Loading resumes" className="working">
      <div className="card h-22" />
      <div className="card mt-8 divide-y divide-line">
        {[72, 58, 66, 50, 62].map((w) => <div key={w} className="flex items-center gap-4 p-5"><div className="h-3 rounded-full bg-line" style={{ width: `${w}%` }} /></div>)}
      </div>
    </div>
  );
}

export function Workspace() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Ranking");
  const [batch, setBatch] = useState<BatchSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<CandidateSummary | null>(null);
  const [askAbout, setAskAbout] = useState("");

  const load = useCallback(
    () => request<BatchSummary>("/api/resumes").then((b) => { setBatch(b); setError(null); return b; }, (e: Error) => { setError(e.message); return null; }),
    [],
  );
  useEffect(() => { void load(); }, [load]);

  function open(next: (typeof TABS)[number]) {
    setTab(next);
    window.scrollTo(0, 0);
  }

  /** A file can finish before the ranking has been reloaded, so reload if it is not there yet. */
  const openResume = useCallback(async (id: string) => {
    const find = (b: BatchSummary | null) => b?.candidates.find((c) => c.id === id);
    const candidate = find(batch) ?? find(await load());
    setTab("Ranking");
    window.scrollTo(0, 0);
    if (candidate) setSelected(candidate);
  }, [batch, load]);
  const at = batch && selected ? batch.candidates.findIndex((c) => c.id === selected.id) : -1;

  return (
    <div className="lg:pl-48">
      <nav className="fixed inset-x-3 bottom-3 z-10 flex gap-1 rounded-2xl bg-night p-1.5 text-white shadow-float lg:inset-y-0 lg:left-0 lg:right-auto lg:w-48 lg:flex-col lg:rounded-none lg:p-3 lg:shadow-none">
        <p className="mb-5 mt-1.5 flex items-center gap-2.5 px-2 text-[15px] font-semibold tracking-tight max-lg:hidden"><Logo className="size-7" />Resume review</p>
        {TABS.map((t) => (
          <button key={t} onClick={() => open(t)} aria-current={tab === t ? "page" : undefined}
            className={`flex min-h-12 flex-1 items-center justify-center gap-2.5 rounded-xl px-2.5 text-sm font-medium transition-colors focus-visible:outline-white lg:min-h-10 lg:flex-none lg:justify-start lg:rounded-lg ${tab === t ? "bg-white/14 text-white" : "text-white/70 hover:bg-white/7 hover:text-white"}`}><Icon name={ICONS[t]} />{t}</button>
        ))}
      </nav>
      <div className="mx-auto max-w-[1320px] px-4 pb-28 pt-6 sm:px-6 lg:px-4 2xl:px-8 lg:pb-12 lg:pt-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <div>
            <h1 className="text-2xl font-semibold leading-tight tracking-[-0.02em]">Excel &amp; Cost Accountant</h1>
            {batch && tab !== "Ranking" && <p className="mt-1 text-sm text-muted">{`${batch.candidates.length} resumes scored, ${batch.unassessed.length} could not be assessed`}</p>}
          </div>
          {tab === "Ranking" && <a href="/api/export" download className="btn btn-primary"><Icon name="download" className="size-4" />Download Excel</a>}
        </header>
        {error && <p role="alert" className="mb-5 rounded-xl bg-warn-soft p-4 text-warn ring-1 ring-inset ring-warn/15">{error} <button className="font-semibold underline underline-offset-2" onClick={() => void load()}>Try again</button></p>}
        {!batch && !error && <Skeleton />}
        {batch && (
          <>
            {/* Hidden rather than removed, so chat history and uploads survive switching tabs. */}
            <div hidden={tab !== "Ranking"}>
              <Overview batch={batch} />
              <Ranking batch={batch} onSelect={setSelected} />
            </div>
            <div hidden={tab !== "Chat"}><Chat batch={batch} candidateId={askAbout} onCandidate={setAskAbout} /></div>
            <div hidden={tab !== "Upload"}><Upload batch={batch} onChange={load} onOpen={openResume} /></div>
          </>
        )}
      </div>
      {batch && selected && (
        <EvidencePanel candidate={selected} previous={batch.candidates[at - 1]} next={batch.candidates[at + 1]} onSelect={setSelected}
          onClose={() => setSelected(null)} onAsk={() => { setAskAbout(selected.id); setSelected(null); open("Chat"); }} />
      )}
    </div>
  );
}
