'use client';

import { CSSProperties, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiAccountingForecast, AccountingDrillSpec, AccountingForecastResponse } from '@/lib/api';
import { getToken } from '@/lib/auth';
import { useCompanySelection } from '../components/AccountingUi';
import Shell, { MultiSelect, useHorizonDate } from '../components/cuadro/Shell';
import ChartCanvas from '../components/cuadro/ChartCanvas';
import { Icon } from '../components/cuadro/icons';
import { Drill, drillHref } from '../components/cuadro/drill';
import { HORIZON_MAX_MONTHS, ORIGIN_LABEL, horizonEnd, movimientos, resolveHorizonEnd, selectedJournals, serie, useJournalSelection, useToggles } from '../components/cuadro/forecast';
import { Tbl } from '../components/cuadro/xlsx';
import { SaberMas } from '../components/cuadro/info';
import {
  C, COMPANY_COLORS, DAY, MES, baseOpts, compact, companyColor, e0, e2, entColor, fD, fM, fonts, gradientFill, rgba, toIso, toTime, zeroLine,
} from '../components/cuadro/lib';

const DOW = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

function Toggle({ checked, onChange, label, color, radio = false }: { checked: boolean; onChange: () => void; label: string; color: string; radio?: boolean }) {
  return (
    <label className="tg" style={{ '--c': color } as CSSProperties}>
      <input type={radio ? 'radio' : 'checkbox'} checked={checked} onChange={onChange} />
      <span className="sw" />{label}
    </label>
  );
}

const LINE_BY_KEY = 'portal_cf_line_by_v1';
/** Color de la línea de cada diario: la paleta de compañías y, si se acaba, tonos repartidos. */
const journalLineColor = (i: number) => (i < COMPANY_COLORS.length ? COMPANY_COLORS[i] : `hsl(${(i * 47) % 360} 55% 42%)`);

export default function PrevisionTesoreriaPage() {
  const [selected, setSelected] = useCompanySelection();
  const router = useRouter();
  const [horizonDate, setHorizonDate] = useHorizonDate();
  const [toggles, setT] = useToggles();
  // Saldo previsto diario: total (grupo y compañías) o una línea por diario
  const [lineBy, setLineByState] = useState<'total' | 'journal'>(() => {
    try { return typeof window !== 'undefined' && localStorage.getItem(LINE_BY_KEY) === 'journal' ? 'journal' : 'total'; } catch { return 'total'; }
  });
  const setLineBy = (v: 'total' | 'journal') => { setLineByState(v); try { localStorage.setItem(LINE_BY_KEY, v); } catch { /* sin almacenamiento */ } };
  const [journalSel, setJournalSel] = useJournalSelection();
  const [data, setData] = useState<AccountingForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let cancelled = false;
    apiAccountingForecast(token, selected)
      .then((res) => {
        if (cancelled) return;
        if (res.success) { setData(res); setError(''); }
        else { setError(res.error || 'No se pudieron cargar los datos.'); setData(res.companies ? res : null); }
      })
      .catch(() => { if (!cancelled) setError('Error de conexión.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selected]);

  const changeCompanies = (ids: number[]) => { setLoading(true); setSelected(ids); };

  // Diarios de banco y efectivo de las compañías filtradas (vacío = todos)
  const journalOptions = useMemo(() => {
    const comps = data?.companies ?? [];
    const multi = (data?.selected_company_ids ?? []).length > 1;
    return (data?.journals ?? []).map((j) => ({
      id: j.id, label: j.name, color: entColor(j.entity), hint: compact(j.balance),
      group: multi ? comps.find((c) => c.id === j.company_id)?.name : undefined,
    }));
  }, [data]);
  const validJournals = useMemo(() => journalSel.filter((id) => journalOptions.some((o) => o.id === id)), [journalSel, journalOptions]);
  const t = useMemo(() => ({ ...toggles, journalIds: validJournals }), [toggles, validJournals]);

  const calc = useMemo(() => {
    if (!data?.success || !data.today) return null;
    const today = data.today, end = resolveHorizonEnd(today, horizonDate);
    const companies = data.companies ?? [];
    const sel = data.selected_company_ids ?? [];
    const movs = movimientos(data, t, end);
    const journals = selectedJournals(data, t);
    const T = serie(movs, journals, t, today, end);
    const tot = (o: string) => movs.filter((m) => m.origin === o).reduce((s, m) => s + m.amount, 0);
    const group = sel.length > 1;
    const title = group ? 'del grupo' : `de ${companies.find((c) => c.id === sel[0])?.short ?? ''}`;
    const mainColor = group ? C.accent : companyColor(companies.findIndex((c) => c.id === sel[0]));
    const { num } = fonts();

    // Cascada
    const steps: [string, number, string][] = [['Saldo hoy', T.ini, 'total'], ['Cobros', tot('cobro'), 'cobro'], ['Pagos', tot('pago'), 'pago'], ['Ajustes', tot('ajuste'), 'ajuste']];
    if (t.ret) steps.push(['Retenciones', tot('ret'), 'ret']);
    if (t.est) steps.push(['Estimación', tot('estim'), 'estim']);
    steps.push(['Saldo final', T.fin, 'total']);
    let run = 0;
    const wd: [number, number][] = [], wc: string[] = [];
    const catColor: Record<string, string> = { cobro: C.cobro, pago: C.pago, ajuste: C.ajuste, estim: C.estim, ret: C.ret };
    for (const [, v, k] of steps) {
      if (k === 'total') { wd.push([0, v]); run = v; wc.push(v < 0 ? C.neg : C.accent); }
      else { wd.push([run, run + v]); run += v; wc.push(catColor[k]); }
    }
    const ow = baseOpts();
    ow.interaction = { mode: 'nearest', intersect: true };
    ow.scales.x.ticks.maxTicksLimit = 20;
    ow.plugins.tooltip.callbacks.label = (c: { raw: [number, number]; dataIndex: number }) => {
      const s = steps[c.dataIndex];
      return ` ${s[2] === 'total' ? e0(c.raw[1]) : `${s[1] >= 0 ? '+' : ''}${e0(s[1])}`}`;
    };
    // Pulsar una barra abre los apuntes que la forman (Ajustes y Retenciones: bajan a su tabla)
    const jids = journals.map((j) => j.id);
    const waterSpec = (k: string): AccountingDrillSpec | 'adj' | 'ret' | null => {
      if (k === 'Saldo hoy') return { t: 'treasury', j: jids, c: sel, l: 'Saldo hoy (bancos y caja)' };
      if (k === 'Cobros') return { t: 'sched', dir: 'in', to: end, j: jids, c: sel, l: `Cobros programados hasta ${fD(end)}` };
      if (k === 'Pagos') return { t: 'sched', dir: 'out', to: end, j: jids, c: sel, l: `Pagos programados hasta ${fD(end)}` };
      if (k === 'Estimación') return { t: 'estim', c: sel, l: 'Facturas pendientes no vencidas (base de la estimación)' };
      if (k === 'Ajustes') return 'adj';
      if (k === 'Retenciones') return 'ret';
      return null;
    };
    ow.onClick = (_e: unknown, els: { index: number }[]) => {
      const sp = els[0] ? waterSpec(steps[els[0].index]?.[0] ?? '') : null;
      if (sp === 'adj' || sp === 'ret') document.getElementById(sp === 'adj' ? 'ajustes-periodo' : 'retenciones')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else if (sp) router.push(drillHref(sp));
    };
    ow.onHover = (e: { native?: { target?: EventTarget | null } }, els: { index: number }[]) => {
      const el = e.native?.target as HTMLElement | undefined;
      if (el) el.style.cursor = els.length && waterSpec(steps[els[0].index]?.[0] ?? '') ? 'pointer' : 'default';
    };
    const water = { type: 'bar', data: { labels: steps.map((s) => s[0]), datasets: [{ data: wd, backgroundColor: wc, borderRadius: 5, barPercentage: 0.7 }] }, options: ow, plugins: [zeroLine] };

    // Calendario de calor (semanas en columnas, de lunes a domingo)
    const t0 = toTime(today);
    const startT = t0 - ((new Date(t0).getUTCDay() + 6) % 7) * DAY;
    // Siempre 12 meses, sea cual sea la fecha fin elegida
    const heatEndIso = horizonEnd(today, 12);
    const endHeat = toTime(heatEndIso);
    const heatMovs = heatEndIso === end ? movs : movimientos(data, t, heatEndIso);
    const heatDia = new Map<string, number>();
    heatMovs.forEach((m) => heatDia.set(m.date, (heatDia.get(m.date) ?? 0) + m.amount));
    const nets: { d: string; v: number | null }[] = [];
    for (let tt = startT; tt <= endHeat; tt += DAY) nets.push({ d: toIso(tt), v: tt < t0 ? null : (heatDia.get(toIso(tt)) ?? 0) });
    const mxAbs = Math.max(1, ...nets.map((n) => Math.abs(n.v ?? 0)));
    const weeks = Math.ceil(nets.length / 7);
    const monthLabels: string[] = [];
    let lastM = -1;
    for (let w = 0; w < weeks; w++) { const m = Number(nets[w * 7].d.slice(5, 7)) - 1; monthLabels.push(m !== lastM ? MES[m] : ''); lastM = m; }
    const byDay = new Map<string, typeof movs>();
    heatMovs.forEach((m) => { if (!byDay.has(m.date)) byDay.set(m.date, []); byDay.get(m.date)!.push(m); });

    // Saldo previsto diario (grupo + cada compañía)
    const ds: Record<string, unknown>[] = [{
      label: group ? 'Grupo' : companies.find((c) => c.id === sel[0])?.short ?? '', data: T.vals, borderColor: mainColor,
      backgroundColor: gradientFill(mainColor), fill: true, pointRadius: 0, borderWidth: 2.5, stepped: true,
    }];
    const lineLegend = [{ label: String(ds[0].label), color: mainColor }];
    if (lineBy === 'journal') {
      // Una línea por diario elegido; lo que no tiene diario (p. ej. ajustes sin diario) va en «Sin diario»
      const shortOfCid = (cid: number) => companies.find((c) => c.id === cid)?.short ?? '';
      journals.forEach((j, k) => {
        const col = journalLineColor(k);
        const sj = serie(movs.filter((m) => m.journal_id === j.id), [j], t, today, end);
        const label = group ? `${shortOfCid(j.company_id)} · ${j.name}` : j.name;
        ds.push({ label, data: sj.vals, borderColor: col, fill: false, pointRadius: 0, borderWidth: 1.8, stepped: true });
        lineLegend.push({ label, color: col });
      });
      const ids = new Set(journals.map((j) => j.id));
      const loose = movs.filter((m) => !m.journal_id || !ids.has(m.journal_id));
      if (loose.length) {
        const sl = serie(loose, [], t, today, end);
        ds.push({ label: 'Sin diario', data: sl.vals, borderColor: C.estim, borderDash: [3, 3], fill: false, pointRadius: 0, borderWidth: 1.6, stepped: true });
        lineLegend.push({ label: 'Sin diario', color: C.estim });
      }
    } else if (group) {
      for (const cid of sel) {
        const idx = companies.findIndex((c) => c.id === cid);
        const sc = serie(movs.filter((m) => m.company_id === cid), selectedJournals(data, t, cid), t, today, end);
        ds.push({ label: companies[idx]?.short ?? '', data: sc.vals, borderColor: companyColor(idx), borderDash: [6, 4], fill: false, pointRadius: 0, borderWidth: 1.8, stepped: true });
        lineLegend.push({ label: companies[idx]?.name ?? '', color: companyColor(idx) });
      }
    }
    const line = { type: 'line', data: { labels: T.labels, datasets: ds }, options: baseOpts(), plugins: [zeroLine] };

    // Meses
    const months = new Map<string, { cobro: number; pago: number; ajuste: number; estim: number; ret: number }>();
    for (let k = today.slice(0, 7); k <= end.slice(0, 7);) {
      months.set(k, { cobro: 0, pago: 0, ajuste: 0, estim: 0, ret: 0 });
      const y = Number(k.slice(0, 4)), m = Number(k.slice(5, 7));
      k = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
    }
    movs.forEach((m) => { const r = months.get(m.date.slice(0, 7)); if (r) r[m.origin] += m.amount; });
    const mk = Array.from(months.keys());
    let sal = T.ini;
    const rows = mk.map((k) => { const r = months.get(k)!; const si = sal; sal += r.cobro + r.pago + r.ajuste + r.estim + r.ret; return { k, ...r, si, sf: sal }; });
    const om = baseOpts(); om.scales.x.stacked = true; om.scales.y.stacked = true;
    // Al pasar o pulsar sobre un mes, el tooltip acaba con el balance del mes (cobros + pagos + ajustes + estimación)
    om.plugins.tooltip.callbacks.footer = (items: { dataIndex: number }[]) => {
      const r = rows[items[0]?.dataIndex ?? -1];
      if (!r) return '';
      const net = r.sf - r.si;
      return `Balance del mes: ${net > 0 ? '+' : ''}${e0(net)}`;
    };
    om.plugins.tooltip.footerFont = { family: num, weight: '800' };
    om.plugins.tooltip.footerColor = C.ink;
    om.scales.y2 = { position: 'right', ticks: { color: C.muted, callback: (v: number | string) => compact(Number(v)), font: { family: num, size: 11 } }, grid: { display: false }, border: { display: false } };
    const mes = { data: { labels: mk.map(fM), datasets: [
      { type: 'line', label: 'Saldo fin de mes', data: rows.map((r) => r.sf), yAxisID: 'y2', borderColor: C.ink, backgroundColor: C.ink, pointRadius: 3, borderWidth: 2, tension: 0.25, order: 0 },
      { type: 'bar', label: 'Cobros', data: rows.map((r) => r.cobro), backgroundColor: C.cobro, maxBarThickness: 30, borderRadius: 3, stack: 's', order: 1 },
      { type: 'bar', label: 'Estimación', data: rows.map((r) => r.estim), backgroundColor: C.estim, maxBarThickness: 30, borderRadius: 3, stack: 's', order: 1 },
      { type: 'bar', label: 'Pagos', data: rows.map((r) => r.pago), backgroundColor: C.pago, maxBarThickness: 30, borderRadius: 3, stack: 's', order: 1 },
      { type: 'bar', label: 'Ajustes', data: rows.map((r) => r.ajuste), backgroundColor: C.ajuste, maxBarThickness: 30, borderRadius: 3, stack: 's', order: 1 },
      { type: 'bar', label: 'Retenciones', data: rows.map((r) => r.ret), backgroundColor: C.ret, maxBarThickness: 30, borderRadius: 3, stack: 's', order: 1 },
    ] }, options: om, plugins: [zeroLine] };

    // Retenciones de garantía: con fecha prevista (en la previsión si está activa) y de clientes sin fecha (aparte)
    const retItems = (data.retention_items ?? []).filter((r) => r.amount);
    const retUndated = retItems.filter((r) => !r.return_date);
    const retDated = retItems.filter((r) => r.return_date).sort((a, b) => (a.return_date! < b.return_date! ? -1 : 1));
    const retIn = retDated.filter((r) => r.return_date! <= end);
    const sumRet = (rs: typeof retItems, kind: string) => rs.filter((r) => r.kind === kind).reduce((s, r) => s + r.amount, 0);

    // Próximos 30 días
    const lim = toIso(t0 + 30 * DAY);
    let acc = T.ini;
    const prox = movs.filter((m) => m.date <= lim && m.origin !== 'estim').map((m) => { acc += m.amount; return { ...m, acc }; });

    return {
      today, end, title, movs, journals, T, water, retUndated, retDated, retIn, sumRet, nets, mxAbs, weeks, monthLabels, byDay, line, lineLegend, mes, rows, prox,
      daysToNeg: T.neg ? Math.round((toTime(T.neg) - t0) / DAY) : 0,
    };
  }, [data, horizonDate, t, lineBy, router]);

  const companies = data?.companies ?? [];
  const tagStyle = (cid: number) => { const col = companyColor(companies.findIndex((c) => c.id === cid)); return { '--tagbg': rgba(col, 0.13), '--tagc': col } as CSSProperties; };
  const shortOf = (cid: number) => companies.find((c) => c.id === cid)?.short ?? '';

  const heatColor = (v: number | null, mx: number) =>
    v == null || v === 0 ? undefined : rgba(v > 0 ? C.cobro : C.pago, 0.22 + 0.78 * Math.sqrt(Math.abs(v) / mx));

  return (
    <Shell today={data?.today} companies={data?.companies} selected={selected} onCompanies={changeCompanies}
      horizonEnd={data?.today ? resolveHorizonEnd(data.today, horizonDate) : undefined}
      horizonMin={data?.today ? toIso(toTime(data.today) + DAY) : undefined}
      horizonMax={data?.today ? horizonEnd(data.today, HORIZON_MAX_MONTHS) : undefined}
      onHorizonEnd={setHorizonDate} loading={loading && !!data} error={error}
      extraControls={journalOptions.length > 0 && (
        <MultiSelect options={journalOptions} selected={validJournals} onChange={setJournalSel}
          allLabel="Todos los diarios" unit={['diario', 'diarios']} title="Diarios de banco y efectivo" />
      )}>
      {loading && !data ? <div className="empty">Cargando…</div> : calc && (
        <section className="panel">
          <div className="card" style={{ gap: 10 }}>
            <div className="toggles">
              <Toggle checked={t.adj} onChange={() => setT({ adj: !t.adj })} label="Ajustes de periodo" color={C.ajuste} />
              <Toggle checked={t.cob} onChange={() => setT({ cob: !t.cob })} label="Cobros programados" color={C.cobro} />
              <Toggle checked={t.pag} onChange={() => setT({ pag: !t.pag })} label="Pagos programados" color={C.pago} />
              <Toggle checked={t.ret} onChange={() => setT({ ret: !t.ret })} label="Devolución de retenciones de garantía" color={C.ret} />
              <Toggle checked={t.est} onChange={() => setT({ est: !t.est })} label="Estimar cobro/pago de facturas pendientes no vencidas" color={C.estim} />
              <Toggle checked={t.cart} onChange={() => setT({ cart: !t.cart })} label="Incluir cuentas de cartera de inversión" color={C.accent} />
            </div>
            <div className="toggles">
              <Toggle radio checked={t.base === 'book'} onChange={() => setT({ base: 'book' })} label="Partir del saldo contable" color={C.ink} />
              <Toggle radio checked={t.base === 'statement'} onChange={() => setT({ base: 'statement' })} label="Partir del último estado de cuenta" color={C.ink} />
            </div>
            <div className="note">Cobros y pagos programados: pagos de Odoo con fecha igual o posterior a hoy (pagarés y confirming). Ajustes de periodo: los de Contabilidad › Previsión de Tesorería de Odoo y los asientos recurrentes. La estimación reparte el importe pendiente no vencido de facturas (sin las retenciones de garantía) a partes iguales en los días laborables de los próximos 60 días. Retenciones: las de clientes se cobran en la Fecha Fin de Garantía del proyecto y las de proveedores se pagan un año después de la factura; si la fecha ya pasó, se sitúan hoy como vencidas.</div>
          </div>

          {calc.T.neg ? (
            <div className="alert bad">{Icon.warn}<span>La tesorería {calc.title} pasa a negativo el <b>{fD(calc.T.neg)}</b>, dentro de {calc.daysToNeg} días. El saldo mínimo es {e0(calc.T.min)} el {fD(calc.T.minD)}.</span></div>
          ) : (
            <div className="alert ok">{Icon.ok}<span>La tesorería {calc.title} se mantiene en positivo hasta el {fD(calc.end)}. El saldo mínimo es {e0(calc.T.min)} el {fD(calc.T.minD)}.</span></div>
          )}

          <div className="grid k4">
            <div className="card kpi" style={{ borderTop: `4px solid ${C.accent}` }}><div className="lbl">Saldo de partida <SaberMas id="p_partida" /></div><div className="val">{t.base === 'book'
              ? <Drill spec={{ t: 'treasury', j: calc.journals.map((j) => j.id), c: data?.selected_company_ids ?? [], l: `Saldo contable de partida · ${calc.journals.length} diarios` }}>{e0(calc.T.ini)}</Drill>
              : e0(calc.T.ini)}</div><div className="sub">{calc.journals.length} diarios · {t.base === 'statement' ? 'último estado de cuenta' : 'saldo contable'}</div></div>
            <div className="card kpi" style={{ borderTop: `4px solid ${calc.T.fin < 0 ? C.neg : C.pos}` }}><div className="lbl">Saldo previsto al final <SaberMas id="p_final" /></div><div className="val"><span className={calc.T.fin < 0 ? 'neg' : ''}>{e0(calc.T.fin)}</span></div><div className="sub">a {fD(calc.end)}</div></div>
            <div className="card kpi" style={{ borderTop: `4px solid ${calc.T.min < 0 ? C.neg : C.warn}` }}><div className="lbl">Saldo mínimo <SaberMas id="p_minimo" /></div><div className="val"><span className={calc.T.min < 0 ? 'neg' : ''}>{e0(calc.T.min)}</span></div><div className="sub">el {fD(calc.T.minD)}</div></div>
            <div className="card kpi" style={{ borderTop: `4px solid ${C.cG}` }}><div className="lbl">Flujo neto del periodo <SaberMas id="p_flujo" /></div><div className="val"><span className={calc.T.fin - calc.T.ini < 0 ? 'neg' : ''}>{e0(calc.T.fin - calc.T.ini)}</span></div><div className="sub">{calc.movs.length} movimientos previstos</div></div>
          </div>

          <div className="grid k2">
            <div className="card"><h2><span className="ic" style={{ background: 'var(--accent-soft)', color: C.accent }}>▤</span>De hoy al final del horizonte <small>cascada del saldo · pulsa una barra para ver sus apuntes</small><SaberMas id="p_cascada" /></h2><ChartCanvas config={calc.water} /></div>
            <div className="card">
              <h2><span className="ic" style={{ background: 'var(--accent-soft)', color: C.accent }}>▦</span>Calendario de movimientos <small>neto diario · próximos 12 meses</small><SaberMas id="p_calendario" /></h2>
              <div className="heat">
                <div className="months">{calc.monthLabels.map((m, i) => <span key={i}>{m}</span>)}</div>
                <div className="body">
                  <div className="days"><span>L</span><span /><span>X</span><span /><span>V</span><span /><span>D</span></div>
                  <div className="cells">
                    {calc.nets.map(({ d, v }) => {
                      const ms = calc.byDay.get(d) ?? [];
                      const dow = DOW[new Date(toTime(d)).getUTCDay()];
                      const title = v == null ? undefined : [`${dow} ${fD(d)} · neto ${e0(v)}`, ...ms.slice(0, 6).map((m) => `${ORIGIN_LABEL[m.origin]} · ${m.concept.split(' · ')[0]} ${compact(m.amount)}`), ...(ms.length > 6 ? [`+${ms.length - 6} más`] : [])].join('\n');
                      return <i key={d} className={v == null ? 'x' : ''} style={{ background: heatColor(v, calc.mxAbs) }} title={title} />;
                    })}
                  </div>
                </div>
                <div className="scale">Pagos <i style={{ background: rgba(C.pago, 1) }} /><i style={{ background: rgba(C.pago, 0.45) }} /><i style={{ background: 'var(--surface-2)' }} /><i style={{ background: rgba(C.cobro, 0.45) }} /><i style={{ background: rgba(C.cobro, 1) }} /> Cobros <span style={{ marginLeft: 10 }}>· pasa el ratón para ver el detalle</span></div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="afhead">
              <h2><span className="ic" style={{ background: 'var(--accent-soft)', color: C.accent }}>⟋</span>Saldo previsto de tesorería <small>diario</small><SaberMas id="p_saldo_diario" /></h2>
              <div className="subtabs" role="tablist" aria-label="Mostrar el saldo">
                <button type="button" aria-pressed={lineBy === 'total'} onClick={() => setLineBy('total')}>Total</button>
                <button type="button" aria-pressed={lineBy === 'journal'} onClick={() => setLineBy('journal')}>Por diario</button>
              </div>
            </div>
            <div className="legend">{calc.lineLegend.map((l) => <span key={l.label} className="ln" style={{ '--c': l.color } as CSSProperties}>{l.label}</span>)}</div>
            <ChartCanvas config={calc.line} className="chart tall" />
          </div>

          <div className="card">
            <h2>Entradas y salidas por mes<SaberMas id="p_mes" /></h2>
            <div className="legend">
              <span style={{ '--c': C.cobro } as CSSProperties}>Cobros</span><span style={{ '--c': C.pago } as CSSProperties}>Pagos</span>
              <span style={{ '--c': C.ajuste } as CSSProperties}>Ajustes de periodo</span><span style={{ '--c': C.ret } as CSSProperties}>Retenciones</span><span style={{ '--c': C.estim } as CSSProperties}>Estimación</span>
              <span className="ln" style={{ '--c': C.ink } as CSSProperties}>Saldo a fin de mes</span>
            </div>
            <ChartCanvas config={calc.mes} />
          </div>

          <div className="grid k2">
            <div className="card">
              <h2>Resumen mensual<SaberMas id="p_resumen" /></h2>
              <Tbl name="Resumen mensual" className="tbl scroll">
                <table>
                  <thead><tr><th>Mes</th><th className="n">Saldo inicial</th><th className="n">Cobros</th><th className="n">Pagos</th><th className="n">Ajustes</th>{t.ret && <th className="n">Retenciones</th>}{t.est && <th className="n">Estimación</th>}<th className="n">Saldo final</th></tr></thead>
                  <tbody>
                    {calc.rows.map((r) => (
                      <tr key={r.k}>
                        <td><b>{fM(r.k)}</b></td>
                        <td className={`n ${r.si < 0 ? 'neg' : ''}`}>{e0(r.si)}</td>
                        <td className="n pos">{e0(r.cobro)}</td><td className="n">{e0(r.pago)}</td><td className="n">{e0(r.ajuste)}</td>
                        {t.ret && <td className="n">{e0(r.ret)}</td>}
                        {t.est && <td className="n">{e0(r.estim)}</td>}
                        <td className={`n ${r.sf < 0 ? 'neg' : ''}`}><b>{e0(r.sf)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Tbl>
            </div>
            <div className="card">
              <h2>Próximos movimientos <small>30 días</small><SaberMas id="p_proximos" /></h2>
              <Tbl name="Próximos movimientos" className="tbl scroll">
                <table>
                  <thead><tr><th>Fecha</th><th>Tipo</th><th>Diario</th><th className="n">Importe</th><th className="n">Saldo</th><th>Concepto</th></tr></thead>
                  <tbody>
                    {calc.prox.length === 0 && <tr><td colSpan={6} className="muted">Sin movimientos en los próximos 30 días.</td></tr>}
                    {calc.prox.map((m, i) => (
                      <tr key={i}>
                        <td>{fD(m.date)}</td><td><span className={`chip ${m.origin}`}>{ORIGIN_LABEL[m.origin]}</span></td>
                        <td className="muted">{m.journal}</td>
                        <td className={`n ${m.amount < 0 ? 'neg' : ''}`}>{e2(m.amount)}</td>
                        <td className={`n ${m.acc < 0 ? 'neg' : ''}`}>{e0(m.acc)}</td>
                        <td>{m.concept}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Tbl>
            </div>
          </div>

          <div className="card" id="retenciones" style={{ scrollMarginTop: 80, borderTop: `4px solid ${C.ret}` }}>
            <h2><span className="ic" style={{ background: 'var(--ret-bg)', color: C.ret }}>⧗</span>Retenciones de garantía <small>no son deuda: se devuelven en su fecha prevista</small><SaberMas id="p_retenciones" /></h2>
            <div className="grid k3">
              <div className="kpi"><div className="lbl">Retenciones sin fecha de devolución</div><div className="val" style={{ color: C.ret }}>{e2(calc.sumRet(calc.retUndated, 'customers'))}</div><div className="sub">{calc.retUndated.length} {calc.retUndated.length === 1 ? 'factura' : 'facturas'} de clientes cuyo proyecto aún no tiene Fecha Fin de Garantía · no se colocan en ninguna fecha</div></div>
              <div className="kpi"><div className="lbl">Cobros previstos por retenciones</div><div className="val pos">{e2(calc.sumRet(calc.retIn, 'customers'))}</div><div className="sub">clientes, hasta {fD(calc.end)}{t.ret ? '' : ' · desactivado en la previsión'}</div></div>
              <div className="kpi"><div className="lbl">Pagos previstos por retenciones</div><div className="val neg">{e2(-calc.sumRet(calc.retIn, 'suppliers'))}</div><div className="sub">proveedores, hasta {fD(calc.end)}{t.ret ? '' : ' · desactivado en la previsión'}</div></div>
            </div>
            <div className="grid k2">
              <div>
                <h3 className="note" style={{ margin: '4px 0 6px', fontWeight: 800 }}>Retenciones sin fecha de devolución</h3>
                <Tbl name="Retenciones sin fecha de devolución" className="tbl scroll" style={{ maxHeight: 320 }}>
                  <table>
                    <thead><tr><th>Proyecto</th><th>Cliente</th><th>Factura</th><th>Fecha factura</th><th className="n">Importe retenido</th><th>Devolución</th></tr></thead>
                    <tbody>
                      {calc.retUndated.length === 0 && <tr><td colSpan={6} className="muted">Todas las retenciones de clientes tienen fecha prevista.</td></tr>}
                      {calc.retUndated.map((r) => (
                        <tr key={r.move_id}>
                          <td>{companies.length > 1 && r.company_id ? <><span className="ctag" style={tagStyle(r.company_id)}>{shortOf(r.company_id)}</span> </> : null}{r.project || '—'}</td>
                          <td>{r.partner}</td><td>{r.invoice}</td><td>{fD(r.invoice_date)}</td>
                          <td className="n">{e2(r.amount)}</td><td><span className="chip ret-o">pendiente</span></td>
                        </tr>
                      ))}
                    </tbody>
                    {calc.retUndated.length > 0 && <tfoot><tr><td colSpan={4}><b>Total</b></td><td className="n"><b>{e2(calc.sumRet(calc.retUndated, 'customers'))}</b></td><td /></tr></tfoot>}
                  </table>
                </Tbl>
              </div>
              <div>
                <h3 className="note" style={{ margin: '4px 0 6px', fontWeight: 800 }}>Retenciones con fecha prevista</h3>
                <Tbl name="Retenciones con fecha prevista" className="tbl scroll" style={{ maxHeight: 320 }}>
                  <table>
                    <thead><tr><th>Fecha prevista</th><th>Tipo</th><th>Proyecto</th><th>Cliente / proveedor</th><th>Factura</th><th className="n">Importe</th></tr></thead>
                    <tbody>
                      {calc.retDated.length === 0 && <tr><td colSpan={6} className="muted">Sin retenciones con fecha prevista.</td></tr>}
                      {calc.retDated.map((r) => (
                        <tr key={r.move_id} className={r.return_date! > calc.end ? 'muted' : ''}>
                          <td>{fD(r.return_date)}{r.overdue && <> <span className="chip ret-o">vencida</span></>}</td>
                          <td><span className="chip ret">{r.kind === 'customers' ? 'Cobro retención' : 'Pago retención'}</span></td>
                          <td>{r.project || '—'}</td><td>{r.partner}</td><td>{r.invoice}</td>
                          <td className={`n ${r.kind === 'suppliers' ? 'neg' : ''}`}>{e2(r.kind === 'customers' ? r.amount : -r.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Tbl>
              </div>
            </div>
          </div>

          <div className="card" id="ajustes-periodo" style={{ scrollMarginTop: 80 }}>
            <h2>Ajustes de periodo <small>Previsión de Tesorería de Odoo y asientos recurrentes</small><SaberMas id="p_ajustes" /></h2>
            <Tbl name="Ajustes de periodo" className="tbl scroll">
              <table>
                <thead><tr><th>Compañía</th><th>Descripción</th><th>Diario</th><th>Inicio</th><th>Fin</th><th className="n">Importe</th><th className="n">Cada</th><th>Próximo cargo</th></tr></thead>
                <tbody>
                  {(data?.adjustments ?? []).length === 0 && <tr><td colSpan={8} className="muted">No hay ajustes de periodo vigentes.</td></tr>}
                  {(data?.adjustments ?? []).slice().sort((a, b) => a.amount - b.amount).map((a) => (
                    <tr key={`${a.source ?? 'recurring'}-${a.id}`}>
                      <td><span className="ctag" style={tagStyle(a.company_id)}>{shortOf(a.company_id)}</span></td>
                      <td><b>{a.name}</b>{a.source === 'recurring' && <span className="muted"> · asiento recurrente</span>}</td><td>{a.journal || '—'}</td><td>{fD(a.start)}</td><td>{a.until ? fD(a.until) : 'Sin fin'}</td>
                      <td className={`n ${a.amount < 0 ? 'neg' : 'pos'}`}>{e2(a.amount)}</td>
                      <td className="n">{a.months ? `${a.months} ${a.months > 1 ? 'meses' : 'mes'}` : 'Una vez'}{a.only_business_days ? ' · laborables' : ''}</td>
                      <td>{a.next_date ? fD(a.next_date) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Tbl>
          </div>
        </section>
      )}
    </Shell>
  );
}
