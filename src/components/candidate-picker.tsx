"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import type { CandidateSummary } from "./api";
import { Icon } from "./icon";

const WHOLE_BATCH = { id: "", name: "All candidates" };

/** Chooses who a question is about. A plain select is hard to use with 161 names. */
export function CandidatePicker({ candidates, value, onChange }: { candidates: CandidateSummary[]; value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const selected = candidates.find((c) => c.id === value) ?? WHOLE_BATCH;
  const term = search.trim().toLowerCase();
  const options = !open ? [] : [WHOLE_BATCH, ...[...candidates].sort((a, b) => a.name.localeCompare(b.name))].filter((o) => o.name.toLowerCase().includes(term));

  function toggle() {
    setSearch("");
    setActive(0);
    setOpen((o) => !o);
  }
  function choose(id: string) {
    onChange(id);
    setOpen(false);
    button.current?.focus();
  }
  function onKeyDown(e: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && options.length) setActive((i) => (i + step + options.length) % options.length);
    else if (e.key === "Enter" && options[active]) choose(options[active].id);
    else if (e.key === "Escape") { setOpen(false); button.current?.focus(); }
    else if (e.key !== "Enter") return;
    e.preventDefault();
  }

  return (
    <div className="relative min-w-0" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button ref={button} type="button" onClick={toggle} aria-haspopup="listbox" aria-expanded={open} aria-label={`Ask about: ${selected.name}`}
        className={`flex min-h-10 max-w-full items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors ${value ? "bg-brand-soft text-brand-dark" : "bg-wash text-body hover:bg-line"}`}>
        <Icon name="person" className="size-4" /><span className="truncate">{selected.name}</span><Icon name="next" className={`size-3.5 transition-transform ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>
      {open && (
        <div className="absolute bottom-full left-0 z-20 mb-2 w-72 max-w-[calc(100vw-3rem)] overflow-hidden rounded-xl bg-white shadow-float">
          <div className="flex items-center gap-2.5 border-b border-line px-3.5">
            <Icon name="search" className="size-4 text-muted" />
            <input autoFocus role="combobox" aria-expanded aria-controls="candidate-options" aria-activedescendant={options[active] ? `candidate-${active}` : undefined} aria-label="Find a candidate"
              value={search} onChange={(e) => { setSearch(e.target.value); setActive(0); }} onKeyDown={onKeyDown} placeholder="Find a candidate" autoComplete="off"
              className="min-h-11 min-w-0 flex-1 text-base outline-none placeholder:text-muted sm:text-sm" />
          </div>
          <ul id="candidate-options" role="listbox" aria-label="Candidates" className="max-h-64 overflow-y-auto overscroll-contain p-1.5">
            {options.map((o, i) => (
              <li key={o.id} id={`candidate-${i}`} role="option" aria-selected={o.id === value} ref={i === active ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined}
                onMouseDown={(e) => e.preventDefault()} onClick={() => choose(o.id)}
                className={`flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 text-sm hover:bg-wash ${i === active ? "bg-wash" : ""} ${o.id === value ? "font-medium text-brand-dark" : ""}`}>
                <span className="truncate">{o.name}</span>{o.id === value && <Icon name="check" className="size-4" />}
              </li>
            ))}
            {options.length === 0 && <li className="px-2.5 py-6 text-center text-sm text-muted">No candidate matches</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
