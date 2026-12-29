"use client";

import { memo, useState, type DragEvent } from "react";
import { request, type BatchSummary } from "./api";
import { Icon } from "./icon";

interface UploadResult { id?: string; status: string; reason: string | null; duplicateOf?: string | null }
interface Job { fileName: string; started: boolean; result?: UploadResult }
const PARALLEL = 2;

const scored = (r?: UploadResult) => r?.status === "ready" && !r.duplicateOf;
const plural = (n: number) => `${n} ${n === 1 ? "file" : "files"}`;

function summarize(jobs: Job[]) {
  const added = jobs.filter((j) => scored(j.result)).length;
  const duplicates = jobs.filter((j) => j.result?.duplicateOf).length;
  const failed = jobs.length - added - duplicates;
  return [added && `${added} scored`, duplicates && `${duplicates} already in the batch`, failed && `${failed} could not be assessed`].filter(Boolean).join(", ");
}

const Spinner = ({ className = "size-4" }: { className?: string }) => (
  <span className={`shrink-0 animate-spin rounded-full border-2 border-line-strong border-t-brand ${className}`} aria-hidden="true" />
);

function JobStatus({ job: { started, result } }: { job: Job }) {
  if (!result) return started ? <span className="flex items-center gap-2 font-medium text-ink"><Spinner />Reading and scoring…</span> : <span className="text-muted">Waiting</span>;
  if (result.duplicateOf) return <span className="text-muted">Already in the batch as {result.duplicateOf}</span>;
  if (scored(result)) return <span className="flex items-center gap-1.5 font-medium text-good"><Icon name="check" className="size-4" />Read and scored</span>;
  return <span className="text-warn">{result.reason}</span>;
}

export const Upload = memo(function Upload({ batch, onChange, onOpen }: { batch: BatchSummary; onChange: () => Promise<unknown>; onOpen: (id: string) => void }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [over, setOver] = useState(false);
  const done = jobs.filter((j) => j.result).length;
  const busy = done < jobs.length;

  /** Every file is listed at once, then shows its own state as it is worked on. */
  async function run(tasks: { fileName: string; send: () => Promise<UploadResult> }[]) {
    setJobs(tasks.map(({ fileName }) => ({ fileName, started: false })));
    const update = (i: number, change: Partial<Job>) => setJobs((all) => all.map((j, k) => (k === i ? { ...j, ...change } : j)));
    let next = 0;
    const worker = async () => {
      while (next < tasks.length) {
        const i = next++;
        update(i, { started: true });
        update(i, { result: await tasks[i].send().catch((e: Error) => ({ status: "not uploaded", reason: e.message })) });
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    await onChange();
  }

  const upload = (files: File[]) => run(files.map((file) => ({
    fileName: file.name,
    send: () => {
      const body = new FormData();
      body.append("file", file);
      return request<UploadResult>("/api/resumes", { method: "POST", body });
    },
  })));
  const retry = (files: BatchSummary["unassessed"]) => run(files.map((f) => ({
    fileName: f.fileName, send: () => request<UploadResult>(`/api/resumes/${f.id}/retry`, { method: "POST" }),
  })));

  function drop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    const files = [...e.dataTransfer.files];
    if (files.length && !busy) void upload(files);
  }

  const retryable = batch.unassessed.filter((f) => f.status === "failed" || f.status === "pending");
  return (
    <div className="mx-auto max-w-[760px] sm:pt-10">
      <h2 className="text-3xl font-semibold leading-tight tracking-[-0.02em]">Add resumes</h2>
      <p className="mt-2 text-base text-muted">Each file is read, scored and added to the ranking. Keep this page open until they finish.</p>
      <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
        aria-busy={busy}
        className={`mt-8 flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition-colors focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/16 ${busy ? "cursor-default! border-brand bg-white" : over ? "border-brand bg-brand-soft" : "border-review bg-white hover:border-brand hover:bg-brand-soft/40"}`}>
        {busy ? (
          <>
            <Spinner className="size-9 border-3" />
            <span className="mt-5 text-[17px] font-semibold tracking-tight">Reading {plural(jobs.length)}</span>
            <span className="mt-1 text-sm text-muted">{done} of {jobs.length} done. A file can take up to a minute.</span>
            <span className="mt-5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-line" aria-hidden="true"><span className="block h-full rounded-full bg-brand transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.max(4, (done / jobs.length) * 100)}%` }} /></span>
          </>
        ) : (
          <>
            <span className="grid size-11 place-items-center rounded-lg bg-white text-brand shadow-card"><Icon name="upload" className="size-5" /></span>
            <span className="mt-4 text-[17px] font-semibold tracking-tight">Drop resumes here</span>
            <span className="mt-1 text-sm text-muted">PDF files up to 4 MB each, as many as you like</span>
            <span className="btn btn-primary mt-5">Choose files</span>
          </>
        )}
        <input id="files" type="file" accept="application/pdf,.pdf" multiple disabled={busy} className="sr-only"
          onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) void upload(files); }} />
      </label>
      <p role="status" className={jobs.length && !busy ? "mt-8 font-semibold" : "sr-only"}>
        {jobs.length > 0 && (busy ? `Reading ${plural(jobs.length)}` : `${plural(jobs.length)} finished: ${summarize(jobs)}`)}
      </p>
      {jobs.length > 0 && (
        <ul className={`card overflow-hidden text-[15px] ${busy ? "mt-8" : "mt-3"}`}>
          {jobs.map((job, i) => {
            const id = job.result?.status === "ready" ? job.result.id : undefined;
            const line = "flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-3.5 text-left";
            const content = (
              <>
                <span className="flex min-w-0 items-center gap-2.5 font-medium"><Icon name="file" className="size-[18px] text-muted" /><span className="wrap-anywhere">{job.fileName}</span></span>
                <span className="flex items-center gap-4"><JobStatus job={job} />{id && <span className="flex items-center gap-1 text-sm font-medium text-ink">View<Icon name="next" className="size-4" /></span>}</span>
              </>
            );
            return (
              <li key={i} className="border-b border-line last:border-0">
                {id ? <button onClick={() => onOpen(id)} className={`${line} transition-colors hover:bg-wash`}>{content}</button> : <div className={line}>{content}</div>}
              </li>
            );
          })}
        </ul>
      )}
      <section className="mt-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight">Could not be assessed: {batch.unassessed.length}</h2>
          {retryable.length > 0 && <button disabled={busy} onClick={() => void retry(retryable)} className="btn btn-plain"><Icon name="retry" />Retry {retryable.length}</button>}
        </div>
        <p className="mt-1 text-sm text-muted">These files have no score. They are never counted as zero.</p>
        {batch.unassessed.length > 0 && (
          <ul className="card mt-4 px-5 text-[15px]">
            {batch.unassessed.map((f) => <li key={f.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-line py-3.5 last:border-0"><span className="flex items-center gap-2.5 font-medium"><Icon name="file" className="size-[18px] text-muted" />{f.fileName}</span><span className="text-muted">{f.reason}</span></li>)}
          </ul>
        )}
      </section>
    </div>
  );
});
