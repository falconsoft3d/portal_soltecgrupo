'use client';

import { useEffect, useRef, useState } from 'react';
import type { AccountingPeriod } from '@/lib/api';
import { MONTH_ABBR, periodLabel } from '@/lib/financialAnalysis';

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const monthsOf = (p: AccountingPeriod | undefined) => (p ? (p.months.length ? p.months : ALL) : []);
const sortPeriods = (ps: AccountingPeriod[]) => ps.slice().sort((a, b) => b.year - a.year);

/** Texto del botón: «2026 (ene–sep), 2025, 2024» o «5 años». */
function summary(ps: AccountingPeriod[]): string {
  if (ps.length === 0) return 'Ningún año';
  const sorted = sortPeriods(ps);
  if (sorted.length > 3) {
    const partial = sorted.some((p) => p.months.length > 0 && p.months.length < 12);
    return `${sorted.length} años${partial ? ' (con meses)' : ''}`;
  }
  return sorted.map((p) => (p.months.length && p.months.length < 12 ? `${p.year} (${periodLabel(p.months)})` : String(p.year))).join(', ');
}

/**
 * Selector de ejercicios con meses: cada año se marca entero o se despliega (▸) para elegir sus meses.
 * Los cambios se aplican al cerrar el desplegable o con «Aplicar».
 */
export default function YearMonthSelect({ years, today, value, onChange }: {
  years: number[]; today?: string; value: AccountingPeriod[]; onChange: (periods: AccountingPeriod[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<AccountingPeriod[]>(value);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const ref = useRef<HTMLDivElement>(null);

  const same = (a: AccountingPeriod[], b: AccountingPeriod[]) =>
    JSON.stringify(sortPeriods(a)) === JSON.stringify(sortPeriods(b));

  const apply = (next: AccountingPeriod[]) => {
    setOpen(false);
    if (next.length && !same(next, value)) onChange(sortPeriods(next));
  };

  // Al hacer clic fuera se aplica lo elegido; Esc cancela
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        if (draft.length && !same(draft, value)) onChange(sortPeriods(draft));
      }
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open, draft, value, onChange]);

  const toggleOpen = () => {
    if (open) { apply(draft); return; }
    setDraft(value);
    // Se despliegan solos los años que ya tienen meses concretos
    setExpanded(new Set(value.filter((p) => p.months.length > 0 && p.months.length < 12).map((p) => p.year)));
    setOpen(true);
  };

  const find = (y: number) => draft.find((p) => p.year === y);
  const toggleYear = (y: number) => {
    setDraft((d) => (d.some((p) => p.year === y) ? d.filter((p) => p.year !== y) : [...d, { year: y, months: [] }]));
  };
  const toggleMonth = (y: number, m: number) => {
    setDraft((d) => {
      const cur = d.find((p) => p.year === y);
      const ms = monthsOf(cur);
      const next = ms.includes(m) ? ms.filter((x) => x !== m) : [...ms, m].sort((a, b) => a - b);
      const rest = d.filter((p) => p.year !== y);
      if (next.length === 0) return rest; // sin meses = año fuera
      return [...rest, { year: y, months: next.length === 12 ? [] : next }];
    });
  };
  const setFullYear = (y: number) => {
    setDraft((d) => [...d.filter((p) => p.year !== y), { year: y, months: [] }]);
  };
  const toggleExpand = (y: number) => {
    setExpanded((s) => { const n = new Set(s); if (n.has(y)) n.delete(y); else n.add(y); return n; });
  };
  const allChecked = years.every((y) => find(y));
  const toggleAll = () => {
    setDraft((d) => (allChecked ? [] : [...d, ...years.filter((y) => !d.some((p) => p.year === y)).map((y) => ({ year: y, months: [] }))]));
  };

  const currentYear = today ? Number(today.slice(0, 4)) : NaN;
  const currentMonth = today ? Number(today.slice(5, 7)) : 13;

  return (
    <div className="cfdd afym" ref={ref}>
      <button type="button" className="cfdd-btn" onClick={toggleOpen} aria-haspopup="listbox" aria-expanded={open}
        title="Ejercicios a comparar; despliega un año para elegir sus meses">
        <span className="cfdd-lbl">{summary(value)}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className={open ? 'rot' : ''}><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="cfdd-menu" role="listbox" aria-multiselectable="true">
          <label className="cfdd-opt head">
            <input type="checkbox" checked={allChecked} onChange={toggleAll} />
            Todos los años
          </label>
          {years.map((y) => {
            const p = find(y);
            const ms = monthsOf(p);
            const partial = !!p && p.months.length > 0 && p.months.length < 12;
            const isOpen = expanded.has(y);
            return (
              <div key={y}>
                <div className="afym-row">
                  <label className="cfdd-opt">
                    <input
                      type="checkbox"
                      checked={!!p}
                      ref={(el) => { if (el) el.indeterminate = partial; }}
                      onChange={() => toggleYear(y)}
                    />
                    <span className="nm">{y}</span>
                    {partial && <span className="hint">{periodLabel(p!.months)}</span>}
                    {!partial && y === currentYear && <span className="hint">en curso</span>}
                  </label>
                  <button type="button" className="afym-exp" onClick={() => toggleExpand(y)} aria-expanded={isOpen}
                    aria-label={`${isOpen ? 'Ocultar' : 'Elegir'} meses de ${y}`} title={`${isOpen ? 'Ocultar' : 'Elegir'} meses de ${y}`}>
                    {isOpen ? '▾' : '▸'} meses
                  </button>
                </div>
                {isOpen && (
                  <div className="afym-months">
                    <label className="full">
                      <input type="checkbox" checked={!!p && p.months.length === 0} onChange={() => (p && p.months.length === 0 ? toggleYear(y) : setFullYear(y))} />
                      Año completo
                    </label>
                    {MONTH_ABBR.map((name, k) => {
                      const m = k + 1;
                      const future = y === currentYear && m > currentMonth;
                      return (
                        <label key={m} className={future ? 'future' : ''} title={future ? 'Mes aún por llegar' : undefined}>
                          <input type="checkbox" checked={ms.includes(m)} onChange={() => toggleMonth(y, m)} />
                          {name}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
          <div className="afym-foot">
            {draft.length === 0 && <span className="warn">Elige al menos un año</span>}
            <button type="button" onClick={() => setOpen(false)}>Cancelar</button>
            <button type="button" className="pri" disabled={draft.length === 0} onClick={() => apply(draft)}>Aplicar</button>
          </div>
        </div>
      )}
    </div>
  );
}
