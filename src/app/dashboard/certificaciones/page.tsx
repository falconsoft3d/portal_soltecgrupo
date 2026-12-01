'use client';

import Link from 'next/link';
import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import ExcelJS from 'exceljs';
import {
  apiCertifications,
  apiCertificationLines,
  apiCertifyCertification,
  apiCreateCertification,
  apiDeleteCertification,
  apiLoadCertification,
  apiProjectBudgets,
  apiProjects,
  apiResetDraftCertification,
  apiUpdateCertificationAdjustment,
  apiUpdateCertificationLine,
  apiValidateCertification,
  CertificationItem,
  CertificationLineItem,
  LaborResourceHours,
  PortalProject,
  ProjectBudgetItem,
} from '@/lib/api';
import { getToken } from '@/lib/auth';
import { downloadXlsx } from '../components/cuadro/xlsx';

function formatCurrency(value: number): string {
  const sign = value < 0 ? '-' : '';
  const [intPart, decPart] = Math.abs(value || 0).toFixed(2).split('.');
  const intFormatted = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${intFormatted},${decPart} €`;
}

function formatQty(value: number): string {
  return (value || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function ratioValue(quantity: number, hours: number): number | null {
  if (!hours) return null;
  return quantity / hours;
}

function formatRatio(quantity: number, hours: number): string {
  const v = ratioValue(quantity, hours);
  return v === null ? '—' : formatQty(v);
}

function currencyRatioValue(amount: number, hours: number): number | null {
  if (!hours) return null;
  return amount / hours;
}

function formatCurrencyRatio(amount: number, hours: number): string {
  const v = currencyRatioValue(amount, hours);
  return v === null ? '—' : formatCurrency(v);
}

function projectedQtyValue(periodHours: number, budgetQty: number, hoursPresup: number): number | null {
  if (!hoursPresup) return null;
  return (budgetQty / hoursPresup) * periodHours;
}

function formatProjectedQty(periodHours: number, budgetQty: number, hoursPresup: number): string {
  const v = projectedQtyValue(periodHours, budgetQty, hoursPresup);
  return v === null ? '—' : formatQty(v);
}

function projectedAmountValue(periodHours: number, budgetQty: number, hoursPresup: number, price: number): number {
  if (!hoursPresup) return 0;
  return (budgetQty / hoursPresup) * periodHours * price;
}

function formatProjectedAmount(periodHours: number, budgetQty: number, hoursPresup: number, price: number): string {
  if (!hoursPresup) return '—';
  return formatCurrency(projectedAmountValue(periodHours, budgetQty, hoursPresup, price));
}

function progressPercentValue(periodHours: number, budgetQty: number, hoursPresup: number): number | null {
  if (!hoursPresup || !budgetQty) return null;
  const udT = (budgetQty / hoursPresup) * periodHours;
  return (udT / budgetQty) * 100;
}

function formatProgressPercent(periodHours: number, budgetQty: number, hoursPresup: number): string {
  const v = progressPercentValue(periodHours, budgetQty, hoursPresup);
  return v === null ? '—' : `${Math.round(v)}%`;
}

function realProgressPercentValue(periodQty: number, budgetQty: number): number | null {
  if (!budgetQty) return null;
  return (periodQty / budgetQty) * 100;
}

function formatRealProgressPercent(periodQty: number, budgetQty: number): string {
  const v = realProgressPercentValue(periodQty, budgetQty);
  return v === null ? '—' : `${Math.round(v)}%`;
}

function deviationPercentValue(realQty: number, periodHours: number, budgetQty: number, hoursPresup: number): number | null {
  if (!hoursPresup) return null;
  const udT = (budgetQty / hoursPresup) * periodHours;
  if (!udT) return null;
  return ((realQty - udT) / udT) * 100;
}

function formatDeviationPercent(realQty: number, periodHours: number, budgetQty: number, hoursPresup: number): string {
  const v = deviationPercentValue(realQty, periodHours, budgetQty, hoursPresup);
  return v === null ? '—' : `${formatQty(v)}%`;
}

function aggregateDeviationPercentValue(realTotal: number, teoricalTotal: number): number | null {
  if (!teoricalTotal) return null;
  return ((realTotal - teoricalTotal) / teoricalTotal) * 100;
}

function formatAggregateDeviationPercent(realTotal: number, teoricalTotal: number): string {
  const v = aggregateDeviationPercentValue(realTotal, teoricalTotal);
  return v === null ? '—' : `${formatQty(v)}%`;
}

type ExportCellType = 'text' | 'qty' | 'currency' | 'percent';

interface ExportColumnDef {
  header: string;
  type: ExportCellType;
  yellow?: boolean;
  borderRight?: boolean;
  borderLeft?: boolean;
}

const EXPORT_COLUMNS: ExportColumnDef[] = [
  { header: 'Capítulo / Partida', type: 'text' },
  { header: 'H Presup.', type: 'qty' },
  { header: 'UD/H', type: 'qty' },
  { header: 'Eur/H', type: 'currency' },
  { header: 'Cant. Presup.', type: 'qty' },
  { header: 'Precio', type: 'currency' },
  { header: 'Imp. Presup.', type: 'currency', borderRight: true },
  { header: 'H Ant.', type: 'qty' },
  { header: 'UD T.', type: 'qty', yellow: true },
  { header: 'Eur T.', type: 'currency', yellow: true },
  { header: 'Avance T.', type: 'percent', yellow: true },
  { header: 'Cant. Ant.', type: 'qty' },
  { header: 'Imp. Ant.', type: 'currency' },
  { header: 'Avance R.', type: 'percent' },
  { header: 'Desvío.', type: 'percent' },
  { header: 'H Ori.', type: 'qty', borderLeft: true },
  { header: 'UD T.', type: 'qty', yellow: true },
  { header: 'Eur T.', type: 'currency', yellow: true },
  { header: 'Avance T.', type: 'percent', yellow: true },
  { header: 'Cant. Ori.', type: 'qty' },
  { header: 'Imp. Ori.', type: 'currency' },
  { header: 'Avance R.', type: 'percent' },
  { header: 'Desvío.', type: 'percent' },
  { header: 'H Act.', type: 'qty', borderLeft: true },
  { header: 'UD T.', type: 'qty', yellow: true },
  { header: 'Eur T.', type: 'currency', yellow: true },
  { header: 'Avance T.', type: 'percent', yellow: true },
  { header: 'Cant. Act.', type: 'qty' },
  { header: 'Imp. Act.', type: 'currency' },
  { header: 'Avance R.', type: 'percent' },
  { header: 'Desvío.', type: 'percent' },
];

const EXPORT_COL = {
  LABEL: 0,
  H_PRESUP: 1,
  UD_H: 2,
  EUR_H: 3,
  CANT_PRESUP: 4,
  PRECIO: 5,
  IMP_PRESUP: 6,
  H_ANT: 7,
  UDT_ANT: 8,
  EURT_ANT: 9,
  AVANCET_ANT: 10,
  CANT_ANT: 11,
  IMP_ANT: 12,
  AVANCER_ANT: 13,
  DESVIO_ANT: 14,
  H_ORI: 15,
  UDT_ORI: 16,
  EURT_ORI: 17,
  AVANCET_ORI: 18,
  CANT_ORI: 19,
  IMP_ORI: 20,
  AVANCER_ORI: 21,
  DESVIO_ORI: 22,
  H_ACT: 23,
  UDT_ACT: 24,
  EURT_ACT: 25,
  AVANCET_ACT: 26,
  CANT_ACT: 27,
  IMP_ACT: 28,
  AVANCER_ACT: 29,
  DESVIO_ACT: 30,
} as const;

const EXPORT_FILL_YELLOW: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEFCE8' } };
const EXPORT_FILL_HEADER: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
const EXPORT_FILL_TOTALS: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
const EXPORT_FILL_CHAPTER_QTY: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } };
const EXPORT_FILL_CHAPTER: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9FAFB' } };
const EXPORT_FILL_LABOR: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F9FF' } };
const EXPORT_BORDER_COLOR = { argb: 'FFCBD5E1' };

function newExportRowValues(): (number | string | null)[] {
  return new Array(EXPORT_COLUMNS.length).fill(null);
}

function setExportCell(
  row: ExcelJS.Row,
  colIndex: number,
  value: number | string | null,
  fillOverride?: ExcelJS.Fill,
) {
  const def = EXPORT_COLUMNS[colIndex];
  const cell = row.getCell(colIndex + 1);
  if (def.type === 'text') {
    if (value !== null) cell.value = value;
  } else {
    if (value !== null) cell.value = value as number;
    cell.numFmt = def.type === 'currency' ? '#,##0.00" €"' : def.type === 'percent' ? '0.00"%"' : '#,##0.00';
    cell.alignment = { horizontal: 'right' };
  }
  const fill = fillOverride ?? (def.yellow ? EXPORT_FILL_YELLOW : undefined);
  if (fill) cell.fill = fill;
  if (def.borderRight) {
    cell.border = { ...cell.border, right: { style: 'medium', color: EXPORT_BORDER_COLOR } };
  }
  if (def.borderLeft) {
    cell.border = { ...cell.border, left: { style: 'medium', color: EXPORT_BORDER_COLOR } };
  }
}

function formatStageDate(value: string | false): string {
  if (!value) return '—';
  const [year, month, day] = value.split('-');
  return year && month && day ? `${day}/${month}/${year}` : value;
}

const STAGE_STATE_LABELS: Record<string, string> = {
  draft: 'Pendiente',
  process: 'Actual',
  approved: 'Aprobada',
  cancel: 'Cancelada',
};

function stageStateBadge(state: string): string {
  if (state === 'approved') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (state === 'process') return 'bg-sky-50 text-sky-700 border-sky-200';
  if (state === 'cancel') return 'bg-rose-50 text-rose-700 border-rose-200';
  return 'bg-gray-50 text-gray-700 border-gray-200';
}

function errorToText(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim()) return value;
  if (value && typeof value === 'object') {
    const maybeError = value as { message?: unknown };
    if (typeof maybeError.message === 'string' && maybeError.message.trim()) return maybeError.message;
  }
  return fallback;
}

interface ChapterNode {
  key: string;
  name: string;
  children: ChapterNode[];
  lines: CertificationLineItem[];
  subtotal: number;
  impPresupTotal: number;
  eurTAntTotal: number;
  impAntTotal: number;
  eurTOriTotal: number;
  impOriTotal: number;
  eurTActTotal: number;
  impActTotal: number;
  hasQuantity: boolean;
}

function buildChapterTree(lines: CertificationLineItem[]): ChapterNode[] {
  const roots: ChapterNode[] = [];

  for (const line of lines) {
    const path = line.chapter_path && line.chapter_path.length ? line.chapter_path : [line.chapter || 'Sin capítulo'];
    let siblings = roots;
    let node: ChapterNode | undefined;
    let keyPrefix = '';
    for (const name of path) {
      keyPrefix = `${keyPrefix}/${name}`;
      node = siblings.find((n) => n.key === keyPrefix);
      if (!node) {
        node = {
          key: keyPrefix,
          name,
          children: [],
          lines: [],
          subtotal: 0,
          impPresupTotal: 0,
          eurTAntTotal: 0,
          impAntTotal: 0,
          eurTOriTotal: 0,
          impOriTotal: 0,
          eurTActTotal: 0,
          impActTotal: 0,
          hasQuantity: false,
        };
        siblings.push(node);
      }
      siblings = node.children;
    }
    if (node) node.lines.push(line);
  }

  function computeSubtotal(node: ChapterNode): number {
    let impActTotal = node.lines.reduce((s, l) => s + (l.amount_certif || 0), 0);
    let impPresupTotal = node.lines.reduce((s, l) => s + (l.amount_budget || 0), 0);
    let impAntTotal = node.lines.reduce((s, l) => s + (l.imp_ant || 0), 0);
    let impOriTotal = node.lines.reduce((s, l) => s + (l.imp_orig || 0), 0);
    let eurTAntTotal = node.lines.reduce(
      (s, l) => s + projectedAmountValue(l.hours_ant, l.budget_qty, l.hours_presup, l.sale_price),
      0,
    );
    let eurTOriTotal = node.lines.reduce(
      (s, l) => s + projectedAmountValue(l.hours_ori, l.budget_qty, l.hours_presup, l.sale_price),
      0,
    );
    let eurTActTotal = node.lines.reduce(
      (s, l) => s + projectedAmountValue(l.hours_act, l.budget_qty, l.hours_presup, l.sale_price),
      0,
    );
    let hasQuantity = node.lines.some((l) => (l.quantity_to_cert || 0) > 0);
    for (const child of node.children) {
      computeSubtotal(child);
      impActTotal += child.impActTotal;
      impPresupTotal += child.impPresupTotal;
      impAntTotal += child.impAntTotal;
      impOriTotal += child.impOriTotal;
      eurTAntTotal += child.eurTAntTotal;
      eurTOriTotal += child.eurTOriTotal;
      eurTActTotal += child.eurTActTotal;
      hasQuantity = hasQuantity || child.hasQuantity;
    }
    node.impActTotal = impActTotal;
    node.impPresupTotal = impPresupTotal;
    node.impAntTotal = impAntTotal;
    node.impOriTotal = impOriTotal;
    node.eurTAntTotal = eurTAntTotal;
    node.eurTOriTotal = eurTOriTotal;
    node.eurTActTotal = eurTActTotal;
    node.subtotal = impActTotal;
    node.hasQuantity = hasQuantity;
    return impActTotal;
  }
  roots.forEach(computeSubtotal);

  return roots;
}

function collectChapterKeys(nodes: ChapterNode[]): string[] {
  let keys: string[] = [];
  for (const node of nodes) {
    keys.push(node.key);
    keys = keys.concat(collectChapterKeys(node.children));
  }
  return keys;
}

const STATE_LABELS: Record<string, string> = {
  draft: 'Borrador',
  loaded: 'Cargado',
  ready: 'Validado',
  done: 'Certificado',
  cancelled: 'Cancelado',
};

function stateBadge(state: string): string {
  if (state === 'done') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (state === 'ready') return 'bg-sky-50 text-sky-700 border-sky-200';
  if (state === 'loaded') return 'bg-amber-50 text-amber-700 border-amber-200';
  if (state === 'cancelled') return 'bg-rose-50 text-rose-700 border-rose-200';
  return 'bg-gray-50 text-gray-700 border-gray-200';
}

type ColumnBlock = 'ant' | 'ori' | 'act';

const COLUMN_BLOCKS: { key: ColumnBlock; label: string }[] = [
  { key: 'ant', label: 'Anterior' },
  { key: 'ori', label: 'Origen' },
  { key: 'act', label: 'Actual' },
];

const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function formatCertDate(value: string | false): string {
  if (!value) return '—';
  const [y, m, d] = value.split('-');
  return `${d}/${m}/${y}`;
}

/** Variación en % entre dos importes (null si no hay base). */
function pctChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function DeltaBadge({ current, previous, label }: { current: number; previous: number; label: string }) {
  const pct = pctChange(current, previous);
  if (pct === null) return <span className="text-xs text-gray-400">sin datos {label}</span>;
  const up = pct >= 0;
  return (
    <span className={`text-xs font-semibold ${up ? 'text-emerald-700' : 'text-rose-600'}`}>
      {up ? '▲' : '▼'} {Math.abs(pct).toLocaleString('es-ES', { maximumFractionDigits: 1 })} % {label}
    </span>
  );
}

/** Suma de lo certificado (estado Certificado) con fecha de certificación entre from y to (AAAA-MM-DD, incluidos). */
function certifiedBetween(items: CertificationItem[], from: string, to: string): number {
  return items.reduce((sum, c) => (c.state === 'done' && c.certification_date && c.certification_date >= from && c.certification_date <= to ? sum + c.total_certif : sum), 0);
}

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const lastDayOfMonth = (y: number, m0: number) => new Date(y, m0 + 1, 0).getDate();

export default function CertificacionesPage() {
  const [certifications, setCertifications] = useState<CertificationItem[]>([]);
  const [projects, setProjects] = useState<PortalProject[]>([]);
  const [budgets, setBudgets] = useState<ProjectBudgetItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<number | ''>('');
  const [selectedBudgetId, setSelectedBudgetId] = useState<number | ''>('');
  const [projSearchQ, setProjSearchQ] = useState('');
  const [projDropOpen, setProjDropOpen] = useState(false);
  const [budgetSearchQ, setBudgetSearchQ] = useState('');
  const [budgetDropOpen, setBudgetDropOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [openCertification, setOpenCertification] = useState<CertificationItem | null>(null);
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());
  const [lines, setLines] = useState<CertificationLineItem[]>([]);
  const [isLoadingLines, setIsLoadingLines] = useState(false);
  const [savingLineId, setSavingLineId] = useState<number | null>(null);
  const [isSavingAdjustment, setIsSavingAdjustment] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isCertifying, setIsCertifying] = useState(false);
  const [isResettingDraft, setIsResettingDraft] = useState(false);
  const [isLoadingCertLines, setIsLoadingCertLines] = useState(false);
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(new Set());
  const [onlyHoursAct, setOnlyHoursAct] = useState(false);
  const [hideTheory, setHideTheory] = useState(false);
  const [showLabor, setShowLabor] = useState(true);
  const [visibleBlocks, setVisibleBlocks] = useState<Record<ColumnBlock, boolean>>({ ant: true, ori: true, act: true });
  const anyBlockHidden = !visibleBlocks.ant || !visibleBlocks.ori || !visibleBlocks.act;
  const nameWrapClass = anyBlockHidden ? 'whitespace-nowrap' : 'whitespace-normal';
  const [isExporting, setIsExporting] = useState(false);

  const filteredLines = useMemo(
    () => (onlyHoursAct ? lines.filter((l) => l.hours_act > 0) : lines),
    [lines, onlyHoursAct],
  );
  const groupedLines = useMemo(() => buildChapterTree(filteredLines), [filteredLines]);

  const hoursTotals = useMemo(
    () =>
      filteredLines.reduce(
        (acc, l) => ({
          hours_presup: acc.hours_presup + (l.hours_presup || 0),
          hours_ant: acc.hours_ant + (l.hours_ant || 0),
          hours_ori: acc.hours_ori + (l.hours_ori || 0),
          hours_act: acc.hours_act + (l.hours_act || 0),
        }),
        { hours_presup: 0, hours_ant: 0, hours_ori: 0, hours_act: 0 },
      ),
    [filteredLines],
  );

  const amountTotals = useMemo(
    () =>
      groupedLines.reduce(
        (acc, node) => ({
          impPresupTotal: acc.impPresupTotal + node.impPresupTotal,
          eurTAntTotal: acc.eurTAntTotal + node.eurTAntTotal,
          impAntTotal: acc.impAntTotal + node.impAntTotal,
          eurTOriTotal: acc.eurTOriTotal + node.eurTOriTotal,
          impOriTotal: acc.impOriTotal + node.impOriTotal,
          eurTActTotal: acc.eurTActTotal + node.eurTActTotal,
          impActTotal: acc.impActTotal + node.impActTotal,
        }),
        {
          impPresupTotal: 0,
          eurTAntTotal: 0,
          impAntTotal: 0,
          eurTOriTotal: 0,
          impOriTotal: 0,
          eurTActTotal: 0,
          impActTotal: 0,
        },
      ),
    [groupedLines],
  );

  const allChapterKeys = useMemo(() => collectChapterKeys(groupedLines), [groupedLines]);
  const allChaptersExpanded = allChapterKeys.length > 0 && allChapterKeys.every((key) => expandedChapters.has(key));

  function toggleExpandAll() {
    setExpandedChapters(allChaptersExpanded ? new Set() : new Set(allChapterKeys));
  }

  function toggleChapter(chapter: string) {
    setExpandedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(chapter)) next.delete(chapter);
      else next.add(chapter);
      return next;
    });
  }

  function countLines(node: ChapterNode): number {
    return node.lines.length + node.children.reduce((s, c) => s + countLines(c), 0);
  }

  async function handleExportExcel() {
    setIsExporting(true);
    try {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Certificación');
      sheet.columns = EXPORT_COLUMNS.map((def, i) => ({
        width: i === EXPORT_COL.LABEL ? 42 : 12,
      }));

      const totalsValues = newExportRowValues();
      totalsValues[EXPORT_COL.LABEL] = `Total horas (${filteredLines.length} partidas)`;
      totalsValues[EXPORT_COL.H_PRESUP] = hoursTotals.hours_presup;
      totalsValues[EXPORT_COL.IMP_PRESUP] = amountTotals.impPresupTotal;
      totalsValues[EXPORT_COL.H_ANT] = hoursTotals.hours_ant;
      totalsValues[EXPORT_COL.EURT_ANT] = amountTotals.eurTAntTotal;
      totalsValues[EXPORT_COL.IMP_ANT] = amountTotals.impAntTotal;
      totalsValues[EXPORT_COL.DESVIO_ANT] = aggregateDeviationPercentValue(
        amountTotals.impAntTotal,
        amountTotals.eurTAntTotal,
      );
      totalsValues[EXPORT_COL.H_ORI] = hoursTotals.hours_ori;
      totalsValues[EXPORT_COL.EURT_ORI] = amountTotals.eurTOriTotal;
      totalsValues[EXPORT_COL.IMP_ORI] = amountTotals.impOriTotal;
      totalsValues[EXPORT_COL.DESVIO_ORI] = aggregateDeviationPercentValue(
        amountTotals.impOriTotal,
        amountTotals.eurTOriTotal,
      );
      totalsValues[EXPORT_COL.H_ACT] = hoursTotals.hours_act;
      totalsValues[EXPORT_COL.EURT_ACT] = amountTotals.eurTActTotal;
      totalsValues[EXPORT_COL.IMP_ACT] = amountTotals.impActTotal;
      totalsValues[EXPORT_COL.DESVIO_ACT] = aggregateDeviationPercentValue(
        amountTotals.impActTotal,
        amountTotals.eurTActTotal,
      );
      const totalsRow = sheet.addRow([]);
      totalsValues.forEach((v, i) => setExportCell(totalsRow, i, v, EXPORT_FILL_TOTALS));
      totalsRow.font = { bold: true };
      totalsRow.getCell(EXPORT_COL.LABEL + 1).alignment = { horizontal: 'left' };

      const headerRow = sheet.addRow(EXPORT_COLUMNS.map((d) => d.header));
      headerRow.eachCell((cell, colNumber) => {
        const def = EXPORT_COLUMNS[colNumber - 1];
        cell.font = { bold: true };
        cell.fill = def.yellow ? EXPORT_FILL_YELLOW : EXPORT_FILL_HEADER;
        cell.alignment = { horizontal: colNumber === EXPORT_COL.LABEL + 1 ? 'left' : 'right' };
        if (def.borderRight) cell.border = { ...cell.border, right: { style: 'medium', color: EXPORT_BORDER_COLOR } };
        if (def.borderLeft) cell.border = { ...cell.border, left: { style: 'medium', color: EXPORT_BORDER_COLOR } };
      });

      const writeLaborRow = (labor: LaborResourceHours, depth: number) => {
        const values = newExportRowValues();
        values[EXPORT_COL.LABEL] = `↳ ${labor.name}`;
        values[EXPORT_COL.H_PRESUP] = labor.hours_presup;
        values[EXPORT_COL.H_ANT] = labor.hours_ant;
        values[EXPORT_COL.H_ORI] = labor.hours_ori;
        values[EXPORT_COL.H_ACT] = labor.hours_act;
        const row = sheet.addRow([]);
        values.forEach((v, i) => setExportCell(row, i, v, EXPORT_FILL_LABOR));
        row.getCell(EXPORT_COL.LABEL + 1).font = { italic: true, size: 9 };
        row.getCell(EXPORT_COL.LABEL + 1).alignment = { indent: depth };
      };

      const writeLineRow = (line: CertificationLineItem, depth: number) => {
        const values = newExportRowValues();
        values[EXPORT_COL.LABEL] = line.concept;
        values[EXPORT_COL.H_PRESUP] = line.hours_presup;
        values[EXPORT_COL.UD_H] = ratioValue(line.budget_qty, line.hours_presup);
        values[EXPORT_COL.EUR_H] = currencyRatioValue(line.amount_budget, line.hours_presup);
        values[EXPORT_COL.CANT_PRESUP] = line.budget_qty;
        values[EXPORT_COL.PRECIO] = line.sale_price;
        values[EXPORT_COL.IMP_PRESUP] = line.amount_budget;
        values[EXPORT_COL.H_ANT] = line.hours_ant;
        values[EXPORT_COL.UDT_ANT] = projectedQtyValue(line.hours_ant, line.budget_qty, line.hours_presup);
        values[EXPORT_COL.EURT_ANT] = projectedAmountValue(
          line.hours_ant,
          line.budget_qty,
          line.hours_presup,
          line.sale_price,
        );
        values[EXPORT_COL.AVANCET_ANT] = progressPercentValue(line.hours_ant, line.budget_qty, line.hours_presup);
        values[EXPORT_COL.CANT_ANT] = line.qty_acc;
        values[EXPORT_COL.IMP_ANT] = line.imp_ant;
        values[EXPORT_COL.AVANCER_ANT] = realProgressPercentValue(line.qty_acc, line.budget_qty);
        values[EXPORT_COL.DESVIO_ANT] = deviationPercentValue(
          line.qty_acc,
          line.hours_ant,
          line.budget_qty,
          line.hours_presup,
        );
        values[EXPORT_COL.H_ORI] = line.hours_ori;
        values[EXPORT_COL.UDT_ORI] = projectedQtyValue(line.hours_ori, line.budget_qty, line.hours_presup);
        values[EXPORT_COL.EURT_ORI] = projectedAmountValue(
          line.hours_ori,
          line.budget_qty,
          line.hours_presup,
          line.sale_price,
        );
        values[EXPORT_COL.AVANCET_ORI] = progressPercentValue(line.hours_ori, line.budget_qty, line.hours_presup);
        values[EXPORT_COL.CANT_ORI] = line.quantity_to_cert_o;
        values[EXPORT_COL.IMP_ORI] = line.imp_orig;
        values[EXPORT_COL.AVANCER_ORI] = realProgressPercentValue(line.quantity_to_cert_o, line.budget_qty);
        values[EXPORT_COL.DESVIO_ORI] = deviationPercentValue(
          line.quantity_to_cert_o,
          line.hours_ori,
          line.budget_qty,
          line.hours_presup,
        );
        values[EXPORT_COL.H_ACT] = line.hours_act;
        values[EXPORT_COL.UDT_ACT] = projectedQtyValue(line.hours_act, line.budget_qty, line.hours_presup);
        values[EXPORT_COL.EURT_ACT] = projectedAmountValue(
          line.hours_act,
          line.budget_qty,
          line.hours_presup,
          line.sale_price,
        );
        values[EXPORT_COL.AVANCET_ACT] = progressPercentValue(line.hours_act, line.budget_qty, line.hours_presup);
        values[EXPORT_COL.CANT_ACT] = line.quantity_to_cert;
        values[EXPORT_COL.IMP_ACT] = line.amount_certif;
        values[EXPORT_COL.AVANCER_ACT] = realProgressPercentValue(line.quantity_to_cert, line.budget_qty);
        values[EXPORT_COL.DESVIO_ACT] = deviationPercentValue(
          line.quantity_to_cert,
          line.hours_act,
          line.budget_qty,
          line.hours_presup,
        );
        const row = sheet.addRow([]);
        values.forEach((v, i) => setExportCell(row, i, v));
        row.getCell(EXPORT_COL.LABEL + 1).alignment = { indent: depth };

        line.labor_resources.forEach((labor) => writeLaborRow(labor, depth + 1));
      };

      const writeChapterRow = (node: ChapterNode, depth: number) => {
        const fill = node.hasQuantity ? EXPORT_FILL_CHAPTER_QTY : EXPORT_FILL_CHAPTER;
        const values = newExportRowValues();
        values[EXPORT_COL.LABEL] = `${node.name} (${countLines(node)} partidas)`;
        values[EXPORT_COL.IMP_PRESUP] = node.impPresupTotal;
        values[EXPORT_COL.EURT_ANT] = node.eurTAntTotal;
        values[EXPORT_COL.IMP_ANT] = node.impAntTotal;
        values[EXPORT_COL.EURT_ORI] = node.eurTOriTotal;
        values[EXPORT_COL.IMP_ORI] = node.impOriTotal;
        values[EXPORT_COL.EURT_ACT] = node.eurTActTotal;
        values[EXPORT_COL.IMP_ACT] = node.impActTotal;
        const row = sheet.addRow([]);
        values.forEach((v, i) => setExportCell(row, i, v, fill));
        row.getCell(EXPORT_COL.LABEL + 1).font = { bold: true };
        row.getCell(EXPORT_COL.LABEL + 1).alignment = { indent: depth };

        node.children.forEach((child) => writeChapterRow(child, depth + 1));
        node.lines.forEach((line) => writeLineRow(line, depth + 1));
      };

      groupedLines.forEach((node) => writeChapterRow(node, 0));

      sheet.views = [{ state: 'frozen', ySplit: 2 }];

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${openCertification?.name || 'certificacion'}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  }

  function renderChapterNode(node: ChapterNode, depth: number) {
    const isOpen = onlyHoursAct || expandedChapters.has(node.key);
    const indent = 12 + depth * 20;
    const rowClass = node.hasQuantity
      ? 'bg-emerald-50 cursor-pointer hover:bg-emerald-100'
      : 'bg-gray-50 cursor-pointer hover:bg-gray-100';
    const nameClass = node.hasQuantity ? 'font-semibold text-emerald-700' : 'font-semibold text-gray-800';
    return (
      <React.Fragment key={node.key}>
        <tr onClick={() => toggleChapter(node.key)} className={rowClass}>
          <td className={`py-2 ${nameWrapClass} ${nameClass}`} style={{ paddingLeft: indent, paddingRight: 12 }}>
            <span className="inline-block w-4 text-gray-400">{isOpen ? '▼' : '▶'}</span>
            {node.name}
            <span className="ml-2 text-xs font-normal text-gray-400">({countLines(node)} partidas)</span>
          </td>
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          <td className="px-3 py-2 text-right font-semibold text-gray-900 border-r border-gray-300">{formatCurrency(node.impPresupTotal)}</td>
          {visibleBlocks.ant && (
          <>
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          {!hideTheory && (
          <>
          <td className="px-3 py-2 text-right text-gray-400 bg-yellow-50">—</td>
          <td className="px-3 py-2 text-right font-semibold text-gray-900 bg-yellow-50">{formatCurrency(node.eurTAntTotal)}</td>
          <td className="px-3 py-2 text-right text-gray-400 bg-yellow-50">—</td>
          </>
          )}
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          <td className="px-3 py-2 text-right font-semibold text-gray-900">{formatCurrency(node.impAntTotal)}</td>
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          </>
          )}
          {visibleBlocks.ori && (
          <>
          <td className="px-3 py-2 text-right text-gray-400 border-l border-gray-300">—</td>
          {!hideTheory && (
          <>
          <td className="px-3 py-2 text-right text-gray-400 bg-yellow-50">—</td>
          <td className="px-3 py-2 text-right font-semibold text-gray-900 bg-yellow-50">{formatCurrency(node.eurTOriTotal)}</td>
          <td className="px-3 py-2 text-right text-gray-400 bg-yellow-50">—</td>
          </>
          )}
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          <td className="px-3 py-2 text-right font-semibold text-gray-900">{formatCurrency(node.impOriTotal)}</td>
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          </>
          )}
          {visibleBlocks.act && (
          <>
          <td className="px-3 py-2 text-right text-gray-400 border-l border-gray-300">—</td>
          {!hideTheory && (
          <>
          <td className="px-3 py-2 text-right text-gray-400 bg-yellow-50">—</td>
          <td className="px-3 py-2 text-right font-semibold text-gray-900 bg-yellow-50">{formatCurrency(node.eurTActTotal)}</td>
          <td className="px-3 py-2 text-right text-gray-400 bg-yellow-50">—</td>
          </>
          )}
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          <td className="px-3 py-2 text-right font-semibold text-gray-900">{formatCurrency(node.impActTotal)}</td>
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          <td className="px-3 py-2 text-right text-gray-400">—</td>
          </>
          )}
        </tr>
        {isOpen && node.children.map((child) => renderChapterNode(child, depth + 1))}
        {isOpen && node.lines.map((line) => (
          <React.Fragment key={line.id}>
            <tr>
              <td className={`py-2 text-gray-900 ${nameWrapClass}`} style={{ paddingLeft: indent + 20, paddingRight: 12 }}>{line.concept}</td>
              <td className="px-3 py-2 text-right text-gray-600">{formatQty(line.hours_presup)}</td>
              <td className="px-3 py-2 text-right text-gray-600">{formatRatio(line.budget_qty, line.hours_presup)}</td>
              <td className="px-3 py-2 text-right text-gray-600">{formatCurrencyRatio(line.amount_budget, line.hours_presup)}</td>
              <td className="px-3 py-2 text-right text-gray-600">{formatQty(line.budget_qty)}</td>
              <td className="px-3 py-2 text-right text-gray-600">{formatCurrency(line.sale_price)}</td>
              <td className="px-3 py-2 text-right text-gray-600 border-r border-gray-300">{formatCurrency(line.amount_budget)}</td>
              {visibleBlocks.ant && (
              <>
              <td className="px-3 py-2 text-right text-gray-600">{formatQty(line.hours_ant)}</td>
              {!hideTheory && (
              <>
              <td className="px-3 py-2 text-right text-gray-600 bg-yellow-50">{formatProjectedQty(line.hours_ant, line.budget_qty, line.hours_presup)}</td>
              <td className="px-3 py-2 text-right text-gray-600 bg-yellow-50">{formatProjectedAmount(line.hours_ant, line.budget_qty, line.hours_presup, line.sale_price)}</td>
              <td className="px-3 py-2 text-right text-gray-600 bg-yellow-50">{formatProgressPercent(line.hours_ant, line.budget_qty, line.hours_presup)}</td>
              </>
              )}
              <td className="px-3 py-2 text-right text-gray-600">{formatQty(line.qty_acc)}</td>
              <td className="px-3 py-2 text-right text-gray-600">{formatCurrency(line.imp_ant)}</td>
              <td className="px-3 py-2 text-right text-gray-600">{formatRealProgressPercent(line.qty_acc, line.budget_qty)}</td>
              <td className="px-3 py-2 text-right text-gray-600">{formatDeviationPercent(line.qty_acc, line.hours_ant, line.budget_qty, line.hours_presup)}</td>
              </>
              )}
              {visibleBlocks.ori && (
              <>
              <td className="px-3 py-2 text-right text-gray-600 border-l border-gray-300">{formatQty(line.hours_ori)}</td>
              {!hideTheory && (
              <>
              <td className="px-3 py-2 text-right text-gray-600 bg-yellow-50">{formatProjectedQty(line.hours_ori, line.budget_qty, line.hours_presup)}</td>
              <td className="px-3 py-2 text-right text-gray-600 bg-yellow-50">{formatProjectedAmount(line.hours_ori, line.budget_qty, line.hours_presup, line.sale_price)}</td>
              <td className="px-3 py-2 text-right text-gray-600 bg-yellow-50">{formatProgressPercent(line.hours_ori, line.budget_qty, line.hours_presup)}</td>
              </>
              )}
              <td className="px-3 py-2 text-right">
                <input
                  key={`canorig-${line.id}-${line.quantity_to_cert_o}`}
                  type="number"
                  step="0.01"
                  defaultValue={line.quantity_to_cert_o}
                  disabled={savingLineId === line.id || !openCertification || !['draft', 'loaded'].includes(openCertification.state)}
                  onBlur={(e) => {
                    if (e.target.value.trim() === '') e.target.value = '0';
                    if (e.target.value !== String(line.quantity_to_cert_o)) {
                      handleSaveQuantity(line, 'quantity_to_cert_o', e.target.value);
                    }
                  }}
                  className="w-24 text-right border border-gray-300 rounded-md px-2 py-1 text-sm bg-white text-gray-900 disabled:bg-gray-100 disabled:text-gray-400"
                />
              </td>
              <td className="px-3 py-2 text-right text-gray-600">{formatCurrency(line.imp_orig)}</td>
              <td className="px-3 py-2 text-right text-gray-600">{formatRealProgressPercent(line.quantity_to_cert_o, line.budget_qty)}</td>
              <td className="px-3 py-2 text-right text-gray-600">{formatDeviationPercent(line.quantity_to_cert_o, line.hours_ori, line.budget_qty, line.hours_presup)}</td>
              </>
              )}
              {visibleBlocks.act && (
              <>
              <td className="px-3 py-2 text-right text-gray-600 border-l border-gray-300">{formatQty(line.hours_act)}</td>
              {!hideTheory && (
              <>
              <td className="px-3 py-2 text-right text-gray-600 bg-yellow-50">{formatProjectedQty(line.hours_act, line.budget_qty, line.hours_presup)}</td>
              <td className="px-3 py-2 text-right text-gray-600 bg-yellow-50">{formatProjectedAmount(line.hours_act, line.budget_qty, line.hours_presup, line.sale_price)}</td>
              <td className="px-3 py-2 text-right text-gray-600 bg-yellow-50">{formatProgressPercent(line.hours_act, line.budget_qty, line.hours_presup)}</td>
              </>
              )}
              <td className="px-3 py-2 text-right">
                <input
                  key={`canact-${line.id}-${line.quantity_to_cert}`}
                  type="number"
                  step="0.01"
                  defaultValue={line.quantity_to_cert}
                  disabled={savingLineId === line.id || !openCertification || !['draft', 'loaded'].includes(openCertification.state)}
                  onBlur={(e) => {
                    if (e.target.value.trim() === '') e.target.value = '0';
                    if (e.target.value !== String(line.quantity_to_cert)) {
                      handleSaveQuantity(line, 'quantity_to_cert', e.target.value);
                    }
                  }}
                  className="w-24 text-right border border-gray-300 rounded-md px-2 py-1 text-sm bg-white text-gray-900 disabled:bg-gray-100 disabled:text-gray-400"
                />
              </td>
              <td className="px-3 py-2 text-right text-gray-900 font-medium">{formatCurrency(line.amount_certif)}</td>
              <td className="px-3 py-2 text-right text-gray-600">{formatRealProgressPercent(line.quantity_to_cert, line.budget_qty)}</td>
              <td className="px-3 py-2 text-right text-gray-600">{formatDeviationPercent(line.quantity_to_cert, line.hours_act, line.budget_qty, line.hours_presup)}</td>
              </>
              )}
            </tr>
            {showLabor && line.labor_resources.map((labor) => (
              <tr key={`labor-${labor.id}`} className="bg-sky-50/60">
                <td className={`py-1.5 text-xs text-sky-800 ${nameWrapClass}`} style={{ paddingLeft: indent + 36, paddingRight: 12 }}>
                  ↳ {labor.name}
                </td>
                <td className="px-3 py-1.5 text-right text-sky-800 font-medium">{formatQty(labor.hours_presup)}</td>
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400 border-r border-gray-300">—</td>
                {visibleBlocks.ant && (
                <>
                <td className="px-3 py-1.5 text-right text-sky-800 font-medium">{formatQty(labor.hours_ant)}</td>
                {!hideTheory && (
                <>
                <td className="px-3 py-1.5 text-right text-gray-400 bg-yellow-50">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400 bg-yellow-50">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400 bg-yellow-50">—</td>
                </>
                )}
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                </>
                )}
                {visibleBlocks.ori && (
                <>
                <td className="px-3 py-1.5 text-right text-sky-800 font-medium border-l border-gray-300">{formatQty(labor.hours_ori)}</td>
                {!hideTheory && (
                <>
                <td className="px-3 py-1.5 text-right text-gray-400 bg-yellow-50">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400 bg-yellow-50">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400 bg-yellow-50">—</td>
                </>
                )}
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                </>
                )}
                {visibleBlocks.act && (
                <>
                <td className="px-3 py-1.5 text-right text-sky-800 font-medium border-l border-gray-300">{formatQty(labor.hours_act)}</td>
                {!hideTheory && (
                <>
                <td className="px-3 py-1.5 text-right text-gray-400 bg-yellow-50">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400 bg-yellow-50">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400 bg-yellow-50">—</td>
                </>
                )}
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                <td className="px-3 py-1.5 text-right text-gray-400">—</td>
                </>
                )}
              </tr>
            ))}
          </React.Fragment>
        ))}
      </React.Fragment>
    );
  }


  // Listado agrupado por proyecto (orden alfabético); dentro, las más recientes primero
  const projectGroups = useMemo(() => {
    const map = new Map<string, { key: string; name: string; items: CertificationItem[] }>();
    for (const c of certifications) {
      const key = c.project_id ? String(c.project_id) : 'none';
      if (!map.has(key)) map.set(key, { key, name: c.project_name || 'Sin proyecto', items: [] });
      map.get(key)!.items.push(c);
    }
    const groups = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'es'));
    for (const g of groups) {
      g.items.sort((a, b) => (String(b.certification_date || '')).localeCompare(String(a.certification_date || '')) || b.name.localeCompare(a.name));
    }
    return groups.map((g) => ({
      ...g,
      certified: g.items.filter((c) => c.state === 'done').reduce((s, c) => s + c.total_certif, 0),
      pending: g.items.filter((c) => c.state !== 'done' && c.state !== 'cancelled').length,
      lastDate: g.items.map((c) => c.certification_date || '').sort().pop() || '',
    }));
  }, [certifications]);
  const allProjectsExpanded = projectGroups.length > 0 && projectGroups.every((g) => expandedProjects.has(g.key));
  function toggleProject(key: string) {
    setExpandedProjects((prev) => { const n = new Set(prev); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  }

  // KPI: certificado (estado Certificado, por fecha de certificación) del año y del mes, frente al periodo anterior
  const certKpis = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear(), m0 = now.getMonth(), d = now.getDate();
    const today = isoDay(now);
    const pad = (n: number) => String(n).padStart(2, '0');
    const ytd = certifiedBetween(certifications, `${y}-01-01`, today);
    const ytdPrev = certifiedBetween(certifications, `${y - 1}-01-01`, `${y - 1}-${pad(m0 + 1)}-${pad(Math.min(d, lastDayOfMonth(y - 1, m0)))}`);
    const prevYearFull = certifiedBetween(certifications, `${y - 1}-01-01`, `${y - 1}-12-31`);
    const pmY = m0 === 0 ? y - 1 : y, pm0 = m0 === 0 ? 11 : m0 - 1;
    const mtd = certifiedBetween(certifications, `${y}-${pad(m0 + 1)}-01`, today);
    const mtdPrevMonth = certifiedBetween(certifications, `${pmY}-${pad(pm0 + 1)}-01`, `${pmY}-${pad(pm0 + 1)}-${pad(Math.min(d, lastDayOfMonth(pmY, pm0)))}`);
    const prevMonthFull = certifiedBetween(certifications, `${pmY}-${pad(pm0 + 1)}-01`, `${pmY}-${pad(pm0 + 1)}-${pad(lastDayOfMonth(pmY, pm0))}`);
    const mtdPrevYear = certifiedBetween(certifications, `${y - 1}-${pad(m0 + 1)}-01`, `${y - 1}-${pad(m0 + 1)}-${pad(Math.min(d, lastDayOfMonth(y - 1, m0)))}`);
    return { y, monthName: MONTHS_ES[m0], prevMonthName: MONTHS_ES[pm0], ytd, ytdPrev, prevYearFull, mtd, mtdPrevMonth, prevMonthFull, mtdPrevYear };
  }, [certifications]);

  async function handleExportList() {
    const header = ['Proyecto', 'Código', 'Presupuesto', 'Etapa', 'Fecha certificación', '% Certif.', 'Total Certif.', 'Estado', 'Estado de pago'];
    const rows = projectGroups.flatMap((g) => g.items.map((c) => [
      g.name, c.name, c.budget_name, c.stage_name || '', c.certification_date || '',
      { v: c.percent_certif, t: 'n' as const, z: '0.00 "%"' }, { v: c.total_certif, t: 'n' as const, z: '#,##0.00 "€"' },
      STATE_LABELS[c.state] || c.state, c.paid_state_name || '',
    ]));
    await downloadXlsx('Certificaciones', [header, ...rows]);
  }

  const selectedProjectName = useMemo(() => {
    if (!selectedProjectId) return '—';
    return projects.find((p) => p.id === selectedProjectId)?.display_name || '—';
  }, [projects, selectedProjectId]);

  async function loadCertifications() {
    const token = getToken();
    if (!token) return;
    const res = await apiCertifications(token, 'all');
    if (!res.success) {
      throw new Error(errorToText(res.error, 'No se pudieron cargar las certificaciones.'));
    }
    setCertifications(res.certifications || []);
  }

  useEffect(() => {
    const token = getToken();
    if (!token) return;

    Promise.all([apiProjects(token), apiCertifications(token, 'all')])
      .then(([projectsRes, certificationsRes]) => {
        if (projectsRes.success && projectsRes.projects) {
          setProjects(projectsRes.projects);
        }
        if (certificationsRes.success) {
          setCertifications(certificationsRes.certifications || []);
        } else {
          setError(errorToText(certificationsRes.error, 'No se pudieron cargar las certificaciones.'));
        }
      })
      .catch(() => setError('No se pudo cargar la información inicial.'))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    setSelectedBudgetId('');
    if (!selectedProjectId) {
      setBudgets([]);
      return;
    }
    const token = getToken();
    if (!token) return;
    apiProjectBudgets(token, selectedProjectId).then((res) => {
      if (res.success) setBudgets(res.budgets || []);
    });
  }, [selectedProjectId]);

  async function openLines(certification: CertificationItem) {
    setError('');
    setSuccess('');
    setOpenCertification(certification);
    setExpandedChapters(new Set());
    setIsLoadingLines(true);
    try {
      const token = getToken();
      if (!token) return;
      const res = await apiCertificationLines(token, certification.id);
      if (!res.success) {
        setError(errorToText(res.error, 'No se pudieron cargar las líneas de la certificación.'));
        return;
      }
      setLines(res.lines || []);
      if (res.certification) setOpenCertification(res.certification);
    } finally {
      setIsLoadingLines(false);
    }
  }

  function closeLines() {
    setOpenCertification(null);
    setLines([]);
    setExpandedChapters(new Set());
  }

  async function handleDeleteCertification(certification: CertificationItem) {
    if (!window.confirm(`¿Eliminar la certificación ${certification.name}? Esta acción no se puede deshacer.`)) {
      return;
    }
    setError('');
    setSuccess('');
    setDeletingId(certification.id);
    try {
      const token = getToken();
      if (!token) return;
      const res = await apiDeleteCertification(token, certification.id);
      if (!res.success) {
        setError(errorToText(res.error, 'No se pudo eliminar la certificación.'));
        return;
      }
      setCertifications((prev) => prev.filter((c) => c.id !== certification.id));
      setSuccess('Certificación eliminada correctamente.');
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!selectedProjectId || !selectedBudgetId) {
      setError('Debes seleccionar un proyecto y un presupuesto.');
      return;
    }

    const token = getToken();
    if (!token) return;

    setIsCreating(true);
    try {
      const res = await apiCreateCertification(token, selectedProjectId, selectedBudgetId);
      if (!res.success || !res.certification) {
        setError(errorToText(res.error, 'No se pudo crear la certificación.'));
        return;
      }
      await loadCertifications();
      setSuccess(`Certificación ${res.certification.name} creada correctamente.`);
      setShowCreateForm(false);
      setSelectedProjectId('');
      setSelectedBudgetId('');
      await openLines(res.certification);
    } catch {
      setError('Error creando la certificación.');
    } finally {
      setIsCreating(false);
    }
  }

  async function handleSaveQuantity(line: CertificationLineItem, field: 'quantity_to_cert' | 'quantity_to_cert_o', value: string) {
    const qty = parseFloat(value.replace(',', '.'));
    if (Number.isNaN(qty)) {
      setError('Cantidad no válida.');
      return;
    }
    const token = getToken();
    if (!token) return;

    setSavingLineId(line.id);
    setError('');
    try {
      const res = await apiUpdateCertificationLine(token, line.id, field, qty);
      if (!res.success || !res.line) {
        setError(errorToText(res.error, 'No se pudo actualizar la línea.'));
        return;
      }
      setLines((current) => current.map((l) => (l.id === line.id ? res.line as CertificationLineItem : l)));
      if (res.certification) setOpenCertification(res.certification);
    } finally {
      setSavingLineId(null);
    }
  }

  async function handleSaveAdjustment(value: string) {
    if (!openCertification) return;
    const totalFit = parseFloat(value.replace(',', '.'));
    if (Number.isNaN(totalFit)) {
      setError('Ajuste no válido.');
      return;
    }
    const token = getToken();
    if (!token) return;

    setIsSavingAdjustment(true);
    setError('');
    try {
      const res = await apiUpdateCertificationAdjustment(token, openCertification.id, totalFit);
      if (!res.success || !res.certification) {
        setError(errorToText(res.error, 'No se pudo actualizar el ajuste.'));
        return;
      }
      setOpenCertification(res.certification);
      setCertifications((prev) => prev.map((c) => (c.id === res.certification!.id ? res.certification! : c)));
    } finally {
      setIsSavingAdjustment(false);
    }
  }

  async function handleValidate() {
    if (!openCertification) return;
    const token = getToken();
    if (!token) return;

    setIsValidating(true);
    setError('');
    setSuccess('');
    try {
      const res = await apiValidateCertification(token, openCertification.id);
      if (!res.success || !res.certification) {
        setError(errorToText(res.error, 'No se pudo validar la certificación.'));
        return;
      }
      setOpenCertification(res.certification);
      await loadCertifications();
      setSuccess('Certificación validada correctamente.');
    } finally {
      setIsValidating(false);
    }
  }

  async function handleCertify() {
    if (!openCertification) return;
    const token = getToken();
    if (!token) return;

    setIsCertifying(true);
    setError('');
    setSuccess('');
    try {
      const res = await apiCertifyCertification(token, openCertification.id);
      if (!res.success || !res.certification) {
        setError(errorToText(res.error, 'No se pudo certificar.'));
        return;
      }
      setOpenCertification(res.certification);
      await loadCertifications();
      setSuccess(
        res.paidstate
          ? `Certificación certificada. Se ha creado el Estado de Pago ${res.paidstate.name}.`
          : 'Certificación certificada correctamente.',
      );
    } finally {
      setIsCertifying(false);
    }
  }

  async function handleLoadCertification() {
    if (!openCertification) return;
    if (!window.confirm('¿Cargar las partidas? Se volverán a generar las líneas desde el presupuesto y se perderán las cantidades introducidas.')) {
      return;
    }
    const token = getToken();
    if (!token) return;

    setIsLoadingCertLines(true);
    setError('');
    setSuccess('');
    try {
      const res = await apiLoadCertification(token, openCertification.id);
      if (!res.success || !res.certification) {
        setError(errorToText(res.error, 'No se pudieron cargar las partidas.'));
        return;
      }
      await openLines(res.certification);
      await loadCertifications();
      setSuccess('Partidas cargadas correctamente.');
    } finally {
      setIsLoadingCertLines(false);
    }
  }

  async function handleResetDraft() {
    if (!openCertification) return;
    if (!window.confirm('¿Volver esta certificación a Borrador? Podrás editar las cantidades de nuevo.')) {
      return;
    }
    const token = getToken();
    if (!token) return;

    setIsResettingDraft(true);
    setError('');
    setSuccess('');
    try {
      const res = await apiResetDraftCertification(token, openCertification.id);
      if (!res.success || !res.certification) {
        setError(errorToText(res.error, 'No se pudo volver a borrador.'));
        return;
      }
      setOpenCertification(res.certification);
      await loadCertifications();
      setSuccess('Certificación devuelta a Borrador.');
    } finally {
      setIsResettingDraft(false);
    }
  }

  if (isLoading) {
    return <div className="p-6 text-gray-500">Cargando certificaciones...</div>;
  }

  return (
    <div className="p-6 w-full">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Certificaciones</h1>
          <p className="text-sm text-gray-500">Gestiona las certificaciones de tus obras hasta generar el estado de pago.</p>
        </div>
        {!openCertification && (
          <button
            onClick={() => setShowCreateForm((v) => !v)}
            className="px-4 py-2 rounded-md bg-purple-800 text-white text-sm font-medium hover:bg-purple-900"
          >
            {showCreateForm ? 'Cancelar' : 'Nueva certificación'}
          </button>
        )}
      </div>

      {error && <div className="mb-4 p-3 rounded-md bg-rose-50 text-rose-700 text-sm border border-rose-200">{error}</div>}
      {success && <div className="mb-4 p-3 rounded-md bg-emerald-50 text-emerald-700 text-sm border border-emerald-200">{success}</div>}

      {!openCertification && showCreateForm && (
        <form onSubmit={handleCreate} className="mb-6 p-4 rounded-lg border border-gray-200 bg-white shadow-sm space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Proyecto</label>
            <div className="relative">
              <button
                type="button"
                onClick={() => { setProjDropOpen((o) => !o); setProjSearchQ(''); }}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-left flex items-center justify-between gap-2 outline-none"
              >
                <span className={selectedProjectId ? 'text-gray-900' : 'text-gray-400'}>
                  {selectedProjectId ? (projects.find((p) => p.id === selectedProjectId)?.display_name ?? 'Selecciona un proyecto') : 'Selecciona un proyecto'}
                </span>
                <span className="shrink-0 text-xs text-gray-400">{projDropOpen ? '▲' : '▼'}</span>
              </button>
              {projDropOpen && (
                <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-lg border border-gray-200 bg-white shadow-lg">
                  <div className="p-2 border-b border-gray-100">
                    <input
                      autoFocus
                      type="text"
                      value={projSearchQ}
                      onChange={(e) => setProjSearchQ(e.target.value)}
                      placeholder="Buscar por código o nombre..."
                      className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 outline-none placeholder:text-gray-500"
                    />
                  </div>
                  <ul className="max-h-60 overflow-y-auto py-1">
                    {projects
                      .filter((p) => {
                        const q = projSearchQ.toLowerCase();
                        return !q || p.display_name.toLowerCase().includes(q);
                      })
                      .map((project) => (
                        <li key={project.id}>
                          <button
                            type="button"
                            onClick={() => { setSelectedProjectId(project.id); setProjDropOpen(false); }}
                            className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 ${selectedProjectId === project.id ? 'font-semibold text-purple-800 bg-purple-50' : 'text-gray-700'}`}
                          >
                            {project.display_name}
                            {project.state_name && <span className="ml-1 text-xs text-gray-400 bg-gray-100 rounded-full px-1.5 py-0.5">{project.state_name}</span>}
                          </button>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
              {projDropOpen && <div className="fixed inset-0 z-40" onClick={() => setProjDropOpen(false)} />}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Presupuesto</label>
            <div className="relative">
              <button
                type="button"
                onClick={() => { if (selectedProjectId) { setBudgetDropOpen((o) => !o); setBudgetSearchQ(''); } }}
                disabled={!selectedProjectId}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-left flex items-center justify-between gap-2 outline-none disabled:bg-gray-100"
              >
                <span className={selectedBudgetId ? 'text-gray-900' : 'text-gray-400'}>
                  {selectedBudgetId ? (budgets.find((b) => b.id === selectedBudgetId)?.display_name ?? 'Selecciona un presupuesto') : 'Selecciona un presupuesto'}
                </span>
                <span className="shrink-0 text-xs text-gray-400">{budgetDropOpen ? '▲' : '▼'}</span>
              </button>
              {budgetDropOpen && selectedProjectId && (
                <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-lg border border-gray-200 bg-white shadow-lg">
                  <div className="p-2 border-b border-gray-100">
                    <input
                      autoFocus
                      type="text"
                      value={budgetSearchQ}
                      onChange={(e) => setBudgetSearchQ(e.target.value)}
                      placeholder="Buscar presupuesto..."
                      className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 outline-none placeholder:text-gray-500"
                    />
                  </div>
                  <ul className="max-h-60 overflow-y-auto py-1">
                    {budgets
                      .filter((b) => {
                        const q = budgetSearchQ.toLowerCase();
                        return !q || b.display_name.toLowerCase().includes(q);
                      })
                      .map((budget) => (
                        <li key={budget.id}>
                          <button
                            type="button"
                            onClick={() => { setSelectedBudgetId(budget.id); setBudgetDropOpen(false); }}
                            className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 ${selectedBudgetId === budget.id ? 'font-semibold text-purple-800 bg-purple-50' : 'text-gray-700'}`}
                          >
                            {budget.display_name}
                          </button>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
              {budgetDropOpen && selectedProjectId && <div className="fixed inset-0 z-40" onClick={() => setBudgetDropOpen(false)} />}
            </div>
          </div>
          <p className="text-xs text-gray-400">Proyecto: {selectedProjectName}. Las líneas de la etapa actual se cargarán automáticamente.</p>
          <button
            type="submit"
            disabled={isCreating}
            className="px-4 py-2 rounded-md bg-purple-800 text-white text-sm font-medium hover:bg-purple-900 disabled:opacity-50"
          >
            {isCreating ? 'Creando...' : 'Crear certificación'}
          </button>
        </form>
      )}

      {!openCertification && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-lg border border-gray-200 bg-white shadow-sm p-4">
            <div className="text-xs uppercase text-gray-500">Certificado {certKpis.y} <span className="normal-case">(hasta hoy)</span></div>
            <div className="text-2xl font-semibold text-gray-900 mt-1">{formatCurrency(certKpis.ytd)}</div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 items-baseline">
              <DeltaBadge current={certKpis.ytd} previous={certKpis.ytdPrev} label={`vs ${certKpis.y - 1} a la misma fecha`} />
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {certKpis.y - 1} a la misma fecha: {formatCurrency(certKpis.ytdPrev)} · {certKpis.y - 1} completo: {formatCurrency(certKpis.prevYearFull)}
            </div>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white shadow-sm p-4">
            <div className="text-xs uppercase text-gray-500">Certificado {certKpis.monthName} <span className="normal-case">(hasta hoy)</span></div>
            <div className="text-2xl font-semibold text-gray-900 mt-1">{formatCurrency(certKpis.mtd)}</div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 items-baseline">
              <DeltaBadge current={certKpis.mtd} previous={certKpis.mtdPrevMonth} label={`vs ${certKpis.prevMonthName} a la misma fecha`} />
              <DeltaBadge current={certKpis.mtd} previous={certKpis.mtdPrevYear} label={`vs ${certKpis.monthName} ${certKpis.y - 1}`} />
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {certKpis.prevMonthName} completo: {formatCurrency(certKpis.prevMonthFull)} · {certKpis.monthName} {certKpis.y - 1} a la misma fecha: {formatCurrency(certKpis.mtdPrevYear)}
            </div>
          </div>
          <p className="sm:col-span-2 text-xs text-gray-400 -mt-1">Solo certificaciones en estado Certificado, por su fecha de certificación.</p>
        </div>
      )}

      {!openCertification && (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-b border-gray-100">
            <span className="text-sm text-gray-500">{certifications.length} certificaciones · {projectGroups.length} proyectos</span>
            <button
              type="button"
              onClick={() => setExpandedProjects(allProjectsExpanded ? new Set() : new Set(projectGroups.map((g) => g.key)))}
              className="ml-auto px-3 py-1 rounded-full text-xs font-semibold border bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
            >
              {allProjectsExpanded ? 'Contraer todo' : 'Expandir todo'}
            </button>
            <button
              type="button"
              onClick={handleExportList}
              disabled={certifications.length === 0}
              className="px-3 py-1 rounded-full text-xs font-semibold border bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
            >
              Excel
            </button>
          </div>
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-2 text-left">Proyecto / Código</th>
                <th className="px-4 py-2 text-left">Presupuesto</th>
                <th className="px-4 py-2 text-left">Etapa</th>
                <th className="px-4 py-2 text-left">Fecha cert.</th>
                <th className="px-4 py-2 text-right">% Certif.</th>
                <th className="px-4 py-2 text-right">Total Certif.</th>
                <th className="px-4 py-2 text-left">Estado</th>
                <th className="px-4 py-2 text-left">Estado de Pago</th>
                <th className="px-4 py-2 text-left"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {certifications.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-gray-400">No hay certificaciones todavía.</td>
                </tr>
              )}
              {projectGroups.map((g) => {
                const open = expandedProjects.has(g.key);
                return (
                  <React.Fragment key={g.key}>
                    <tr onClick={() => toggleProject(g.key)} className="cursor-pointer bg-slate-50 hover:bg-slate-100">
                      <td colSpan={3} className="px-4 py-2 font-semibold text-gray-800">
                        <span className="inline-block w-4 text-gray-400">{open ? '▼' : '▶'}</span>
                        {g.name}
                        <span className="ml-2 text-xs font-normal text-gray-500">
                          ({g.items.length} {g.items.length === 1 ? 'certificación' : 'certificaciones'}{g.pending ? ` · ${g.pending} sin certificar` : ''})
                        </span>
                      </td>
                      <td className="px-4 py-2 text-gray-500 text-xs whitespace-nowrap">{g.lastDate ? `última ${formatCertDate(g.lastDate)}` : ''}</td>
                      <td className="px-4 py-2"></td>
                      <td className="px-4 py-2 text-right font-semibold text-gray-900" title="Suma de las certificaciones en estado Certificado">{formatCurrency(g.certified)}</td>
                      <td colSpan={3}></td>
                    </tr>
                    {open && g.items.map((cert) => (
                    <tr key={cert.id} className="hover:bg-gray-50">
                      <td className="py-2 pl-10 pr-4 font-medium text-gray-900">{cert.name}</td>
                      <td className="px-4 py-2 text-gray-600">{cert.budget_name}</td>
                      <td className="px-4 py-2 text-gray-600">{cert.stage_name || '—'}</td>
                      <td className="px-4 py-2 text-gray-600 whitespace-nowrap">{formatCertDate(cert.certification_date)}</td>
                      <td className="px-4 py-2 text-right text-gray-600">{formatQty(cert.percent_certif)}%</td>
                      <td className="px-4 py-2 text-right text-gray-900">{formatCurrency(cert.total_certif)}</td>
                      <td className="px-4 py-2">
                        <span className={`px-2 py-0.5 rounded-full text-xs border ${stateBadge(cert.state)}`}>
                          {STATE_LABELS[cert.state] || cert.state}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        {cert.paid_state_id ? (
                          <Link
                            href={`/dashboard/estados-pago?paidstate_id=${cert.paid_state_id}`}
                            className="text-purple-800 text-xs font-medium hover:underline"
                          >
                            {cert.paid_state_name || 'Ver estado de pago'}
                          </Link>
                        ) : (
                          <span className="text-gray-400 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <button onClick={() => openLines(cert)} className="text-purple-800 text-xs font-medium hover:underline">
                          Ver / Editar
                        </button>
                        {cert.state === 'draft' && (
                          <button
                            onClick={() => handleDeleteCertification(cert)}
                            disabled={deletingId === cert.id}
                            className="ml-3 text-rose-600 text-xs font-medium hover:underline disabled:opacity-50"
                          >
                            {deletingId === cert.id ? 'Eliminando...' : 'Eliminar'}
                          </button>
                        )}
                      </td>
                    </tr>
                    ))}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {openCertification && (
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between p-4 border-b border-gray-100">
            <div>
              <button onClick={closeLines} className="text-xs text-gray-500 hover:underline mb-1">← Volver al listado</button>
              <h2 className="text-lg font-semibold text-gray-900">{openCertification.name}</h2>
              <p className="text-sm text-gray-500">{openCertification.project_name} · {openCertification.budget_name} · {openCertification.stage_name || 'Sin etapa'}</p>
            </div>
            <div className="text-right">
              <span className={`px-2 py-0.5 rounded-full text-xs border ${stateBadge(openCertification.state)}`}>
                {STATE_LABELS[openCertification.state] || openCertification.state}
              </span>
              <div className="flex items-center justify-end gap-2 mt-1">
                <label className="text-sm text-gray-500" htmlFor="certification-adjustment">Ajuste:</label>
                <input
                  id="certification-adjustment"
                  key={`adjustment-${openCertification.id}-${openCertification.total_fit}`}
                  type="number"
                  step="0.01"
                  defaultValue={openCertification.total_fit}
                  disabled={isSavingAdjustment || !['draft', 'loaded', 'ready'].includes(openCertification.state)}
                  onBlur={(e) => {
                    if (e.target.value.trim() === '') e.target.value = '0';
                    if (e.target.value !== String(openCertification.total_fit)) {
                      handleSaveAdjustment(e.target.value);
                    }
                  }}
                  className="w-24 text-right border border-gray-300 rounded-md px-2 py-1 text-sm bg-white text-gray-900 disabled:bg-gray-100 disabled:text-gray-400"
                />
              </div>
              <p className="text-sm text-gray-900 mt-1">Total: {formatCurrency(openCertification.total_certif)}</p>
            </div>
          </div>

          <div className="p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-gray-700">Etapa:</span>
              <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200 font-medium">
                {openCertification.stage_name || 'Sin etapa'}
              </span>
              {openCertification.stage_id && (
                <>
                  <span className="text-gray-500">
                    Inicio: <span className="font-medium text-gray-700">{formatStageDate(openCertification.stage_date_start)}</span>
                  </span>
                  <span className="text-gray-500">
                    Fin: <span className="font-medium text-gray-700">{formatStageDate(openCertification.stage_date_stop)}</span>
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-xs border ${stageStateBadge(openCertification.stage_state)}`}>
                    {STAGE_STATE_LABELS[openCertification.stage_state] || openCertification.stage_state}
                  </span>
                </>
              )}
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={isExporting}
                className="ml-auto px-3 py-1 rounded-full text-xs font-semibold border bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 transition disabled:opacity-50"
              >
                {isExporting ? 'Exportando...' : 'Exportar a Excel'}
              </button>
              <button
                type="button"
                onClick={toggleExpandAll}
                className="px-3 py-1 rounded-full text-xs font-semibold border bg-white text-gray-700 border-gray-300 hover:bg-gray-50 transition"
              >
                {allChaptersExpanded ? 'Recoger todo' : 'Desplegar todo'}
              </button>
              <button
                type="button"
                onClick={() => setHideTheory((v) => !v)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                  hideTheory
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-white text-amber-700 border-amber-300 hover:bg-amber-50'
                }`}
              >
                {hideTheory ? '✓ ' : ''}Planificación
              </button>
              <button
                type="button"
                onClick={() => setShowLabor((v) => !v)}
                aria-pressed={showLabor}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                  showLabor
                    ? 'bg-sky-100 text-sky-800 border-sky-300 hover:bg-sky-200'
                    : 'bg-white text-gray-400 border-gray-300 line-through hover:bg-gray-50'
                }`}
                title="Mostrar u ocultar las líneas de mano de obra"
              >
                Mano de obra
              </button>
              <div className="flex items-center gap-1 rounded-full border border-gray-300 bg-white px-1 py-0.5" title="Mostrar u ocultar bloques de columnas">
                <span className="pl-1.5 pr-0.5 text-xs text-gray-500">Columnas:</span>
                {COLUMN_BLOCKS.map((block) => {
                  const visible = visibleBlocks[block.key];
                  return (
                    <button
                      key={block.key}
                      type="button"
                      onClick={() => setVisibleBlocks((prev) => ({ ...prev, [block.key]: !prev[block.key] }))}
                      aria-pressed={visible}
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold transition ${
                        visible
                          ? 'bg-slate-700 text-white hover:bg-slate-800'
                          : 'bg-white text-gray-400 line-through hover:bg-gray-100'
                      }`}
                    >
                      {block.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setOnlyHoursAct((v) => !v)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                  onlyHoursAct
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-white text-sky-700 border-sky-300 hover:bg-sky-50'
                }`}
              >
                {onlyHoursAct ? '✓ ' : ''}Solo partidas con H Act. {'>'} 0
              </button>
            </div>
            {isLoadingLines ? (
              <div className="text-gray-500 text-sm">Cargando líneas...</div>
            ) : (
              <div className="max-h-[70vh] overflow-auto rounded border border-gray-200">
              <table className="min-w-full text-sm whitespace-nowrap">
                <thead className="sticky top-0 z-20 bg-gray-50 text-gray-500 text-xs uppercase shadow-sm">
                  <tr className="border-b border-gray-200 bg-slate-100 normal-case">
                    <td className="px-3 py-1.5 text-left font-semibold text-slate-600">
                      Total horas ({filteredLines.length} partidas)
                    </td>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700">{formatQty(hoursTotals.hours_presup)}</td>
                    <td className="px-3 py-1.5"></td>
                    <td className="px-3 py-1.5"></td>
                    <td className="px-3 py-1.5"></td>
                    <td className="px-3 py-1.5"></td>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700 border-r border-gray-300">{formatCurrency(amountTotals.impPresupTotal)}</td>
                    {visibleBlocks.ant && (
                    <>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700">{formatQty(hoursTotals.hours_ant)}</td>
                    {!hideTheory && (
                    <>
                    <td className="px-3 py-1.5 bg-yellow-50"></td>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700 bg-yellow-50">{formatCurrency(amountTotals.eurTAntTotal)}</td>
                    <td className="px-3 py-1.5 bg-yellow-50"></td>
                    </>
                    )}
                    <td className="px-3 py-1.5"></td>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700">{formatCurrency(amountTotals.impAntTotal)}</td>
                    <td className="px-3 py-1.5"></td>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700">{formatAggregateDeviationPercent(amountTotals.impAntTotal, amountTotals.eurTAntTotal)}</td>
                    </>
                    )}
                    {visibleBlocks.ori && (
                    <>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700 border-l border-gray-300">{formatQty(hoursTotals.hours_ori)}</td>
                    {!hideTheory && (
                    <>
                    <td className="px-3 py-1.5 bg-yellow-50"></td>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700 bg-yellow-50">{formatCurrency(amountTotals.eurTOriTotal)}</td>
                    <td className="px-3 py-1.5 bg-yellow-50"></td>
                    </>
                    )}
                    <td className="px-3 py-1.5"></td>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700">{formatCurrency(amountTotals.impOriTotal)}</td>
                    <td className="px-3 py-1.5"></td>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700">{formatAggregateDeviationPercent(amountTotals.impOriTotal, amountTotals.eurTOriTotal)}</td>
                    </>
                    )}
                    {visibleBlocks.act && (
                    <>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700 border-l border-gray-300">{formatQty(hoursTotals.hours_act)}</td>
                    {!hideTheory && (
                    <>
                    <td className="px-3 py-1.5 bg-yellow-50"></td>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700 bg-yellow-50">{formatCurrency(amountTotals.eurTActTotal)}</td>
                    <td className="px-3 py-1.5 bg-yellow-50"></td>
                    </>
                    )}
                    <td className="px-3 py-1.5"></td>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700">{formatCurrency(amountTotals.impActTotal)}</td>
                    <td className="px-3 py-1.5"></td>
                    <td className="px-3 py-1.5 text-right font-bold text-sky-700">{formatAggregateDeviationPercent(amountTotals.impActTotal, amountTotals.eurTActTotal)}</td>
                    </>
                    )}
                  </tr>
                  <tr>
                    <th className="px-3 py-2 text-left">Capítulo / Partida</th>
                    <th className="px-3 py-2 text-right">H Presup.</th>
                    <th className="px-3 py-2 text-right">UD/H</th>
                    <th className="px-3 py-2 text-right">Eur/H</th>
                    <th className="px-3 py-2 text-right">Cant. Presup.</th>
                    <th className="px-3 py-2 text-right">Precio</th>
                    <th className="px-3 py-2 text-right border-r border-gray-300">Imp. Presup.</th>
                    {visibleBlocks.ant && (
                    <>
                    <th className="px-3 py-2 text-right">H Ant.</th>
                    {!hideTheory && (
                    <>
                    <th className="px-3 py-2 text-right bg-yellow-50">UD T.</th>
                    <th className="px-3 py-2 text-right bg-yellow-50">Eur T.</th>
                    <th className="px-3 py-2 text-right bg-yellow-50">Avance T.</th>
                    </>
                    )}
                    <th className="px-3 py-2 text-right">Cant. Ant.</th>
                    <th className="px-3 py-2 text-right">Imp. Ant.</th>
                    <th className="px-3 py-2 text-right">Avance R.</th>
                    <th className="px-3 py-2 text-right">Desvío.</th>
                    </>
                    )}
                    {visibleBlocks.ori && (
                    <>
                    <th className="px-3 py-2 text-right border-l border-gray-300">H Ori.</th>
                    {!hideTheory && (
                    <>
                    <th className="px-3 py-2 text-right bg-yellow-50">UD T.</th>
                    <th className="px-3 py-2 text-right bg-yellow-50">Eur T.</th>
                    <th className="px-3 py-2 text-right bg-yellow-50">Avance T.</th>
                    </>
                    )}
                    <th className="px-3 py-2 text-right">Cant. Ori.</th>
                    <th className="px-3 py-2 text-right">Imp. Ori.</th>
                    <th className="px-3 py-2 text-right">Avance R.</th>
                    <th className="px-3 py-2 text-right">Desvío.</th>
                    </>
                    )}
                    {visibleBlocks.act && (
                    <>
                    <th className="px-3 py-2 text-right border-l border-gray-300">H Act.</th>
                    {!hideTheory && (
                    <>
                    <th className="px-3 py-2 text-right bg-yellow-50">UD T.</th>
                    <th className="px-3 py-2 text-right bg-yellow-50">Eur T.</th>
                    <th className="px-3 py-2 text-right bg-yellow-50">Avance T.</th>
                    </>
                    )}
                    <th className="px-3 py-2 text-right">Cant. Act.</th>
                    <th className="px-3 py-2 text-right">Imp. Act.</th>
                    <th className="px-3 py-2 text-right">Avance R.</th>
                    <th className="px-3 py-2 text-right">Desvío.</th>
                    </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {groupedLines.length === 0 && (
                    <tr>
                      <td colSpan={10} className="px-3 py-6 text-center text-gray-400">Sin líneas cargadas.</td>
                    </tr>
                  )}
                  {groupedLines.map((node) => renderChapterNode(node, 0))}
                </tbody>
              </table>
              </div>
            )}
          </div>

          <div className="p-4 border-t border-gray-100 flex items-center justify-end gap-3">
            {['loaded', 'ready'].includes(openCertification.state) && (
              <button
                onClick={handleResetDraft}
                disabled={isResettingDraft}
                className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
              >
                {isResettingDraft ? 'Volviendo a borrador...' : 'Volver a Borrador'}
              </button>
            )}
            {openCertification.state === 'draft' && (
              <button
                onClick={handleLoadCertification}
                disabled={isLoadingCertLines}
                className="px-4 py-2 rounded-md border border-sky-700 text-sky-700 text-sm font-medium hover:bg-sky-50 disabled:opacity-50"
              >
                {isLoadingCertLines ? 'Cargando...' : 'Cargar'}
              </button>
            )}
            {['draft', 'loaded'].includes(openCertification.state) && (
              <button
                onClick={handleValidate}
                disabled={isValidating}
                className="px-4 py-2 rounded-md bg-sky-700 text-white text-sm font-medium hover:bg-sky-800 disabled:opacity-50"
              >
                {isValidating ? 'Validando...' : 'Validar'}
              </button>
            )}
            {openCertification.state === 'ready' && (
              <button
                onClick={handleCertify}
                disabled={isCertifying}
                className="px-4 py-2 rounded-md bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 disabled:opacity-50"
              >
                {isCertifying ? 'Certificando...' : 'Certificar'}
              </button>
            )}
            {openCertification.state === 'done' && (
              <span className="text-sm text-emerald-700">
                Certificación completada{openCertification.paid_state_id ? '. Ya está disponible en Estados de pago.' : '.'}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
