'use client';

import { CSSProperties, useEffect, useMemo, useState } from 'react';
import { apiAccountingAnalysis, AccountingAnalysisResponse, AccountingPeriod } from '@/lib/api';
import { getToken } from '@/lib/auth';
import { afCalc, periodLabel, Series } from '@/lib/financialAnalysis';
import { useCompanySelection } from '../components/AccountingUi';
import Shell from '../components/cuadro/Shell';
import { e0, e2 } from '../components/cuadro/lib';
import {
  AfDrillCtx, BalanceTab, PygMode, CuentasTab, ExplotacionTab, GraficosTab, MasasTab, OriAplTab, Ratios1Tab, Ratios2Tab, ResumenTab,
  UmbralTab, ValorAnadidoTab,
} from './sections';
import YearMonthSelect from './YearMonthSelect';

const TABS = [
  ['balance', 'Balance'], ['explotacion', 'Explotación'], ['masas', 'Masas patrimoniales'], ['resumen', 'Resumen'],
  ['ratios1', 'Ratios 1'], ['ratios2', 'Ratios 2'], ['oriapl', 'Orígenes y aplicaciones'], ['va', 'Valor añadido'],
  ['umbral', 'Umbral de rentabilidad'], ['graficos', 'Gráficos'], ['cuentas', 'Cuentas y cuadre'],
] as const;
type TabKey = (typeof TABS)[number][0];

const TAB_KEY = 'portal_af_tab_v1';
const EMP_KEY = 'portal_af_employees_v1';
const DRAFT_KEY = 'portal_af_include_draft_v1';
const PERIODS_KEY = 'portal_af_periods_v1';
const PYG_MODE_KEY = 'portal_af_pyg_mode_v1';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(key) : null;
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sin almacenamiento */ }
}
const pad = (n: number) => String(n).padStart(2, '0');

/** Ejercicios elegidos guardados en la sesión; por defecto, los 3 últimos años completos. */
function readPeriods(): AccountingPeriod[] {
  const current = new Date().getFullYear();
  const fallback = [current, current - 1, current - 2].map((year) => ({ year, months: [] as number[] }));
  try {
    const raw = typeof window !== 'undefined' ? sessionStorage.getItem(PERIODS_KEY) : null;
    const v = raw ? JSON.parse(raw) : null;
    if (Array.isArray(v)) {
      const list = v
        .filter((p) => p && Number.isInteger(p.year) && p.year >= 2000 && p.year <= current)
        .map((p) => ({
          year: p.year as number,
          months: Array.isArray(p.months) ? (p.months as unknown[]).map(Number).filter((m) => Number.isInteger(m) && m >= 1 && m <= 12) : [],
        }));
      if (list.length) return list;
    }
  } catch { /* sin almacenamiento */ }
  return fallback;
}

export default function AnalisisFinancieroPage() {
  const [selected, setSelected] = useCompanySelection();
  // Ejercicios (uno o varios; por defecto los 3 últimos), cada uno con sus meses ([] = año completo).
  // La elección se mantiene durante la sesión (por ejemplo, al ir al detalle de apuntes y volver).
  const [periods, setPeriods] = useState<AccountingPeriod[]>(readPeriods);
  const [data, setData] = useState<AccountingAnalysisResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTabState] = useState<TabKey>(() => {
    const t = readJson<string>(TAB_KEY, 'balance');
    return (TABS.some(([k]) => k === t) ? t : 'balance') as TabKey;
  });
  // Asientos en borrador: incluidos por defecto, se pueden desactivar
  const [includeDraft, setIncludeDraft] = useState<boolean>(() => readJson<boolean>(DRAFT_KEY, true) !== false);
  const [employeesStore, setEmployeesStore] = useState<Record<string, number>>(() => readJson(EMP_KEY, {}));
  const setTab = (t: TabKey) => { setTabState(t); writeJson(TAB_KEY, t); };
  // Cuenta de explotación por años (como siempre) o mes a mes
  const [pygMode, setPygModeState] = useState<PygMode>(() => (readJson<string>(PYG_MODE_KEY, 'year') === 'month' ? 'month' : 'year'));
  const setPygMode = (m: PygMode) => {
    if (m === pygMode) return;
    setLoading(true); setPygModeState(m); writeJson(PYG_MODE_KEY, m);
  };

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let cancelled = false;
    apiAccountingAnalysis(token, selected, periods, includeDraft, pygMode === 'month')
      .then((res) => {
        if (cancelled) return;
        if (res.success) { setData(res); setError(''); }
        else { setError(res.error || 'No se pudieron cargar los datos.'); setData(res.companies ? res : null); }
      })
      .catch(() => { if (!cancelled) setError('Error de conexión.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selected, periods, includeDraft, pygMode]);

  const changeCompanies = (ids: number[]) => { setLoading(true); setSelected(ids); };
  const changePeriods = (next: AccountingPeriod[]) => {
    setLoading(true); setPeriods(next);
    try { sessionStorage.setItem(PERIODS_KEY, JSON.stringify(next)); } catch { /* sin almacenamiento */ }
  };
  const toggleDraft = () => { setLoading(true); setIncludeDraft((v) => { writeJson(DRAFT_KEY, !v); return !v; }); };

  // Nº de empleados por compañías + año (no está en la contabilidad)
  const companyKey = (data?.selected_company_ids ?? []).slice().sort((a, b) => a - b).join('-');
  const employees: Series = useMemo(() => {
    const ys = data?.years ?? [];
    return ys.map((y, i) => {
      const stored = employeesStore[`${companyKey}|${y}`];
      if (stored === undefined && i === ys.length - 1) return data?.employees_now ?? 0;
      return stored ?? 0;
    });
  }, [data, employeesStore, companyKey]);
  const setEmployees = (i: number, v: number) => {
    const y = data?.years?.[i];
    if (y === undefined) return;
    const next = { ...employeesStore, [`${companyKey}|${y}`]: v };
    setEmployeesStore(next);
    writeJson(EMP_KEY, next);
  };

  const r = useMemo(() => {
    if (!data?.success || !data.years || !data.values) return null;
    return afCalc(data.years, data.days ?? data.years.map(() => 365), { ...data.values, empleados: employees }, data.months_by_year ?? []);
  }, [data, employees]);
  const rMonthly = useMemo(() => {
    const mo = data?.success ? data.monthly : null;
    if (!mo || !mo.years.length) return null;
    return afCalc(mo.years, mo.days, mo.values, mo.months.map((m) => [m]));
  }, [data]);

  const companies = data?.companies ?? [];
  const sel = data?.selected_company_ids ?? [];
  const compLabel = sel.length > 1
    ? `Grupo (suma de ${sel.length === companies.length ? 'todas las' : 'las'} ${sel.length} compañías)`
    : companies.find((c) => c.id === sel[0])?.name ?? '';
  const vacio = r ? r.y.map((_, i) => r.D[i] === 0 && r.prod[i] === 0) : [];

  return (
    <Shell today={data?.today} companies={data?.companies} selected={selected} onCompanies={changeCompanies} loading={loading && !!data} error={error}
      extraControls={
        <label className="tg" style={{ '--c': 'var(--accent)' } as CSSProperties} title="Si está activo, el análisis también suma los asientos contables en borrador">
          <input type="checkbox" checked={includeDraft} onChange={toggleDraft} />
          <span className="sw" />Incluir asientos en borrador
        </label>
      }>
      {loading && !data ? <div className="empty">Calculando…</div> : r && data && (
        <section className="panel">
          <div className="card" style={{ gap: 10 }}>
            <div className="afhead">
              <div>
                <h2 style={{ margin: 0 }}>Análisis económico-financiero · {compLabel}</h2>
                <div className="afstatus">Calculado desde la contabilidad de Odoo (cuentas del PGC){includeDraft ? ', con asientos publicados y en borrador' : ', solo con asientos publicados'}. Solo lectura.</div>
              </div>
              {data.available_years && (
                <div className="afstatus" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  Años
                  <YearMonthSelect years={data.available_years} today={data.today} value={periods} onChange={changePeriods} />
                </div>
              )}
            </div>
            <div className="afchecks">
              {r.y.map((y, i) => !vacio[i] && (
                <span key={y} style={{ display: 'contents' }}>
                  <span className={`afchk ${Math.abs(r.chkBal[i]) < 1 ? 'ok' : 'bad'}`}>{y} · activo y pasivo {Math.abs(r.chkBal[i]) < 1 ? 'cuadran' : `NO cuadran (${e0(r.chkBal[i])})`}</span>
                  <span className={`afchk ${Math.abs(r.chkRes[i]) < 1 ? 'ok' : 'bad'}`}>{y} · resultado {Math.abs(r.chkRes[i]) < 1 ? 'cuadra' : `NO cuadra (${e0(r.chkRes[i])})`}</span>
                </span>
              ))}
            </div>
            <div className="subtabs" role="tablist">
              {TABS.map(([k, l], j) => (
                <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>
                  <span className="n">{pad(j + 1)}</span>{l}
                  {k === 'cuentas' && (data.unmapped?.length ?? 0) > 0 && ` (${data.unmapped!.length})`}
                </button>
              ))}
            </div>
          </div>

          {r.m.some((ms) => ms.length < 12) && (
            <div className="afbanner"><span className="sp"><b>Periodos:</b> {r.y.map((y, i) => `${y} ${periodLabel(r.m[i])}`).join(' · ')}. La explotación suma solo esos meses y el balance es el saldo al final del último mes elegido de cada año; los ratios usan los días del periodo.</span></div>
          )}
          {data.partial_last_year && (
            <div className="afbanner"><span className="sp"><b>Ejercicio en curso.</b> {r.y[r.y.length - 1]} llega hasta hoy ({r.dias[r.dias.length - 1]} días del periodo) y los ratios usan esos días.</span></div>
          )}
          {data.retentions && (data.retentions.customers.total || data.retentions.suppliers.total) ? (
            <div className="afbanner"><span className="sp"><b>Retenciones de garantía pendientes hoy (informativo):</b> clientes {e2(data.retentions.customers.total)} · proveedores {e2(data.retentions.suppliers.total)}. Siguen dentro de los saldos de clientes y proveedores del balance para que cuadre con la contabilidad; en Contabilidad y deuda se separan de la deuda.</span></div>
          ) : null}
          {sel.length > 1 && (
            <div className="afbanner"><span className="sp"><b>Vista de grupo.</b> Suma simple de las compañías seleccionadas, sin eliminar operaciones entre ellas.</span></div>
          )}

          <AfDrillCtx.Provider value={{ c: sel, draft: data.include_draft !== false }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {vacio.every(Boolean) ? (
              <div className="card afempty">No hay apuntes contables en estos ejercicios para las compañías seleccionadas.</div>
            ) : (
              <>
                {tab === 'balance' && <BalanceTab r={r} />}
                {tab === 'explotacion' && <ExplotacionTab r={r} employees={employees} onEmployees={setEmployees} mode={pygMode} onMode={setPygMode} rMonthly={rMonthly} />}
                {tab === 'masas' && <MasasTab r={r} />}
                {tab === 'resumen' && <ResumenTab r={r} />}
                {tab === 'ratios1' && <Ratios1Tab r={r} />}
                {tab === 'ratios2' && <Ratios2Tab r={r} />}
                {tab === 'oriapl' && <OriAplTab r={r} />}
                {tab === 'va' && <ValorAnadidoTab r={r} />}
                {tab === 'umbral' && <UmbralTab r={r} />}
                {tab === 'graficos' && <GraficosTab r={r} />}
                {tab === 'cuentas' && <CuentasTab r={r} unmapped={data.unmapped ?? []} />}
              </>
            )}
          </div>
          </AfDrillCtx.Provider>
        </section>
      )}
    </Shell>
  );
}
