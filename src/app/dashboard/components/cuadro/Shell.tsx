'use client';

import { usePathname } from 'next/navigation';
import { Manrope, IBM_Plex_Mono } from 'next/font/google';
import { ReactNode, useEffect, useRef, useState } from 'react';
import type { AccountingCompany } from '@/lib/api';
import { companyColor, fD, setChartFonts } from './lib';
import { Icon } from './icons';
import { HELP } from './help';
import './cuadro.css';

const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', weight: ['400', '500', '600', '700', '800'] });
const plex = IBM_Plex_Mono({ subsets: ['latin'], variable: '--font-plex-mono', weight: ['400', '500', '600'] });
setChartFonts(manrope.style.fontFamily, plex.style.fontFamily);

const TABS = [
  { href: '/dashboard/contabilidad-deuda', label: 'Contabilidad y deuda', icon: Icon.conta },
  { href: '/dashboard/prevision-tesoreria', label: 'Previsión de tesorería', icon: Icon.teso },
  { href: '/dashboard/bancos', label: 'Bancos', icon: Icon.bancos },
  { href: '/dashboard/analisis-financiero', label: 'Análisis económico-financiero', icon: Icon.afin },
  { href: '/dashboard/apuntes', label: 'Apuntes contables', icon: Icon.conta },
];

const HORIZON_KEY = 'portal_cf_horizon_date_v1';

/**
 * Fecha fin de la previsión elegida (AAAA-MM-DD), compartida entre páginas y recordada en el navegador.
 * null = sin elegir (las páginas usan un año desde hoy, ver resolveHorizonEnd).
 */
export function useHorizonDate(): [string | null, (d: string) => void] {
  const [d, setD] = useState<string | null>(() => {
    try {
      const v = typeof window !== 'undefined' ? localStorage.getItem(HORIZON_KEY) : null;
      return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
    } catch { return null; }
  });
  const update = (v: string) => { setD(v); try { localStorage.setItem(HORIZON_KEY, v); } catch { /* sin almacenamiento */ } };
  return [d, update];
}

export interface MultiOption { id: number; label: string; color?: string; group?: string; hint?: string }

/**
 * Desplegable de selección múltiple con casillas.
 * `selected` vacío = todas las opciones. Si se desmarcan todas (o se marcan todas) vuelve a «todas».
 */
export function MultiSelect({ options, selected, onChange, allLabel, unit, title }: {
  options: MultiOption[]; selected: number[]; onChange: (ids: number[]) => void;
  allLabel: string; unit: [string, string]; title?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  if (options.length <= 1) return options[0] ? <span className="cfdd-static">{options[0].label}</span> : null;
  const valid = selected.filter((id) => options.some((o) => o.id === id));
  const all = valid.length === 0;
  const label = all ? allLabel
    : valid.length === 1 ? (options.find((o) => o.id === valid[0])?.label ?? `1 ${unit[0]}`) : `${valid.length} ${unit[1]}`;
  const toggle = (id: number) => {
    const current = all ? options.map((o) => o.id) : valid;
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    onChange(next.length === 0 || next.length === options.length ? [] : next);
  };
  const shown = (all ? options : options.filter((o) => valid.includes(o.id))).filter((o) => o.color).slice(0, 4);
  const headers = options.map((o, i) => (o.group && (i === 0 || options[i - 1].group !== o.group) ? o.group : null));
  return (
    <div className="cfdd" ref={ref}>
      <button type="button" className="cfdd-btn" onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open} title={title}>
        {shown.length > 0 && <span className="cfdd-dots">{shown.map((o) => <span key={o.id} className="dot" style={{ background: o.color }} />)}</span>}
        <span className="cfdd-lbl">{label}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className={open ? 'rot' : ''}><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="cfdd-menu" role="listbox" aria-multiselectable="true">
          <label className="cfdd-opt head">
            <input type="checkbox" checked={all} onChange={() => onChange([])} />
            {allLabel}
          </label>
          {options.map((o, i) => {
            const header = headers[i];
            return (
              <div key={o.id}>
                {header && <div className="cfdd-group">{header}</div>}
                <label className="cfdd-opt">
                  <input type="checkbox" checked={all || valid.includes(o.id)} onChange={() => toggle(o.id)} />
                  {o.color && <span className="dot" style={{ background: o.color }} />}
                  <span className="nm" title={o.label}>{o.label}</span>
                  {o.hint && <span className="hint">{o.hint}</span>}
                </label>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CompanyDropdown({ companies, selected, onChange }: {
  companies: AccountingCompany[]; selected: number[]; onChange: (ids: number[]) => void;
}) {
  return (
    <MultiSelect
      options={companies.map((c, i) => ({ id: c.id, label: c.name, color: companyColor(i) }))}
      selected={selected} onChange={onChange}
      allLabel="Grupo · todas las compañías" unit={['compañía', 'compañías']}
    />
  );
}

/** Botón «?» con la explicación de cómo se forma la página. */
function HelpButton({ path }: { path: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const help = HELP[path];
  if (!help) return null;
  return (
    <div className="cfhelp" ref={ref}>
      <button type="button" className="cfhelp-btn" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Ayuda: cómo se forma esta página" title="Ayuda">?</button>
      {open && (
        <div className="cfhelp-pop" role="dialog" aria-label={help.title}>
          <div className="cfhelp-head">
            <b>{help.title}</b>
            <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar">×</button>
          </div>
          <div className="cfhelp-body">{help.body}</div>
        </div>
      )}
    </div>
  );
}

export default function Shell({
  today, companies, selected, onCompanies, horizonEnd, horizonMin, horizonMax, onHorizonEnd, children, loading = false, error = '', extraControls,
}: {
  extraControls?: ReactNode;
  today?: string;
  companies?: AccountingCompany[];
  selected: number[];
  onCompanies: (ids: number[]) => void;
  /** Fecha fin de la previsión (AAAA-MM-DD) y su rango permitido. */
  horizonEnd?: string;
  horizonMin?: string;
  horizonMax?: string;
  onHorizonEnd?: (d: string) => void;
  children: ReactNode;
  loading?: boolean;
  error?: string;
}) {
  const pathname = usePathname();
  const title = TABS.find((t) => t.href === pathname)?.label ?? 'Contabilidad';
  return (
    <div className={`cf ${manrope.variable} ${plex.variable} -mx-1 -mt-2 min-h-[calc(100vh-3.5rem)]`}>
      <div className="gut cf-main">
        <div className={`in ${loading ? 'cf-loading' : ''}`}>
          {/* Solo filtros: la navegación entre páginas la hace el menú lateral */}
          <div className="cf-toolbar">
            <div className="cf-title">
              <div className="cf-title-row"><h1>{title}</h1><HelpButton path={pathname} /></div>
              {today && <p>Datos a <b>{fD(today)}</b></p>}
            </div>
            <div className="ctrls">
              {companies && <CompanyDropdown companies={companies} selected={selected} onChange={onCompanies} />}
              {extraControls}
              {horizonEnd && onHorizonEnd && (
                <label className="cf-select cf-date" title="Fecha hasta la que se calcula la previsión">
                  Hasta
                  <input
                    type="date"
                    value={horizonEnd}
                    min={horizonMin}
                    max={horizonMax}
                    onChange={(e) => { if (e.target.value) onHorizonEnd(e.target.value); }}
                    aria-label="Fecha fin de la previsión"
                  />
                </label>
              )}
            </div>
          </div>
          {error && <div className="alert bad">{Icon.warn}<span>{error}</span></div>}
          {children}
        </div>
      </div>
    </div>
  );
}
