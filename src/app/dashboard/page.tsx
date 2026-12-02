'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { utils, writeFileXLSX } from 'xlsx';
import {
  AttendanceItem,
  AttendanceSummaryItem,
  apiAttendances,
  apiInvoiced,
  apiMaterials,
  apiMe,
  apiOtherExpenses,
  apiPickingAnalyses,
  apiPartnerAttendances,
  apiProjects,
  apiShipments,
  MaterialLineItem,
  OtherExpenseLineItem,
  PartnerAttendanceItem,
  PartnerAttendanceSummaryItem,
  PickingAnalysisItem,
  PortalProject,
  ShipmentItem,
  InvoicedInvoiceItem,
  PickingAnalysisLineItem,
} from '@/lib/api';
import { SortableTh, SortGetters, SortState, nextSort, sortRows } from './components/SortableTh';
import { getToken } from '@/lib/auth';

// Orden de los botones de estado de obra
const STATE_ORDER = ['pre-contratado', 'contratado', 'ejecución', 'ejecucion', 'garantía', 'garantia', 'finalizado'];

type Kpi = {
  title: string;
  value: string;
  subtitle: string;
  valueColor: string;
  tone: string;
};

type CostCenter = {
  name: string;
  amount: string;
  cte: string;
  fact: string;
  color: string;
};

const kpis: Kpi[] = [
  {
    title: 'FACTURADO',
    value: '€2.53M',
    subtitle: 'A origen',
    valueColor: 'text-sky-500',
    tone: 'bg-slate-100',
  },
  {
    title: 'COSTE TOTAL CC',
    value: '€1.81M',
    subtitle: 'Suma todos CC',
    valueColor: 'text-zinc-800',
    tone: 'bg-white',
  },
  {
    title: 'AAPP',
    value: '€0.0k',
    subtitle: 'Analisis albaran',
    valueColor: 'text-violet-700',
    tone: 'bg-violet-50',
  },
  {
    title: 'RESULTADO',
    value: '€722.2k',
    subtitle: 'Fact - Coste',
    valueColor: 'text-emerald-600',
    tone: 'bg-lime-100',
  },
  {
    title: 'MN %',
    value: '18.5%',
    subtitle: 'MB%− 10% ind. - umbral 10%',
    valueColor: 'text-teal-600',
    tone: 'bg-teal-100',
  },
];

const costCenters: CostCenter[] = [
  { name: 'MATERIALES', amount: '€865.0k', cte: '47.8%', fact: '34.2%', color: 'bg-sky-500' },
  { name: 'ASISTENCIAS', amount: '€473.0k', cte: '26.2%', fact: '18.7%', color: 'bg-emerald-500' },
  { name: 'ASIST. PARTNER', amount: '€305.0k', cte: '16.9%', fact: '12.1%', color: 'bg-rose-500' },
  { name: 'VIAJES', amount: '€43.0k', cte: '2.4%', fact: '1.7%', color: 'bg-amber-500' },
  { name: 'OTROS GASTOS', amount: '€121.8k', cte: '6.7%', fact: '4.8%', color: 'bg-zinc-400' },
];

const projectBarsFallback = [
  { name: 'Nuevo H. Belen', values: [180, 120, 80] },
  { name: 'Nuevo AZ Inver', values: [90, 65, 38] },
  { name: 'Comercial HCCCM', values: [260, 210, 115] },
  { name: 'Hotel Los Vientos', values: [130, 100, 70] },
  { name: 'Centro Sol Arraya', values: [50, 35, 22] },
  { name: 'IES San Miguel Ac...', values: [75, 60, 35] },
  { name: 'Anillo Sol Vientos', values: [18, 12, 6] },
];

const detailRows = [
  { name: 'Materiales', records: '16 líneas', amount: '€865.0k', color: 'text-sky-500', icon: '📦' },
  { name: 'Asistencias', records: '11 fichajes', amount: '€473.0k', color: 'text-emerald-500', icon: '👷' },
  { name: 'Asist. partner', records: '9 registros', amount: '€305.0k', color: 'text-rose-500', icon: '🤝' },
  { name: 'Viajes', records: '13 desplazamientos', amount: '€43.0k', color: 'text-amber-500', icon: '🚗' },
  { name: 'Otros gastos', records: '11 registros', amount: '€121.8k', color: 'text-zinc-500', icon: '📎' },
];

const monthOptions = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const projectOptionsFallback = [
  'Naves Merlin Betera - Clasica Urbana',
  'Comercial HCCCM - Rehabilitacion',
  'Hotel Los Vientos - Reforma',
  'Centro Sol Arraya - Obra nueva',
];

type AttendanceData = {
  rows: AttendanceItem[];
  summary: AttendanceSummaryItem[];
  totalRecords: number;
  totalHours: number;
  totalAmount: number;
};

type PartnerAttendanceData = {
  rows: PartnerAttendanceItem[];
  summary: PartnerAttendanceSummaryItem[];
  totalRecords: number;
  totalHours: number;
  totalAmount: number;
};

type ShipmentData = {
  rows: ShipmentItem[];
  totalRecords: number;
  totalAmount: number;
};

type OtherExpenseData = {
  rows: OtherExpenseLineItem[];
  totalRecords: number;
  totalAmount: number;
};

type MaterialData = {
  rows: MaterialLineItem[];
  totalRecords: number;
  totalAmount: number;
};

type InvoicedData = {
  rows: InvoicedInvoiceItem[];
  totalRecords: number;
  totalAmount: number;
};

type AappData = {
  rows: PickingAnalysisItem[];
  totalRecords: number;
  totalAmount: number;
  prevMonthTotal: number;
};

/** Formatea un número en formato español: punto de miles y coma decimal */
function esNum(value: number, decimals = 2): string {
  const sign = value < 0 ? '-' : '';
  const [intPart, decPart] = Math.abs(value).toFixed(decimals).split('.');
  const intFormatted = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decimals > 0 ? `${sign}${intFormatted},${decPart}` : `${sign}${intFormatted}`;
}

function formatK(value: number): string {
  return `€${esNum(value / 1000, 1)}k`;
}

function formatCompactAmount(value: number): string {
  if (Math.abs(value) >= 1000) return formatK(value);
  return `€${esNum(value)}`;
}

function formatCurrency(value: number): string {
  return `${esNum(value)} €`;
}

function formatAxisAmount(value: number): string {
  if (Math.abs(value) >= 1000) return `${esNum(value / 1000, 1)}k`;
  return `${Math.round(value)}`;
}

function formatHours(value: number): string {
  return `${value.toFixed(0)} h`;
}

function formatFloatTime(value: number): string {
  const h = Math.floor(value);
  const m = Math.round((value - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatDateTime(value: string | false): string {
  if (!value) return '—';
  // Odoo devuelve UTC sin 'Z'; añadimos 'Z' para que JS lo interprete como UTC
  // y lo convierta a la hora local del navegador (p. ej. UTC+2 → +2 h)
  const normalized = value.replace(' ', 'T') + 'Z';
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return String(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

/** Texto normalizado para buscar sin distinguir mayúsculas ni acentos. */
function normalizeSearch(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function formatDate(value: string | false): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${day}/${month}/${year}`;
}

function extractProjectCode(nameRaw: string): string {
  const name = (nameRaw || '').trim();
  const bracketMatch = name.match(/\[([^\]]+)\]/);
  if (bracketMatch?.[1]) {
    return bracketMatch[1].trim();
  }
  const dashParts = name.split(' - ');
  if (dashParts[0]) {
    return dashParts[0].trim();
  }
  return name || 'S/N';
}

// ------------------------------------------------------------------ //
//  Ordenación de tablas: valor por columna                            //
// ------------------------------------------------------------------ //

const INVOICED_GETTERS: SortGetters<InvoicedInvoiceItem> = {
  name: (r) => r.name || `INV-${r.id}`,
  date: (r) => r.date,
  customer: (r) => r.customer_name,
  project: (r) => r.project_name,
  total: (r) => r.total,
};

const AAPP_GETTERS: SortGetters<PickingAnalysisItem> = {
  name: (r) => r.name,
  project: (r) => r.project_name,
  end_date: (r) => r.end_date,
  created_by: (r) => r.created_by,
  create_date: (r) => r.create_date,
};

const AAPP_LINE_GETTERS: SortGetters<PickingAnalysisLineItem> = {
  note: (r) => r.note,
  assets_qty: (r) => r.assets_qty,
  product_cost: (r) => r.product_cost,
  subtotal: (r) => r.subtotal,
};

const MATERIAL_GETTERS: SortGetters<MaterialLineItem> = {
  category: (r) => r.category_name || 'Sin categoría',
  date: (r) => r.date,
  scheduled_date: (r) => r.scheduled_date,
  partner: (r) => r.partner_name,
  picking: (r) => r.picking_name,
  reference: (r) => r.reference,
  description: (r) => r.description,
  qty: (r) => r.qty,
  unit_price: (r) => r.unit_price,
  subtotal: (r) => r.subtotal,
};

const OTHER_EXPENSE_GETTERS: SortGetters<OtherExpenseLineItem> = {
  expense: (r) => r.expense_name || `OE-${r.expense_id}`,
  date: (r) => r.date,
  project: (r) => r.project_name,
  total: (r) => r.total,
};

const SHIPMENT_GETTERS: SortGetters<ShipmentItem> = {
  name: (r) => r.name,
  vehicle: (r) => r.vehicle,
  origin: (r) => r.origin_project,
  destination: (r) => r.destination_project,
  driver: (r) => r.driver,
  km_initial: (r) => r.km_initial,
  km_final: (r) => r.km_final,
  price: (r) => r.price,
  qty: (r) => r.qty,
  total: (r) => r.total,
  date: (r) => r.date,
};

const PARTNER_ATTENDANCE_GETTERS: SortGetters<PartnerAttendanceItem> = {
  project: (r) => r.project_name,
  contract: (r) => r.contract_name,
  check_in: (r) => r.check_in,
  check_out: (r) => r.check_out,
  contract_in: (r) => r.contract_check_in_time,
  contract_out: (r) => r.contract_check_out_time,
  check_in_calc: (r) => r.check_in_calculated,
  check_out_calc: (r) => r.check_out_calculated,
  hour_cost: (r) => r.hour_cost,
  tiempo_total: (r) => r.tiempo_total,
  tiempo_calc: (r) => r.tiempo_total_calculado,
  note: (r) => r.note,
  total: (r) => r.total,
  use_calc: (r) => r.use_calculated_time,
};

const ATTENDANCE_GETTERS: SortGetters<AttendanceItem> = {
  job: (r) => r.job_name,
  employee: (r) => r.employee_name,
  check_in: (r) => r.check_in,
  check_out: (r) => r.check_out,
  project: (r) => r.project_name,
  project_out: (r) => r.project_out_name,
  de: (r) => r.de,
  ds: (r) => r.ds,
  almuerzo: (r) => r.almuerzo,
  comida: (r) => r.comida,
  note: (r) => r.note,
  festivo: (r) => r.festivo,
  ud: (r) => r.ud,
  mod: (r) => r.mod,
  total_hh: (r) => r.total_hh,
  moe: (r) => r.moe,
  mof: (r) => r.mof,
  t_extra: (r) => r.t_extra,
  dietas: (r) => r.dietas,
  hour_cost: (r) => r.hour_cost,
  employee_mo: (r) => r.employee_mo,
  employee_moe: (r) => r.employee_moe,
  total: (r) => r.total,
};

export default function DashboardPage() {
  const currentYear = new Date().getFullYear();

  // ── Inicialización desde localStorage ───────────────────────────────
  const [filterMode, setFilterMode] = useState<'origin' | 'month'>(() => {
    if (typeof window === 'undefined') return 'origin';
    return (localStorage.getItem('dash_filterMode') as 'origin' | 'month') ?? 'origin';
  });
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(() => {
    if (typeof window === 'undefined') return 6;
    const v = localStorage.getItem('dash_monthIndex');
    return v !== null ? Number(v) : new Date().getMonth() + 1;
  });
  const [selectedYear, setSelectedYear] = useState<number>(() => {
    if (typeof window === 'undefined') return currentYear;
    const v = localStorage.getItem('dash_year');
    return v !== null ? Number(v) : currentYear;
  });
  const [projects, setProjects] = useState<PortalProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | 'all'>(() => {
    if (typeof window === 'undefined') return 'all';
    const v = localStorage.getItem('dash_projectId');
    if (!v || v === 'all') return 'all';
    return Number(v);
  });
  const [projectSearchQuery, setProjectSearchQuery] = useState('');
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<number[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const v = localStorage.getItem('dash_companyIds');
      return v ? (JSON.parse(v) as number[]) : [];
    } catch { return []; }
  });
  const [companyDropdownOpen, setCompanyDropdownOpen] = useState(false);
  const [selectedStateNames, setSelectedStateNames] = useState<string[]>([]);

  // Responsables
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUserName, setCurrentUserName] = useState('');
  const [selectedManagerIds, setSelectedManagerIds] = useState<number[]>([]);
  const [managerDropdownOpen, setManagerDropdownOpen] = useState(false);

  // Encargado de obra (disponible para todos los usuarios)
  const [selectedForemanIds, setSelectedForemanIds] = useState<number[]>([]);
  const [foremanDropdownOpen, setForemanDropdownOpen] = useState(false);
  const [foremanSearchQuery, setForemanSearchQuery] = useState('');

  // ── Persistencia en localStorage ────────────────────────────────────
  useEffect(() => { localStorage.setItem('dash_filterMode', filterMode); }, [filterMode]);
  useEffect(() => { localStorage.setItem('dash_monthIndex', String(selectedMonthIndex)); }, [selectedMonthIndex]);
  useEffect(() => { localStorage.setItem('dash_year', String(selectedYear)); }, [selectedYear]);
  useEffect(() => { localStorage.setItem('dash_projectId', String(selectedProjectId)); }, [selectedProjectId]);
  useEffect(() => { localStorage.setItem('dash_companyIds', JSON.stringify(selectedCompanyIds)); }, [selectedCompanyIds]);
  const [materialsExpanded, setMaterialsExpanded] = useState(false);
  const [selectedMaterialCategory, setSelectedMaterialCategory] = useState('Todas');
  const [materialsViewMode, setMaterialsViewMode] = useState<'individual' | 'grouped'>('individual');
  const [expandedMaterialGroups, setExpandedMaterialGroups] = useState<string[]>([]);
  const [materialSearch, setMaterialSearch] = useState('');
  const [materialSearchQuery, setMaterialSearchQuery] = useState('');
  const [attendanceExpanded, setAttendanceExpanded] = useState(false);
  const [attendanceData, setAttendanceData] = useState<AttendanceData>({
    rows: [],
    summary: [],
    totalRecords: 0,
    totalHours: 0,
    totalAmount: 0,
  });
  const [partnerAttendanceExpanded, setPartnerAttendanceExpanded] = useState(false);
  const [partnerAttendanceData, setPartnerAttendanceData] = useState<PartnerAttendanceData>({
    rows: [],
    summary: [],
    totalRecords: 0,
    totalHours: 0,
    totalAmount: 0,
  });
  const [expandedAttendanceCompanies, setExpandedAttendanceCompanies] = useState<string[]>([]);
  const [expandedAttendancePartners, setExpandedAttendancePartners] = useState<string[]>([]);
  const [shipmentExpanded, setShipmentExpanded] = useState(false);
  const [shipmentData, setShipmentData] = useState<ShipmentData>({ rows: [], totalRecords: 0, totalAmount: 0 });
  const [otherExpenseExpanded, setOtherExpenseExpanded] = useState(false);
  const [otherExpenseData, setOtherExpenseData] = useState<OtherExpenseData>({ rows: [], totalRecords: 0, totalAmount: 0 });
  const [materialData, setMaterialData] = useState<MaterialData>({ rows: [], totalRecords: 0, totalAmount: 0 });
  const [invoicedExpanded, setInvoicedExpanded] = useState(false);
  const [invoicedData, setInvoicedData] = useState<InvoicedData>({ rows: [], totalRecords: 0, totalAmount: 0 });
  const [aappExpanded, setAappExpanded] = useState(false);
  const [aappData, setAappData] = useState<AappData>({ rows: [], totalRecords: 0, totalAmount: 0, prevMonthTotal: 0 });
  const [isRefreshingIndicators, setIsRefreshingIndicators] = useState(true);
  const [isExportingCenters, setIsExportingCenters] = useState(false);
  const refreshRequestRef = useRef(0);

  const selectedMonth = useMemo(() => monthOptions[selectedMonthIndex], [selectedMonthIndex]);
  const selectedMonthNumber = useMemo(() => selectedMonthIndex + 1, [selectedMonthIndex]);
  const requestMonth = useMemo(() => selectedMonthNumber, [selectedMonthNumber]);
  const yearOptions = useMemo(
    () => [currentYear - 2, currentYear - 1, currentYear, currentYear + 1],
    [currentYear],
  );

  // ── Compañías disponibles y proyectos filtrados ───────────────────────
  const companies = useMemo(() => {
    const seen = new Map<number, string>();
    projects.forEach((p) => {
      if (p.company_id && !seen.has(p.company_id)) {
        seen.set(p.company_id, p.company_name || `Compañía ${p.company_id}`);
      }
    });
    return Array.from(seen.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [projects]);

  const companyFilteredProjects = useMemo(() => {
    if (selectedCompanyIds.length === 0) return projects;
    return projects.filter((p) => p.company_id && selectedCompanyIds.includes(p.company_id));
  }, [projects, selectedCompanyIds]);

  const availableStateNames = useMemo(() => {
    const seen = new Set<string>();
    companyFilteredProjects.forEach((p) => { if (p.state_name) seen.add(p.state_name); });
    // En el orden de la obra; los estados que no estén en la lista van al final por nombre
    const rank = (name: string) => {
      const index = STATE_ORDER.indexOf(name.toLowerCase());
      return index === -1 ? STATE_ORDER.length : index;
    };
    return Array.from(seen).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  }, [companyFilteredProjects]);

  const availableManagers = useMemo(() => {
    const seen = new Map<number, string>();
    companyFilteredProjects.forEach((p) => {
      if (p.manager_id && !seen.has(p.manager_id)) seen.set(p.manager_id, p.manager_name);
    });
    return Array.from(seen.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [companyFilteredProjects]);

  const managerFilteredProjects = useMemo(() => {
    if (selectedManagerIds.length === 0) return companyFilteredProjects;
    return companyFilteredProjects.filter((p) => p.manager_id && selectedManagerIds.includes(p.manager_id));
  }, [companyFilteredProjects, selectedManagerIds]);

  const availableForemen = useMemo(() => {
    const seen = new Map<number, string>();
    companyFilteredProjects.forEach((p) => {
      if (p.foreman_id && !seen.has(p.foreman_id)) seen.set(p.foreman_id, p.foreman_name);
    });
    return Array.from(seen.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [companyFilteredProjects]);

  const foremanFilteredProjects = useMemo(() => {
    if (selectedForemanIds.length === 0) return managerFilteredProjects;
    return managerFilteredProjects.filter((p) => p.foreman_id && selectedForemanIds.includes(p.foreman_id));
  }, [managerFilteredProjects, selectedForemanIds]);

  const stateFilteredProjects = useMemo(() => {
    if (selectedStateNames.length === 0) return foremanFilteredProjects;
    return foremanFilteredProjects.filter((p) => selectedStateNames.includes(p.state_name));
  }, [foremanFilteredProjects, selectedStateNames]);

  // Si el proyecto seleccionado ya no está en los proyectos filtrados, resetear a 'all'
  useEffect(() => {
    if (projects.length === 0) return; // proyectos aún cargando
    if (selectedProjectId !== 'all' && !companyFilteredProjects.some((p) => p.id === selectedProjectId)) {
      setSelectedProjectId('all');
    }
  }, [projects.length, companyFilteredProjects, selectedProjectId]);

  const activeCompanyIds = useMemo(
    () => (selectedCompanyIds.length > 0 ? selectedCompanyIds : undefined),
    [selectedCompanyIds],
  );

  const activeStateProjectIds = useMemo(
    () => (selectedStateNames.length > 0 || selectedManagerIds.length > 0 || selectedForemanIds.length > 0
      ? stateFilteredProjects.map((p) => p.id)
      : undefined),
    [selectedStateNames, selectedManagerIds, selectedForemanIds, stateFilteredProjects],
  );
  const totalCostAmount = useMemo(
    () =>
      materialData.totalAmount +
      attendanceData.totalAmount +
      partnerAttendanceData.totalAmount +
      shipmentData.totalAmount +
      otherExpenseData.totalAmount,
    [
      materialData.totalAmount,
      attendanceData.totalAmount,
      partnerAttendanceData.totalAmount,
      shipmentData.totalAmount,
      otherExpenseData.totalAmount,
    ],
  );

  const aappDisplayAmount = useMemo(
    () => filterMode === 'month' ? aappData.totalAmount - aappData.prevMonthTotal : aappData.totalAmount,
    [filterMode, aappData.totalAmount, aappData.prevMonthTotal],
  );

  const resultAmount = useMemo(
    () => invoicedData.totalAmount - totalCostAmount + aappDisplayAmount,
    [invoicedData.totalAmount, totalCostAmount, aappDisplayAmount],
  );

  const marginPercent = useMemo(() => {
    if (!invoicedData.totalAmount) return 0;
    return (resultAmount / invoicedData.totalAmount) * 100 - 10;
  }, [invoicedData.totalAmount, resultAmount]);

  const kpisView = useMemo(
    () =>
      kpis.map((kpi) =>
        kpi.title === 'FACTURADO'
          ? {
              ...kpi,
              value: formatCompactAmount(invoicedData.totalAmount),
              subtitle: filterMode === 'origin' ? 'A origen' : 'Mes/año seleccionado',
            }
          : kpi.title === 'COSTE TOTAL CC'
            ? {
                ...kpi,
                value: formatCompactAmount(totalCostAmount),
                subtitle: 'Suma 5 centros de coste',
              }
          : kpi.title === 'AAPP'
            ? {
                ...kpi,
                value: formatCompactAmount(aappDisplayAmount),
                subtitle: filterMode === 'month' ? 'Mes − mes anterior' : 'Acumulado mes',
              }
          : kpi.title === 'RESULTADO'
            ? {
                ...kpi,
                value: formatCompactAmount(resultAmount),
                subtitle: 'Fact - Coste',
                valueColor: resultAmount >= 0 ? 'text-emerald-600' : 'text-rose-600',
              }
          : kpi.title === 'MN %'
            ? {
                ...kpi,
                value: `${marginPercent.toFixed(1)}%`,
                subtitle: 'Margen sobre facturado',
                valueColor: marginPercent >= 0 ? 'text-teal-600' : 'text-rose-600',
              }
          : kpi,
      ),
    [filterMode, invoicedData.totalAmount, totalCostAmount, aappData.totalAmount, aappDisplayAmount, resultAmount, marginPercent],
  );

  const costCentersView = useMemo(
    () =>
      costCenters.map((center) =>
        center.name === 'MATERIALES'
          ? {
              ...center,
              amount: formatCompactAmount(materialData.totalAmount),
            }
          : center.name === 'ASISTENCIAS'
          ? {
              ...center,
              amount: formatCompactAmount(attendanceData.totalAmount),
            }
          : center.name === 'ASIST. PARTNER'
            ? {
                ...center,
                amount: formatCompactAmount(partnerAttendanceData.totalAmount),
              }
          : center.name === 'VIAJES'
            ? {
                ...center,
                amount: formatCompactAmount(shipmentData.totalAmount),
              }
          : center.name === 'OTROS GASTOS'
            ? {
                ...center,
                amount: formatCompactAmount(otherExpenseData.totalAmount),
              }
          : center,
      ),
    [
      attendanceData.totalAmount,
      partnerAttendanceData.totalAmount,
      shipmentData.totalAmount,
      otherExpenseData.totalAmount,
      materialData.totalAmount,
    ],
  );

  const donutData = useMemo(
    () => [
      { label: 'Materiales', value: materialData.totalAmount, color: '#38bdf8' },
      { label: 'Asistencias', value: attendanceData.totalAmount, color: '#10b981' },
      { label: 'Asist. partner', value: partnerAttendanceData.totalAmount, color: '#f43f5e' },
      { label: 'Viajes', value: shipmentData.totalAmount, color: '#f59e0b' },
      { label: 'Otros gastos', value: otherExpenseData.totalAmount, color: '#9ca3af' },
    ],
    [
      materialData.totalAmount,
      attendanceData.totalAmount,
      partnerAttendanceData.totalAmount,
      shipmentData.totalAmount,
      otherExpenseData.totalAmount,
    ],
  );

  const projectBars = useMemo(() => {
    const buckets = new Map<string, { name: string; material: number; attendance: number; partner: number; shipment: number; other: number }>();

    const addBucket = (nameRaw: string, key: 'material' | 'attendance' | 'partner' | 'shipment' | 'other', amount: number) => {
      const name = nameRaw || 'Sin proyecto';
      // Usar el código de obra como clave para que las 5 fuentes de coste
      // se agrupen en la misma barra aunque el nombre completo difiera.
      const bucketKey = extractProjectCode(name);
      const current = buckets.get(bucketKey) || { name, material: 0, attendance: 0, partner: 0, shipment: 0, other: 0 };
      current[key] += amount;
      buckets.set(bucketKey, current);
    };

    materialData.rows.forEach((row) => addBucket(row.project_name, 'material', row.subtotal));
    attendanceData.rows.forEach((row) => addBucket(row.project_name, 'attendance', row.total));
    partnerAttendanceData.rows.forEach((row) => addBucket(row.project_name, 'partner', row.total));
    shipmentData.rows.forEach((row) => addBucket(row.destination_project || row.origin_project, 'shipment', row.total));
    otherExpenseData.rows.forEach((row) => addBucket(row.project_name, 'other', row.total));

    const dynamicBars = Array.from(buckets.values())
      .map((item) => ({ ...item, total: item.material + item.attendance + item.partner + item.shipment + item.other }))
      .sort((a, b) => b.total - a.total);

    // Con una obra concreta seleccionada, mostrar solo su barra (no las de otras obras sin datos).
    if (selectedProjectId !== 'all') {
      const selectedProject = projects.find((project) => project.id === selectedProjectId);
      const selectedCode = selectedProject ? extractProjectCode(selectedProject.code || selectedProject.display_name) : null;
      const filteredBars = selectedCode
        ? dynamicBars.filter((item) => extractProjectCode(item.name) === selectedCode)
        : dynamicBars;
      if (filteredBars.length > 0) return filteredBars;
    }

    if (dynamicBars.length > 0) return dynamicBars;

    return projectBarsFallback.map((item) => ({
      name: item.name,
      material: 0,
      attendance: item.values[0],
      partner: item.values[1],
      shipment: item.values[2],
      other: 0,
      total: item.values[0] + item.values[1] + item.values[2],
    }));
  }, [materialData.rows, attendanceData.rows, partnerAttendanceData.rows, shipmentData.rows, otherExpenseData.rows, selectedProjectId, projects]);

  const maxProjectTotal = useMemo(() => {
    if (projectBars.length === 0) return 1;
    return Math.max(...projectBars.map((item) => item.total), 1);
  }, [projectBars]);

  // Búsqueda en la descripción (con debounce): todas las palabras escritas deben aparecer
  useEffect(() => {
    const t = setTimeout(() => setMaterialSearchQuery(normalizeSearch(materialSearch)), 250);
    return () => clearTimeout(t);
  }, [materialSearch]);

  const materialRowsSearched = useMemo(() => {
    const words = materialSearchQuery.split(/\s+/).filter(Boolean);
    if (words.length === 0) return materialData.rows;
    return materialData.rows.filter((line) => {
      const text = normalizeSearch(line.description || '');
      return words.every((w) => text.includes(w));
    });
  }, [materialData.rows, materialSearchQuery]);

  const materialSearchTotal = useMemo(
    () => (materialSearchQuery ? materialRowsSearched.reduce((sum, line) => sum + line.subtotal, 0) : materialData.totalAmount),
    [materialSearchQuery, materialRowsSearched, materialData.totalAmount],
  );

  const materialCategories = useMemo(() => {
    const summary = new Map<string, { category: string; total: number; count: number }>();
    materialRowsSearched.forEach((line) => {
      const category = line.category_name || 'Sin categoría';
      const current = summary.get(category) || { category, total: 0, count: 0 };
      current.total += line.subtotal;
      current.count += 1;
      summary.set(category, current);
    });
    const list = Array.from(summary.values()).sort((a, b) => b.total - a.total);
    // La categoría seleccionada sigue visible aunque la búsqueda la deje sin líneas
    if (selectedMaterialCategory !== 'Todas' && !summary.has(selectedMaterialCategory)) {
      list.push({ category: selectedMaterialCategory, total: 0, count: 0 });
    }
    return list;
  }, [materialRowsSearched, selectedMaterialCategory]);

  const materialRowsView = useMemo(() => {
    if (selectedMaterialCategory === 'Todas') return materialRowsSearched;
    return materialRowsSearched.filter((line) => (line.category_name || 'Sin categoría') === selectedMaterialCategory);
  }, [materialRowsSearched, selectedMaterialCategory]);

  const materialTotalView = useMemo(() => {
    if (selectedMaterialCategory === 'Todas' && !materialSearchQuery) return materialData.totalAmount;
    return materialRowsView.reduce((sum, line) => sum + line.subtotal, 0);
  }, [selectedMaterialCategory, materialSearchQuery, materialData.totalAmount, materialRowsView]);

  const materialCountView = useMemo(() => {
    if (selectedMaterialCategory === 'Todas' && !materialSearchQuery) return materialData.totalRecords;
    return materialRowsView.length;
  }, [selectedMaterialCategory, materialSearchQuery, materialData.totalRecords, materialRowsView]);

  const groupedMaterialRows = useMemo(() => {
    const grouped = new Map<string, {
      key: string;
      category: string;
      product: string;
      qty: number;
      subtotal: number;
      lines: MaterialLineItem[];
    }>();

    materialRowsView.forEach((line) => {
      const category = line.category_name || 'Sin categoría';
      const product = line.product_name || 'Sin producto';
      const key = `${category}||${product}`;
      const current = grouped.get(key) || {
        key,
        category,
        product,
        qty: 0,
        subtotal: 0,
        lines: [],
      };
      current.qty += line.qty || 0;
      current.subtotal += line.subtotal || 0;
      current.lines.push(line);
      grouped.set(key, current);
    });

    return Array.from(grouped.values()).sort((a, b) => b.subtotal - a.subtotal);
  }, [materialRowsView]);

  const groupedMaterialCountView = useMemo(() => groupedMaterialRows.length, [groupedMaterialRows]);

  const groupedPartnerAttendanceRows = useMemo(() => {
    type PartnerGroup = {
      key: string;
      partner: string;
      hours: number;
      amount: number;
      rows: PartnerAttendanceItem[];
    };
    type CompanyGroup = {
      key: string;
      company: string;
      hours: number;
      amount: number;
      partners: PartnerGroup[];
    };

    const companies = new Map<string, CompanyGroup>();

    partnerAttendanceData.rows.forEach((row) => {
      const company = row.partner_parent || 'Sin empresa';
      const partner = row.partner_name || 'Sin partner';
      const partnerKey = `${company}||${partner}`;

      const companyGroup = companies.get(company) || {
        key: company,
        company,
        hours: 0,
        amount: 0,
        partners: [],
      };
      companyGroup.hours += row.hours || 0;
      companyGroup.amount += row.total || 0;

      let partnerGroup = companyGroup.partners.find((p) => p.key === partnerKey);
      if (!partnerGroup) {
        partnerGroup = { key: partnerKey, partner, hours: 0, amount: 0, rows: [] };
        companyGroup.partners.push(partnerGroup);
      }
      partnerGroup.hours += row.hours || 0;
      partnerGroup.amount += row.total || 0;
      partnerGroup.rows.push(row);

      companies.set(company, companyGroup);
    });

    return Array.from(companies.values())
      .map((c) => ({ ...c, partners: c.partners.sort((a, b) => b.amount - a.amount) }))
      .sort((a, b) => b.amount - a.amount);
  }, [partnerAttendanceData.rows]);

  // Orden por columna de cada tabla (clic en la cabecera)
  const [tableSorts, setTableSorts] = useState<Record<string, SortState | undefined>>({});
  const sortProps = (table: string) => ({
    sort: tableSorts[table],
    onSort: (key: string) => setTableSorts((prev) => ({ ...prev, [table]: nextSort(prev[table], key) })),
  });

  const invoicedRowsSorted = useMemo(
    () => sortRows(invoicedData.rows, tableSorts.invoiced, INVOICED_GETTERS),
    [invoicedData.rows, tableSorts.invoiced],
  );

  const aappRowsSorted = useMemo(() => {
    const sort = tableSorts.aapp;
    if (!sort) return aappData.rows;
    if (AAPP_GETTERS[sort.key]) return sortRows(aappData.rows, sort, AAPP_GETTERS);
    // Columna de línea: se ordenan las líneas de cada análisis y los análisis por su primera línea
    const lineGetter = AAPP_LINE_GETTERS[sort.key];
    const withSortedLines = aappData.rows.map((item) => ({
      ...item,
      lines: sortRows(item.lines ?? [], sort, AAPP_LINE_GETTERS),
    }));
    return sortRows(withSortedLines, sort, {
      [sort.key]: (item) => {
        const first = item.lines[0];
        if (first) return lineGetter(first);
        return sort.key === 'subtotal' ? item.subtotal : null;
      },
    });
  }, [aappData.rows, tableSorts.aapp]);

  const materialRowsSorted = useMemo(
    () => sortRows(materialRowsView, tableSorts.materials, MATERIAL_GETTERS),
    [materialRowsView, tableSorts.materials],
  );

  const groupedMaterialRowsSorted = useMemo(
    () => sortRows(groupedMaterialRows, tableSorts.materialGroups, {
      category: (g) => g.category,
      product: (g) => g.product,
      qty: (g) => g.qty,
      subtotal: (g) => g.subtotal,
    }),
    [groupedMaterialRows, tableSorts.materialGroups],
  );

  const otherExpenseRowsSorted = useMemo(
    () => sortRows(otherExpenseData.rows, tableSorts.otherExpenses, OTHER_EXPENSE_GETTERS),
    [otherExpenseData.rows, tableSorts.otherExpenses],
  );

  const shipmentRowsSorted = useMemo(
    () => sortRows(shipmentData.rows, tableSorts.shipments, SHIPMENT_GETTERS),
    [shipmentData.rows, tableSorts.shipments],
  );

  const attendanceRowsSorted = useMemo(
    () => sortRows(attendanceData.rows, tableSorts.attendance, ATTENDANCE_GETTERS),
    [attendanceData.rows, tableSorts.attendance],
  );

  useEffect(() => {
    const token = getToken();
    if (!token) return;

    apiMe(token).then((res) => {
      if (res.success && res.partner) {
        setIsAdmin(!!res.partner.portal_all_projects);
        setCurrentUserName(res.partner.name || '');
      }
    });

    apiProjects(token).then((res) => {
      if (!res.success || !res.projects?.length) return;
      setProjects(res.projects);
    });
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) return;

    const requestId = refreshRequestRef.current + 1;
    refreshRequestRef.current = requestId;

    Promise.all([
      apiInvoiced(token, selectedProjectId, requestMonth, filterMode, undefined, selectedYear, activeCompanyIds, activeStateProjectIds),
      apiMaterials(token, selectedProjectId, requestMonth, filterMode, undefined, selectedYear, activeCompanyIds, activeStateProjectIds),
      apiAttendances(token, selectedProjectId, requestMonth, filterMode, undefined, selectedYear, activeCompanyIds, activeStateProjectIds),
      apiPartnerAttendances(token, selectedProjectId, requestMonth, filterMode, undefined, selectedYear, activeCompanyIds, activeStateProjectIds),
      apiShipments(token, selectedProjectId, requestMonth, filterMode, undefined, selectedYear, activeCompanyIds, activeStateProjectIds),
      apiOtherExpenses(token, selectedProjectId, requestMonth, filterMode, undefined, selectedYear, activeCompanyIds, activeStateProjectIds),
    ])
      .then(([invoicedRes, materialsRes, attendanceRes, partnerAttendanceRes, shipmentsRes, otherExpensesRes]) => {
        if (refreshRequestRef.current !== requestId) return;

        setInvoicedData({
          rows: invoicedRes.success ? invoicedRes.invoices ?? [] : [],
          totalRecords: invoicedRes.success ? invoicedRes.total_records ?? 0 : 0,
          totalAmount: invoicedRes.success ? invoicedRes.total_amount ?? 0 : 0,
        });

        setMaterialData({
          rows: materialsRes.success ? materialsRes.lines ?? [] : [],
          totalRecords: materialsRes.success ? materialsRes.total_records ?? 0 : 0,
          totalAmount: materialsRes.success ? materialsRes.total_amount ?? 0 : 0,
        });

        setAttendanceData({
          rows: attendanceRes.success ? attendanceRes.attendances ?? [] : [],
          summary: attendanceRes.success ? attendanceRes.employee_summary ?? [] : [],
          totalRecords: attendanceRes.success ? attendanceRes.total_records ?? 0 : 0,
          totalHours: attendanceRes.success ? attendanceRes.total_hours ?? 0 : 0,
          totalAmount: attendanceRes.success ? attendanceRes.total_amount ?? 0 : 0,
        });

        setPartnerAttendanceData({
          rows: partnerAttendanceRes.success ? partnerAttendanceRes.partner_attendances ?? [] : [],
          summary: partnerAttendanceRes.success ? partnerAttendanceRes.partner_summary ?? [] : [],
          totalRecords: partnerAttendanceRes.success ? partnerAttendanceRes.total_records ?? 0 : 0,
          totalHours: partnerAttendanceRes.success ? partnerAttendanceRes.total_hours ?? 0 : 0,
          totalAmount: partnerAttendanceRes.success ? partnerAttendanceRes.total_amount ?? 0 : 0,
        });

        setShipmentData({
          rows: shipmentsRes.success ? shipmentsRes.shipments ?? [] : [],
          totalRecords: shipmentsRes.success ? shipmentsRes.total_records ?? 0 : 0,
          totalAmount: shipmentsRes.success ? shipmentsRes.total_amount ?? 0 : 0,
        });

        setOtherExpenseData({
          rows: otherExpensesRes.success ? otherExpensesRes.lines ?? [] : [],
          totalRecords: otherExpensesRes.success ? otherExpensesRes.total_records ?? 0 : 0,
          totalAmount: otherExpensesRes.success ? otherExpensesRes.total_amount ?? 0 : 0,
        });
      })
      .catch(() => {
        if (refreshRequestRef.current !== requestId) return;
        setInvoicedData({ rows: [], totalRecords: 0, totalAmount: 0 });
        setMaterialData({ rows: [], totalRecords: 0, totalAmount: 0 });
        setAttendanceData({ rows: [], summary: [], totalRecords: 0, totalHours: 0, totalAmount: 0 });
        setPartnerAttendanceData({ rows: [], summary: [], totalRecords: 0, totalHours: 0, totalAmount: 0 });
        setShipmentData({ rows: [], totalRecords: 0, totalAmount: 0 });
        setOtherExpenseData({ rows: [], totalRecords: 0, totalAmount: 0 });
      })
      .finally(() => {
        if (refreshRequestRef.current !== requestId) return;
        setIsRefreshingIndicators(false);
      });
  }, [selectedProjectId, requestMonth, filterMode, selectedYear, activeCompanyIds, activeStateProjectIds]);

  useEffect(() => {
    const token = getToken();
    if (!token) return;

    apiPickingAnalyses(token, selectedProjectId, requestMonth, 'month', undefined, selectedYear, activeCompanyIds, activeStateProjectIds)
      .then((res) => {
        setAappData({
          rows: res.success ? res.analyses ?? [] : [],
          totalRecords: res.success ? res.total_records ?? 0 : 0,
          totalAmount: res.success ? res.total_amount ?? 0 : 0,
          prevMonthTotal: res.success ? res.prev_month_total ?? 0 : 0,
        });
      })
      .catch(() => {
        setAappData({ rows: [], totalRecords: 0, totalAmount: 0, prevMonthTotal: 0 });
      });
  }, [selectedProjectId, requestMonth, selectedYear, activeCompanyIds, activeStateProjectIds]);

  async function handleExportCostCentersXlsx() {
    const hasData =
      materialData.rows.length > 0 ||
      attendanceData.rows.length > 0 ||
      partnerAttendanceData.rows.length > 0 ||
      shipmentData.rows.length > 0 ||
      otherExpenseData.rows.length > 0;

    if (!hasData) return;

    setIsExportingCenters(true);
    try {
      const workbook = utils.book_new();

      const materialsRows = materialData.rows.map((line) => ({
        ID: line.id,
        Categoria: line.category_name || 'Sin categoría',
        Fecha: formatDateTime(line.date),
        'Fecha prevista': formatDateTime(line.scheduled_date),
        Albaran: line.picking_name || '—',
        Referencia: line.reference || '—',
        Proveedor: line.partner_name || '—',
        Proyecto: line.project_name || '—',
        Producto: line.product_name || '—',
        Descripcion: line.description || '—',
        Cantidad: line.qty,
        Unidad: line.uom_name || '',
        Coste: line.unit_price,
        Subtotal: line.subtotal,
      }));

      const attendancesRows = attendanceData.rows.map((row) => ({
        ID: row.id,
        'Cód. BIM': row.code_bim || '—',
        Puesto: row.job_name || '—',
        Empleado: row.employee_name || '—',
        'Proyecto entrada': row.project_name || '—',
        'Proyecto salida': row.project_out_name || '—',
        Entrada: formatDateTime(row.check_in),
        Salida: formatDateTime(row.check_out),
        DE: row.de || '—',
        DS: row.ds || '—',
        Almuerzo: row.almuerzo ? 'Sí' : 'No',
        Comida: row.comida ? 'Sí' : 'No',
        Festivo: row.festivo ? 'Sí' : 'No',
        Nota: row.note || '—',
        Horas: row.hours,
        'HH totales': row.total_hh,
        UD: row.ud,
        MOD: row.mod,
        'MOE (€)': row.moe,
        'MOF (€)': row.mof,
        'Horas extra': row.t_extra,
        'Dietas (€)': row.dietas,
        'EUR por hora': row.hour_cost,
        'MO empleado (€)': row.employee_mo,
        'MOE empleado (€)': row.employee_moe,
        Total: row.total,
      }));

      const partnerAttendancesRows = partnerAttendanceData.rows.map((row) => ({
        ID: row.id,
        Partner: row.partner_name || '—',
        'Empresa partner': row.partner_parent || '—',
        Contrato: row.contract_name || '—',
        Proyecto: row.project_name || '—',
        Entrada: formatDateTime(row.check_in),
        Salida: formatDateTime(row.check_out),
        'Hora entrada contrato': row.contract_check_in_time,
        'Hora salida contrato': row.contract_check_out_time,
        'Entrada calculada': formatDateTime(row.check_in_calculated),
        'Salida calculada': formatDateTime(row.check_out_calculated),
        'Usar tiempo calculado': row.use_calculated_time ? 'Sí' : 'No',
        Horas: row.hours,
        'Tiempo total': row.tiempo_total,
        'Tiempo calculado': row.tiempo_total_calculado,
        Nota: row.note || '—',
        'EUR por hora': row.hour_cost,
        Total: row.total,
      }));

      const shipmentsRows = shipmentData.rows.map((row) => ({
        ID: row.id,
        Codigo: row.name || `SHIP-${row.id}`,
        Fecha: formatDateTime(row.date),
        Origen: row.origin_project || '—',
        Destino: row.destination_project || '—',
        Vehiculo: row.vehicle || '—',
        Conductor: row.driver || '—',
        'KM inicial': row.km_initial,
        'KM final': row.km_final,
        'KM recorridos': row.km_final - row.km_initial,
        Cantidad: row.qty,
        'Precio unitario': row.price,
        Total: row.total,
      }));

      const otherExpensesRows = otherExpenseData.rows.map((row) => ({
        ID: row.id,
        Gasto: row.expense_name || `OE-${row.expense_id}`,
        Fecha: formatDate(row.date),
        Proyecto: row.project_name || '—',
        Total: row.total,
      }));

      const summaryRows = [
        { Centro: 'Materiales', Registros: materialData.totalRecords, Importe: materialData.totalAmount },
        { Centro: 'Asistencias', Registros: attendanceData.totalRecords, Importe: attendanceData.totalAmount },
        { Centro: 'Asist. partner', Registros: partnerAttendanceData.totalRecords, Importe: partnerAttendanceData.totalAmount },
        { Centro: 'Viajes', Registros: shipmentData.totalRecords, Importe: shipmentData.totalAmount },
        { Centro: 'Otros gastos', Registros: otherExpenseData.totalRecords, Importe: otherExpenseData.totalAmount },
      ];

      utils.book_append_sheet(workbook, utils.json_to_sheet(summaryRows), 'Resumen');
      utils.book_append_sheet(workbook, utils.json_to_sheet(materialsRows), 'Materiales');
      utils.book_append_sheet(workbook, utils.json_to_sheet(attendancesRows), 'Asistencias');
      utils.book_append_sheet(workbook, utils.json_to_sheet(partnerAttendancesRows), 'Asist_partner');
      utils.book_append_sheet(workbook, utils.json_to_sheet(shipmentsRows), 'Viajes');
      utils.book_append_sheet(workbook, utils.json_to_sheet(otherExpensesRows), 'Otros_gastos');

      const projectName =
        selectedProjectId === 'all'
          ? 'todas-obras'
          : projects.find((project) => project.id === selectedProjectId)?.code || String(selectedProjectId);
      const periodLabel = filterMode === 'origin' ? `origen-m${selectedMonthNumber}` : `mes-${selectedMonthNumber}-${selectedYear}`;
      const filename = `centros-coste_${projectName}_${periodLabel}.xlsx`;

      writeFileXLSX(workbook, filename);
    } finally {
      setIsExportingCenters(false);
    }
  }

  return (
    <section className="w-full space-y-4 rounded-2xl border border-slate-200 bg-gradient-to-b from-white to-slate-50 p-4 text-slate-900 shadow-lg shadow-slate-200/70 md:p-5">
      <article className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 text-lg font-bold text-blue-700">
            <span className="inline-flex h-4 w-4 rounded-sm bg-slate-900" />
            <span>ObraControl</span>
          </div>

          {/* ── Selector de compañía ─────────────────────────────── */}
          {companies.length > 1 && (
            <div className="relative flex-1">
              <button
                type="button"
                onClick={() => setCompanyDropdownOpen((open) => !open)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${
                  selectedCompanyIds.length > 0
                    ? 'border-blue-400 bg-blue-50 text-blue-700'
                    : 'border-slate-300 bg-white text-slate-600'
                }`}
              >
                <span className="truncate">
                  {selectedCompanyIds.length === 0
                    ? 'Todas las compañías'
                    : selectedCompanyIds.length === 1
                      ? (companies.find((c) => c.id === selectedCompanyIds[0])?.name ?? 'Compañía')
                      : `${selectedCompanyIds.length} compañías`}
                </span>
                <span className="shrink-0 text-xs text-slate-400">{companyDropdownOpen ? '▲' : '▼'}</span>
              </button>
              {companyDropdownOpen && (
                <div className="absolute left-0 top-full z-50 mt-1 w-64 rounded-lg border border-slate-200 bg-white shadow-lg">
                  <div className="p-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Filtrar por compañía</span>
                    {selectedCompanyIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCompanyIds([]);
                          setIsRefreshingIndicators(true);
                        }}
                        className="text-xs text-blue-600 hover:underline"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                  <ul className="max-h-60 overflow-y-auto py-1">
                    {companies.map((company) => {
                      const checked = selectedCompanyIds.includes(company.id);
                      return (
                        <li key={company.id}>
                          <label className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setIsRefreshingIndicators(true);
                                setSelectedCompanyIds((prev) =>
                                  checked
                                    ? prev.filter((id) => id !== company.id)
                                    : [...prev, company.id],
                                );
                              }}
                              className="h-4 w-4 rounded accent-blue-600"
                            />
                            <span className="truncate">{company.name}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              {/* Overlay para cerrar al hacer click fuera */}
              {companyDropdownOpen && (
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setCompanyDropdownOpen(false)}
                />
              )}
            </div>
          )}

          {/* ── Selector de responsable ──────────────────────────── */}
          <div className="relative flex-1">
            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={() => setManagerDropdownOpen((v) => !v)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${
                    selectedManagerIds.length > 0
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                      : 'border-slate-300 bg-white text-slate-600'
                  }`}
                >
                  <span className="truncate">
                    {selectedManagerIds.length === 0
                      ? 'Todos los responsables'
                      : selectedManagerIds.length === 1
                        ? (availableManagers.find((m) => m.id === selectedManagerIds[0])?.name ?? 'Responsable')
                        : `${selectedManagerIds.length} responsables`}
                  </span>
                  <span className="shrink-0 text-xs text-slate-400">{managerDropdownOpen ? '▲' : '▼'}</span>
                </button>
                {managerDropdownOpen && (
                  <div className="absolute left-0 top-full z-50 mt-1 w-72 rounded-lg border border-slate-200 bg-white shadow-lg">
                    <div className="p-2 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Filtrar por responsable</span>
                      {selectedManagerIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => { setSelectedManagerIds([]); setIsRefreshingIndicators(true); }}
                          className="text-xs text-emerald-600 hover:underline"
                        >
                          Limpiar
                        </button>
                      )}
                    </div>
                    <ul className="max-h-64 overflow-y-auto py-1">
                      {availableManagers.map((mgr) => {
                        const checked = selectedManagerIds.includes(mgr.id);
                        return (
                          <li key={mgr.id}>
                            <label className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  setIsRefreshingIndicators(true);
                                  setSelectedManagerIds((prev) =>
                                    checked ? prev.filter((id) => id !== mgr.id) : [...prev, mgr.id],
                                  );
                                }}
                                className="h-4 w-4 rounded accent-emerald-600"
                              />
                              <span className="truncate">{mgr.name}</span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
                {managerDropdownOpen && (
                  <div className="fixed inset-0 z-40" onClick={() => setManagerDropdownOpen(false)} />
                )}
              </>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-500">
                <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                <span className="truncate font-medium">{currentUserName || 'Mi responsable'}</span>
              </div>
            )}
          </div>

          {/* ── Selector de encargado de obra (disponible para todos los usuarios) ── */}
          <div className="relative flex-1">
            <button
              type="button"
              onClick={() => { setForemanDropdownOpen((v) => !v); setForemanSearchQuery(''); }}
              className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${
                selectedForemanIds.length > 0
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                  : 'border-slate-300 bg-white text-slate-600'
              }`}
            >
              <span className="truncate">
                {selectedForemanIds.length === 0
                  ? 'Todos los encargados'
                  : selectedForemanIds.length === 1
                    ? (availableForemen.find((f) => f.id === selectedForemanIds[0])?.name ?? 'Encargado')
                    : `${selectedForemanIds.length} encargados`}
              </span>
              <span className="shrink-0 text-xs text-slate-400">{foremanDropdownOpen ? '▲' : '▼'}</span>
            </button>
            {foremanDropdownOpen && (
              <div className="absolute left-0 top-full z-50 mt-1 w-72 rounded-lg border border-slate-200 bg-white shadow-lg">
                <div className="p-2 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Filtrar por encargado de obra</span>
                  {selectedForemanIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => { setSelectedForemanIds([]); setIsRefreshingIndicators(true); }}
                      className="text-xs text-emerald-600 hover:underline"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
                <div className="p-2 border-b border-slate-100">
                  <input
                    autoFocus
                    type="text"
                    value={foremanSearchQuery}
                    onChange={(e) => setForemanSearchQuery(e.target.value)}
                    placeholder="Buscar encargado..."
                    className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm outline-none focus:border-emerald-400"
                  />
                </div>
                <ul className="max-h-64 overflow-y-auto py-1">
                  {availableForemen.length === 0 && (
                    <li className="px-3 py-2 text-sm text-slate-400">No hay encargados disponibles.</li>
                  )}
                  {availableForemen.filter((foreman) => {
                    const q = foremanSearchQuery.toLowerCase();
                    return !q || foreman.name.toLowerCase().includes(q);
                  }).map((foreman) => {
                    const checked = selectedForemanIds.includes(foreman.id);
                    return (
                      <li key={foreman.id}>
                        <label className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setIsRefreshingIndicators(true);
                              setSelectedForemanIds((prev) =>
                                checked ? prev.filter((id) => id !== foreman.id) : [...prev, foreman.id],
                              );
                            }}
                            className="h-4 w-4 rounded accent-emerald-600"
                          />
                          <span className="truncate">{foreman.name}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {foremanDropdownOpen && (
              <div className="fixed inset-0 z-40" onClick={() => setForemanDropdownOpen(false)} />
            )}
          </div>

          <div className="flex items-center gap-2">
            <label className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-bold text-slate-700">
              <span className="sr-only">Mes</span>
              <select
                translate="no"
                value={selectedMonthIndex}
                onChange={(event) => {
                  setIsRefreshingIndicators(true);
                  setSelectedMonthIndex(Number(event.target.value));
                }}
                className="bg-transparent px-2 py-1 outline-none"
              >
                {monthOptions.map((label, index) => (
                  <option translate="no" key={index} value={index}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-bold text-slate-700">
              <span className="sr-only">Año</span>
              <select
                value={selectedYear}
                onChange={(event) => {
                setIsRefreshingIndicators(true);
                setSelectedYear(Number(event.target.value));
              }}
                className="bg-transparent px-2 py-1 outline-none"
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="mt-3 grid gap-2 lg:grid-cols-[minmax(0,1fr)_auto_auto]">
          {/* Filtro de estados de obra */}
          {availableStateNames.length > 0 && (
            <div className="mb-1 flex flex-wrap gap-1.5">
              {availableStateNames.map((state) => {
                const active = selectedStateNames.includes(state);
                return (
                  <button
                    key={state}
                    type="button"
                    onClick={() => {
                      setIsRefreshingIndicators(true);
                      setSelectedStateNames((prev) =>
                        active ? prev.filter((s) => s !== state) : [...prev, state]
                      );
                    }}
                    className={`rounded-full border px-3 py-0.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-blue-500 bg-blue-100 text-blue-700'
                        : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {state}
                  </button>
                );
              })}
              {selectedStateNames.length > 0 && (
                <button
                  type="button"
                  onClick={() => { setIsRefreshingIndicators(true); setSelectedStateNames([]); }}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 text-xs text-slate-400 hover:text-slate-600 transition-colors"
                >
                  Limpiar
                </button>
              )}
            </div>
          )}
          <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_auto_auto]">
          <div className="relative">
            <button
              type="button"
              onClick={() => { if (!isRefreshingIndicators) { setProjectDropdownOpen((o) => !o); setProjectSearchQuery(''); } }}
              disabled={isRefreshingIndicators}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 text-left flex items-center justify-between gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <span className="truncate">
                {selectedProjectId === 'all'
                  ? 'Todas las obras'
                  : (stateFilteredProjects.find((p) => p.id === selectedProjectId)?.display_name ?? 'Todas las obras')}
              </span>
              <span className="shrink-0 text-xs text-slate-400">{projectDropdownOpen ? '▲' : '▼'}</span>
            </button>
            {projectDropdownOpen && (
              <div className="absolute left-0 top-full z-50 mt-1 w-full min-w-[260px] rounded-lg border border-slate-200 bg-white shadow-lg">
                <div className="p-2 border-b border-slate-100">
                  <input
                    autoFocus
                    type="text"
                    value={projectSearchQuery}
                    onChange={(e) => setProjectSearchQuery(e.target.value)}
                    placeholder="Buscar por código o nombre..."
                    className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm outline-none focus:border-blue-400"
                  />
                </div>
                <ul className="max-h-64 overflow-y-auto py-1">
                  <li>
                    <button type="button" onClick={() => { setIsRefreshingIndicators(true); setSelectedProjectId('all'); setProjectDropdownOpen(false); }}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-50 ${selectedProjectId === 'all' ? 'font-semibold text-blue-700' : 'text-slate-700'}`}>
                      Todas las obras
                    </button>
                  </li>
                  {(stateFilteredProjects.length ? stateFilteredProjects : []).filter((p) => {
                    const q = projectSearchQuery.toLowerCase();
                    return !q || p.display_name.toLowerCase().includes(q);
                  }).map((project) => (
                    <li key={project.id}>
                      <button type="button" onClick={() => { setIsRefreshingIndicators(true); setSelectedProjectId(project.id); setProjectDropdownOpen(false); }}
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-50 ${selectedProjectId === project.id ? 'font-semibold text-blue-700 bg-blue-50' : 'text-slate-700'}`}>
                        {project.is_manager ? '👑 ' : ''}{project.display_name}{project.state_name ? ` (${project.state_name})` : ''}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {projectDropdownOpen && <div className="fixed inset-0 z-40" onClick={() => setProjectDropdownOpen(false)} />}
          </div>

          <button
            type="button"
            onClick={() => {
              setIsRefreshingIndicators(true);
              setFilterMode('origin');
              setSelectedMaterialCategory('Todas');
            }}
            className={`rounded-lg border px-4 py-2 text-sm font-bold ${
              filterMode === 'origin'
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            A origen
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRefreshingIndicators(true);
              setFilterMode('month');
              setSelectedMaterialCategory('Todas');
            }}
            className={`rounded-lg border px-4 py-2 text-sm font-bold ${
              filterMode === 'month'
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            Mes
          </button>
          </div>
        </div>

      </article>

      <div className="relative">
        {isRefreshingIndicators && (
          <div className="absolute inset-0 z-30 flex items-start justify-center rounded-xl bg-white/70 pt-8 backdrop-blur-[1px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
              Actualizando indicadores...
            </div>
          </div>
        )}

        <div className={`space-y-4 ${isRefreshingIndicators ? 'pointer-events-none' : ''}`}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {kpisView.map((kpi) =>
              kpi.title === 'FACTURADO' ? (
                <article key={kpi.title} className={`rounded-xl border border-slate-200 p-0 shadow-sm ${kpi.tone}`}>
                  <button
                    type="button"
                    onClick={() => setInvoicedExpanded((current) => !current)}
                    className="flex w-full items-center justify-between p-4 text-left"
                  >
                    <div>
                      <p className="text-xs font-bold tracking-wide text-slate-500">{kpi.title}</p>
                      <p translate="no" className={`mt-1 text-3xl font-extrabold tracking-tight ${kpi.valueColor}`}>{kpi.value}</p>
                      <p className="text-sm font-medium text-slate-500">{kpi.subtitle}</p>
                    </div>
                    <span className="text-lg text-slate-400">{invoicedExpanded ? '⌄' : '›'}</span>
                  </button>
                </article>
              ) : kpi.title === 'AAPP' ? (
                <article key={kpi.title} className={`rounded-xl border border-slate-200 p-0 shadow-sm ${kpi.tone}`}>
                  <button
                    type="button"
                    onClick={() => setAappExpanded((current) => !current)}
                    className="flex w-full items-center justify-between p-4 text-left"
                  >
                    <div>
                      <p className="text-xs font-bold tracking-wide text-slate-500">{kpi.title}</p>
                      <p translate="no" className={`mt-1 text-3xl font-extrabold tracking-tight ${kpi.valueColor}`}>{kpi.value}</p>
                      <p className="text-sm font-medium text-slate-500">{kpi.subtitle}</p>
                    </div>
                    <span className="text-lg text-slate-400">{aappExpanded ? '⌄' : '›'}</span>
                  </button>
                </article>
              ) : (
                <article key={kpi.title} className={`rounded-xl border border-slate-200 p-4 shadow-sm ${kpi.tone}`}>
                  <p className="text-xs font-bold tracking-wide text-slate-500">{kpi.title}</p>
                  <p translate="no" className={`mt-1 text-3xl font-extrabold tracking-tight ${kpi.valueColor}`}>{kpi.value}</p>
                  <p className="text-sm font-medium text-slate-500">{kpi.subtitle}</p>
                </article>
              ),
            )}
          </div>

          {invoicedExpanded && (
            <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700">Facturas de venta</h3>
                <p className="text-xs font-semibold text-slate-500">
                  {invoicedData.totalRecords} registros · {formatCurrency(invoicedData.totalAmount)}
                </p>
              </div>

              <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-600">
                    <tr>
                      <SortableTh sortKey="name" {...sortProps('invoiced')} className="px-3 py-2">Factura</SortableTh>
                      <SortableTh sortKey="date" {...sortProps('invoiced')} className="px-3 py-2">Fecha</SortableTh>
                      <SortableTh sortKey="customer" {...sortProps('invoiced')} className="px-3 py-2">Cliente</SortableTh>
                      <SortableTh sortKey="project" {...sortProps('invoiced')} className="px-3 py-2">Proyecto</SortableTh>
                      <SortableTh sortKey="total" {...sortProps('invoiced')} className="px-3 py-2 text-right whitespace-nowrap">Base imp.</SortableTh>
                    </tr>
                  </thead>
                  <tbody>
                    {invoicedData.rows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-4 text-center text-sm text-slate-500">
                          No hay facturas para el filtro actual.
                        </td>
                      </tr>
                    ) : (
                      invoicedRowsSorted.map((invoice) => (
                        <tr key={invoice.id} className="border-t border-slate-100 text-slate-700">
                          <td className="px-3 py-2 font-semibold text-slate-700">{invoice.name || `INV-${invoice.id}`}</td>
                          <td className="px-3 py-2">{formatDate(invoice.date)}</td>
                          <td className="px-3 py-2">{invoice.customer_name || '—'}</td>
                          <td className="px-3 py-2">{invoice.project_name || '—'}</td>
                          <td className="px-3 py-2 text-right font-semibold whitespace-nowrap">{formatCurrency(invoice.total)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </article>
          )}

          {aappExpanded && (
            <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700">Analisis de albaran (AAPP)</h3>
                <p className="text-xs font-semibold text-slate-500">
                  {aappData.totalRecords} registros · {formatCurrency(aappData.totalAmount)}
                </p>
              </div>

              <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-600">
                    <tr>
                      <SortableTh sortKey="name" {...sortProps('aapp')} className="px-3 py-2">Código</SortableTh>
                      <SortableTh sortKey="project" {...sortProps('aapp')} className="px-3 py-2">Proyecto</SortableTh>
                      <SortableTh sortKey="end_date" {...sortProps('aapp')} className="px-3 py-2">Fecha fin</SortableTh>
                      <SortableTh sortKey="created_by" {...sortProps('aapp')} className="px-3 py-2">Creado</SortableTh>
                      <SortableTh sortKey="create_date" {...sortProps('aapp')} className="px-3 py-2">Fecha creación</SortableTh>
                      <SortableTh sortKey="note" {...sortProps('aapp')} className="px-3 py-2">Nota</SortableTh>
                      <SortableTh sortKey="assets_qty" {...sortProps('aapp')} className="px-3 py-2 text-right">Cant. Activo</SortableTh>
                      <SortableTh sortKey="product_cost" {...sortProps('aapp')} className="px-3 py-2 text-right">Costo unit.</SortableTh>
                      <SortableTh sortKey="subtotal" {...sortProps('aapp')} className="px-3 py-2 text-right">Total parcial</SortableTh>
                    </tr>
                  </thead>
                  <tbody>
                    {aappData.rows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-3 py-4 text-center text-sm text-slate-500">
                          No hay análisis para el filtro actual.
                        </td>
                      </tr>
                    ) : (
                      aappRowsSorted.map((analysis) =>
                        (analysis.lines ?? []).length > 0 ? (
                          (analysis.lines ?? []).map((line, idx) => (
                            <tr key={`${analysis.id}-${idx}`} className="border-t border-slate-100 text-slate-700">
                              {idx === 0 ? (
                                <>
                                  <td className="px-3 py-2 font-semibold" rowSpan={(analysis.lines ?? []).length}>{analysis.name}</td>
                                  <td className="px-3 py-2" rowSpan={(analysis.lines ?? []).length}>{analysis.project_name || '—'}</td>
                                  <td className="px-3 py-2" rowSpan={(analysis.lines ?? []).length}>{formatDate(analysis.end_date)}</td>
                                  <td className="px-3 py-2" rowSpan={(analysis.lines ?? []).length}>{analysis.created_by || '—'}</td>
                                  <td className="px-3 py-2" rowSpan={(analysis.lines ?? []).length}>{formatDateTime(analysis.create_date)}</td>
                                </>
                              ) : null}
                              <td className="px-3 py-2">{line.note || '—'}</td>
                              <td className="px-3 py-2 text-right">{line.assets_qty}</td>
                              <td className="px-3 py-2 text-right whitespace-nowrap">{formatCurrency(line.product_cost)}</td>
                              <td className="px-3 py-2 text-right whitespace-nowrap">{formatCurrency(line.subtotal)}</td>
                            </tr>
                          ))
                        ) : (
                          <tr key={analysis.id} className="border-t border-slate-100 text-slate-700">
                            <td className="px-3 py-2 font-semibold">{analysis.name}</td>
                            <td className="px-3 py-2">{analysis.project_name || '—'}</td>
                            <td className="px-3 py-2">{formatDate(analysis.end_date)}</td>
                            <td className="px-3 py-2">{analysis.created_by || '—'}</td>
                            <td className="px-3 py-2">{formatDateTime(analysis.create_date)}</td>
                            <td className="px-3 py-2">—</td>
                            <td className="px-3 py-2 text-right">—</td>
                            <td className="px-3 py-2 text-right whitespace-nowrap">—</td>
                            <td className="px-3 py-2 text-right whitespace-nowrap">{formatCurrency(analysis.subtotal)}</td>
                          </tr>
                        )
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </article>
          )}

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Centros de coste - {filterMode === 'origin' ? 'a origen' : 'mes seleccionado'} - clic para ver registros
              </p>
              <button
                type="button"
                onClick={handleExportCostCentersXlsx}
                disabled={isExportingCenters}
                className="inline-flex items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                title="Exportar todas las líneas individuales de cada centro de coste"
              >
                <span>Exportar XLSX</span>
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-5">
              {costCentersView.map((center) => (
                <article key={center.name} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
                  <p translate="no" className="text-xs font-bold text-slate-600">{center.name}</p>
                  <p translate="no" className={`mt-0.5 text-3xl font-extrabold ${center.color.replace('bg-', 'text-')}`}>{center.amount}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{center.cte} cte • {center.fact} fact.</p>
                  <div className="mt-1.5 h-0.5 overflow-hidden rounded bg-slate-200">
                    <div className={`h-full ${center.color}`} style={{ width: center.cte }} />
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
            <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-1">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700">Distribución CC</h3>
              <div className="mt-4 flex justify-center pb-2">
                <div className="relative h-52 w-52">
                  <svg viewBox="0 0 200 200" className="h-52 w-52 -rotate-90">
                    {(() => {
                      const radius = 56;
                      const circumference = 2 * Math.PI * radius;
                      const total = Math.max(donutData.reduce((sum, item) => sum + item.value, 0), 1);
                      let offset = 0;

                      return donutData.map((item) => {
                        const segment = (item.value / total) * circumference;
                        const circle = (
                          <circle
                            key={item.label}
                            cx="100"
                            cy="100"
                            r={radius}
                            fill="none"
                            stroke={item.color}
                            strokeWidth="30"
                            strokeDasharray={`${segment} ${circumference}`}
                            strokeDashoffset={-offset}
                            style={{ transition: 'stroke-dasharray 700ms ease' }}
                          />
                        );
                        offset += segment;
                        return circle;
                      });
                    })()}
                  </svg>
                  <div className="absolute inset-[34%] rounded-full border border-slate-200 bg-white" />
                </div>
              </div>
              <div className="mt-3 space-y-1.5">
                {donutData.map((item) => (
                  <div key={item.label} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: item.color }} />
                      <span className="font-medium text-slate-600">{item.label}</span>
                    </div>
                    <span className="font-semibold text-slate-700">{formatCurrency(item.value)}</span>
                  </div>
                ))}
              </div>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700">CC origen por obra</h3>
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-sky-400" />Materiales</span>
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500" />Asistencias</span>
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-rose-500" />Asist. partner</span>
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-500" />Viajes</span>
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-zinc-400" />Otros gastos</span>
                </div>
              </div>
              <div className="mt-4 flex h-56 gap-2">
                <div className="flex w-10 flex-col justify-between py-2 text-right text-[10px] font-semibold text-slate-500">
                  <span>{formatAxisAmount(maxProjectTotal)}</span>
                  <span>{formatAxisAmount(maxProjectTotal * 0.75)}</span>
                  <span>{formatAxisAmount(maxProjectTotal * 0.5)}</span>
                  <span>{formatAxisAmount(maxProjectTotal * 0.25)}</span>
                  <span>0</span>
                </div>

                <div className="flex-1 overflow-x-auto rounded-lg border border-slate-200">
                  <div
                    className="h-full bg-[linear-gradient(to_right,rgba(148,163,184,0.25)_1px,transparent_1px),linear-gradient(to_top,rgba(148,163,184,0.25)_1px,transparent_1px)] bg-[size:40px_100%,100%_44px] p-3"
                    style={{ width: `${Math.max(projectBars.length * 92, 720)}px` }}
                  >
                  <div className="flex h-full items-end gap-2">
                    {projectBars.map((project, index) => (
                      <div key={project.name} className="flex h-full w-[84px] shrink-0 flex-col items-center justify-end gap-2">
                        <div className="flex h-full w-8 flex-col justify-end overflow-hidden rounded border border-slate-300/80 bg-white/50">
                          <div
                            className="bg-zinc-400"
                            style={{
                              height: `${(project.other / maxProjectTotal) * 100}%`,
                              transition: `height 600ms ease ${index * 45}ms`,
                            }}
                          />
                          <div
                            className="bg-amber-500"
                            style={{
                              height: `${(project.shipment / maxProjectTotal) * 100}%`,
                              transition: `height 600ms ease ${index * 45 + 40}ms`,
                            }}
                          />
                          <div
                            className="bg-rose-500"
                            style={{
                              height: `${(project.partner / maxProjectTotal) * 100}%`,
                              transition: `height 600ms ease ${index * 45 + 80}ms`,
                            }}
                          />
                          <div
                            className="bg-emerald-500"
                            style={{
                              height: `${(project.attendance / maxProjectTotal) * 100}%`,
                              transition: `height 600ms ease ${index * 45 + 120}ms`,
                            }}
                          />
                          <div
                            className="bg-sky-400"
                            style={{
                              height: `${(project.material / maxProjectTotal) * 100}%`,
                              transition: `height 600ms ease ${index * 45 + 160}ms`,
                            }}
                          />
                        </div>
                        <p className="w-full truncate text-center text-[10px] font-medium text-slate-500" title={project.name}>
                          {extractProjectCode(project.name)}
                        </p>
                      </div>
                    ))}
                  </div>
                  </div>
                </div>
              </div>
            </article>
          </div>

          <div className="space-y-2 pt-1">
        {detailRows.map((row) => {
          if (row.name === 'Materiales') {
            return (
              <article key={row.name} className="rounded-xl border border-slate-200 bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => setMaterialsExpanded((current) => !current)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-sm">{row.icon}</div>
                    <div>
                      <p translate="no" className="text-xl font-extrabold tracking-tight text-sky-500">Materiales</p>
                      <p className="text-sm font-semibold text-slate-600"><span translate="no">{materialData.totalRecords}</span> líneas</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <p translate="no" className="text-3xl font-extrabold text-sky-500">{formatCompactAmount(materialData.totalAmount)}</p>
                    <span className="text-slate-400">{materialsExpanded ? '⌄' : '›'}</span>
                  </div>
                </button>

                {materialsExpanded && (
                  <div className="border-t border-slate-200 px-4 pb-3 pt-2">
                    <p className="pb-2 text-sm font-semibold text-slate-600">
                      Resumen · {materialsViewMode === 'individual' ? `${materialCountView} líneas` : `${groupedMaterialCountView} grupos`} · {formatCurrency(materialTotalView)}
                    </p>

                    <div className="mb-2 overflow-x-auto">
                      <div className="inline-flex min-w-full gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedMaterialCategory('Todas')}
                          className={`rounded px-2 py-1 text-xs font-semibold ${
                            selectedMaterialCategory === 'Todas'
                              ? 'bg-sky-100 text-sky-700'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          Todas {formatCurrency(materialSearchTotal)}
                        </button>
                        {materialCategories.map((item) => (
                          <button
                            key={item.category}
                            type="button"
                            onClick={() => setSelectedMaterialCategory(item.category)}
                            className={`whitespace-nowrap rounded px-2 py-1 text-xs font-semibold ${
                              selectedMaterialCategory === item.category
                                ? 'bg-sky-100 text-sky-700'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {item.category} {formatCurrency(item.total)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-2 py-1.5">
                      <div className="inline-flex items-center gap-1">
                        <span className="text-xs font-semibold text-slate-500">Vista:</span>
                        <button
                          type="button"
                          onClick={() => setMaterialsViewMode('individual')}
                          className={`rounded-md px-2 py-1 text-xs font-semibold ${
                            materialsViewMode === 'individual' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          Individual
                        </button>
                        <button
                          type="button"
                          onClick={() => setMaterialsViewMode('grouped')}
                          className={`rounded-md px-2 py-1 text-xs font-semibold ${
                            materialsViewMode === 'grouped' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          Agrupado
                        </button>
                      </div>
                      <div className="relative ml-auto w-full max-w-xs">
                        <input
                          type="search"
                          value={materialSearch}
                          onChange={(e) => setMaterialSearch(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Escape') { setMaterialSearch(''); setMaterialSearchQuery(''); } }}
                          placeholder="Buscar en la descripción…"
                          aria-label="Buscar en la descripción de los materiales"
                          className="w-full rounded-md border border-slate-300 bg-white py-1 pl-2 pr-7 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400 [&::-webkit-search-cancel-button]:hidden"
                        />
                        {materialSearch && (
                          <button
                            type="button"
                            onClick={() => { setMaterialSearch(''); setMaterialSearchQuery(''); }}
                            className="absolute right-1 top-1/2 -translate-y-1/2 rounded px-1.5 text-sm leading-none text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                            title="Limpiar búsqueda"
                            aria-label="Limpiar búsqueda"
                          >
                            ×
                          </button>
                        )}
                      </div>
                      <p className="whitespace-nowrap text-xs font-semibold text-slate-500">
                        {materialsViewMode === 'individual' ? `${materialCountView} líneas` : `${groupedMaterialCountView} grupos`} · {formatCurrency(materialTotalView)} total
                      </p>
                    </div>

                    <div className="overflow-x-auto rounded border border-slate-200">
                      {materialsViewMode === 'individual' ? (
                        <table className="min-w-full text-xs table-fixed">
                          <thead className="bg-slate-100 text-slate-600">
                            <tr>
                              <SortableTh sortKey="category" {...sortProps('materials')} className="px-2 py-1.5 text-left" style={{width:'90px'}}>Categoría</SortableTh>
                              <SortableTh sortKey="date" {...sortProps('materials')} className="px-2 py-1.5 text-left" style={{width:'90px'}}>Fecha</SortableTh>
                              <SortableTh sortKey="scheduled_date" {...sortProps('materials')} className="px-2 py-1.5 text-left" style={{width:'90px'}}>Fecha Albarán</SortableTh>
                              <SortableTh sortKey="partner" {...sortProps('materials')} className="px-2 py-1.5 text-left" style={{width:'90px'}}>Contacto</SortableTh>
                              <SortableTh sortKey="picking" {...sortProps('materials')} className="px-2 py-1.5 text-left" style={{width:'90px'}}>Albarán</SortableTh>
                              <SortableTh sortKey="reference" {...sortProps('materials')} className="px-2 py-1.5 text-left" style={{width:'100px'}}>Referencia</SortableTh>
                              <SortableTh sortKey="description" {...sortProps('materials')} className="px-2 py-1.5 text-left">Descripción</SortableTh>
                              <SortableTh sortKey="qty" {...sortProps('materials')} className="px-2 py-1.5 text-right" style={{width:'80px'}}>Cantidad</SortableTh>
                              <SortableTh sortKey="unit_price" {...sortProps('materials')} className="px-2 py-1.5 text-right" style={{width:'75px'}}>Coste</SortableTh>
                              <SortableTh sortKey="subtotal" {...sortProps('materials')} className="px-2 py-1.5 text-right" style={{width:'80px'}}>Subtotal</SortableTh>
                            </tr>
                          </thead>
                          <tbody>
                            {materialRowsSorted.length === 0 && (
                              <tr><td colSpan={10} className="px-2 py-4 text-center text-slate-400">{materialSearchQuery ? `Ninguna línea contiene «${materialSearch.trim()}» en la descripción.` : 'Sin líneas.'}</td></tr>
                            )}
                            {materialRowsSorted.map((line) => (
                              <tr key={line.id} className="border-t border-slate-200">
                                <td className="px-2 py-1.5 text-slate-600 truncate" style={{maxWidth:'90px'}} title={line.category_name || ''}>{line.category_name || 'Sin categoría'}</td>
                                <td className="px-2 py-1.5 text-slate-600">{formatDateTime(line.date)}</td>
                                <td className="px-2 py-1.5 text-slate-600">{formatDateTime(line.scheduled_date)}</td>
                                <td className="px-2 py-1.5 text-slate-600 truncate" style={{maxWidth:'90px'}} title={line.partner_name || ''}>{line.partner_name || '—'}</td>
                                <td className="px-2 py-1.5 text-slate-600">{line.picking_name || '—'}</td>
                                <td className="px-2 py-1.5 text-slate-600 truncate" style={{maxWidth:'100px'}} title={line.reference || ''}>{line.reference || '—'}</td>
                                <td className="px-2 py-1.5 text-slate-600 min-w-64">{line.description || '—'}</td>
                                <td className={`px-2 py-1.5 text-right whitespace-nowrap ${line.qty < 0 ? 'text-rose-600' : 'text-slate-700'}`}>{line.qty.toFixed(2)} {line.uom_name || ''}</td>
                                <td className="px-2 py-1.5 text-right text-slate-700 whitespace-nowrap">{formatCurrency(line.unit_price)}</td>
                                <td className={`px-2 py-1.5 text-right font-semibold whitespace-nowrap ${line.subtotal < 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                                  {formatCurrency(line.subtotal)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot className="border-t border-slate-300 bg-slate-100">
                            <tr>
                              <td className="px-2 py-1.5 font-bold text-slate-700">TOTAL</td>
                              <td className="px-2 py-1.5" colSpan={8} />
                              <td className="px-2 py-1.5 text-right font-bold text-slate-800 whitespace-nowrap">{formatCurrency(materialTotalView)}</td>
                            </tr>
                          </tfoot>
                        </table>
                      ) : (
                        <table className="min-w-full text-xs">
                          <thead className="bg-slate-100 text-slate-600">
                            <tr>
                              <SortableTh sortKey="category" {...sortProps('materialGroups')} className="px-2 py-1.5 text-left">Categoría</SortableTh>
                              <SortableTh sortKey="product" {...sortProps('materialGroups')} className="px-2 py-1.5 text-left">Producto</SortableTh>
                              <SortableTh sortKey="qty" {...sortProps('materialGroups')} className="px-2 py-1.5 text-right">Cantidad</SortableTh>
                              <SortableTh sortKey="subtotal" {...sortProps('materialGroups')} className="px-2 py-1.5 text-right">Subtotal</SortableTh>
                            </tr>
                          </thead>
                          <tbody>
                            {groupedMaterialRowsSorted.length === 0 && (
                              <tr><td colSpan={4} className="px-2 py-4 text-center text-slate-400">{materialSearchQuery ? `Ninguna línea contiene «${materialSearch.trim()}» en la descripción.` : 'Sin líneas.'}</td></tr>
                            )}
                            {groupedMaterialRowsSorted.map((group) => {
                              const expanded = expandedMaterialGroups.includes(group.key);
                              return (
                                <Fragment key={group.key}>
                                  <tr
                                    className="cursor-pointer border-t border-slate-200 hover:bg-slate-50"
                                    onClick={() => {
                                      setExpandedMaterialGroups((current) =>
                                        current.includes(group.key)
                                          ? current.filter((key) => key !== group.key)
                                          : [...current, group.key],
                                      );
                                    }}
                                  >
                                    <td className="px-2 py-1.5 text-slate-600">{group.category}</td>
                                    <td className="px-2 py-1.5 font-semibold text-slate-700">{expanded ? '⌄' : '›'} {group.product}</td>
                                    <td className={`px-2 py-1.5 text-right ${group.qty < 0 ? 'text-rose-600' : 'text-slate-700'}`}>{group.qty.toFixed(2)}</td>
                                    <td className={`px-2 py-1.5 text-right font-semibold whitespace-nowrap ${group.subtotal < 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                                      {formatCurrency(group.subtotal)}
                                    </td>
                                  </tr>
                                  {expanded && (
                                    <tr className="border-t border-slate-100 bg-slate-50/80">
                                      <td colSpan={4} className="px-2 py-2">
                                        <div className="overflow-x-auto rounded border border-slate-200 bg-white">
                                          <table className="min-w-full text-xs">
                                            <thead className="bg-slate-100 text-slate-600">
                                              <tr>
                                                <SortableTh sortKey="date" {...sortProps('materialGroupLines')} className="px-2 py-1 text-left">Fecha</SortableTh>
                                                <SortableTh sortKey="picking" {...sortProps('materialGroupLines')} className="px-2 py-1 text-left">Albarán</SortableTh>
                                                <SortableTh sortKey="reference" {...sortProps('materialGroupLines')} className="px-2 py-1 text-left">Referencia</SortableTh>
                                                <SortableTh sortKey="description" {...sortProps('materialGroupLines')} className="px-2 py-1 text-left">Descripción</SortableTh>
                                                <SortableTh sortKey="qty" {...sortProps('materialGroupLines')} className="px-2 py-1 text-right">Cantidad</SortableTh>
                                                <SortableTh sortKey="unit_price" {...sortProps('materialGroupLines')} className="px-2 py-1 text-right">Coste</SortableTh>
                                                <SortableTh sortKey="subtotal" {...sortProps('materialGroupLines')} className="px-2 py-1 text-right">Subtotal</SortableTh>
                                              </tr>
                                            </thead>
                                            <tbody>
                                              {sortRows(group.lines, tableSorts.materialGroupLines, MATERIAL_GETTERS).map((line) => (
                                                <tr key={line.id} className="border-t border-slate-100">
                                                  <td className="px-2 py-1 text-slate-600">{formatDateTime(line.date)}</td>
                                                  <td className="px-2 py-1 text-slate-600 whitespace-nowrap">{line.picking_name || '—'}</td>
                                                  <td className="px-2 py-1 text-slate-600 whitespace-nowrap">{line.reference || '—'}</td>
                                                  <td className="px-2 py-1 text-slate-600">{line.description || '—'}</td>
                                                  <td className={`px-2 py-1 text-right whitespace-nowrap ${line.qty < 0 ? 'text-rose-600' : 'text-slate-700'}`}>{line.qty.toFixed(2)} {line.uom_name || ''}</td>
                                                  <td className="px-2 py-1 text-right text-slate-700 whitespace-nowrap">{formatCurrency(line.unit_price)}</td>
                                                  <td className={`px-2 py-1 text-right font-semibold whitespace-nowrap ${line.subtotal < 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                                                    {formatCurrency(line.subtotal)}
                                                  </td>
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                </Fragment>
                              );
                            })}
                          </tbody>
                          <tfoot className="border-t border-slate-300 bg-slate-100">
                            <tr>
                              <td className="px-2 py-1.5 font-bold text-slate-700">TOTAL</td>
                              <td className="px-2 py-1.5" />
                              <td className="px-2 py-1.5 text-right font-bold text-slate-800">{groupedMaterialRows.reduce((sum, item) => sum + item.qty, 0).toFixed(2)}</td>
                              <td className="px-2 py-1.5 text-right font-bold text-slate-800 whitespace-nowrap">{formatCurrency(materialTotalView)}</td>
                            </tr>
                          </tfoot>
                        </table>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          }

          if (row.name === 'Otros gastos') {
            return (
              <article key={row.name} className="rounded-xl border border-slate-200 bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => setOtherExpenseExpanded((current) => !current)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-sm">{row.icon}</div>
                    <div>
                      <p translate="no" className="text-xl font-extrabold tracking-tight text-zinc-500">Otros gastos</p>
                      <p className="text-sm font-semibold text-slate-600"><span translate="no">{otherExpenseData.totalRecords}</span> registros</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <p translate="no" className="text-3xl font-extrabold text-zinc-500">{formatCompactAmount(otherExpenseData.totalAmount)}</p>
                    <span className="text-slate-400">{otherExpenseExpanded ? '⌄' : '›'}</span>
                  </div>
                </button>

                {otherExpenseExpanded && (
                  <div className="border-t border-slate-200 px-4 pb-3 pt-2">
                    <p className="pb-2 text-sm font-semibold text-slate-600">
                      Resumen · {otherExpenseData.totalRecords} registros · {formatCurrency(otherExpenseData.totalAmount)}
                    </p>

                    <div className="overflow-x-auto rounded border border-slate-200">
                      <table className="min-w-full text-xs">
                        <thead className="bg-slate-100 text-slate-600">
                          <tr>
                            <SortableTh sortKey="expense" {...sortProps('otherExpenses')} className="px-2 py-1.5 text-left">Gasto</SortableTh>
                            <SortableTh sortKey="date" {...sortProps('otherExpenses')} className="px-2 py-1.5 text-left">Fecha</SortableTh>
                            <SortableTh sortKey="project" {...sortProps('otherExpenses')} className="px-2 py-1.5 text-left">Proyecto</SortableTh>
                            <SortableTh sortKey="total" {...sortProps('otherExpenses')} className="px-2 py-1.5 text-right">Total</SortableTh>
                          </tr>
                        </thead>
                        <tbody>
                          {otherExpenseRowsSorted.map((line) => (
                            <tr key={line.id} className="border-t border-slate-200">
                              <td className="px-2 py-1.5 text-slate-700">{line.expense_name || `OE-${line.expense_id}`}</td>
                              <td className="px-2 py-1.5 text-slate-600">{line.date || '—'}</td>
                              <td className="px-2 py-1.5 text-slate-600">{line.project_name || '—'}</td>
                              <td className="px-2 py-1.5 text-right font-semibold text-slate-800">{formatCurrency(line.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="border-t border-slate-300 bg-slate-100">
                          <tr>
                            <td className="px-2 py-1.5 font-bold text-slate-700">TOTAL</td>
                            <td className="px-2 py-1.5" colSpan={2} />
                            <td className="px-2 py-1.5 text-right font-bold text-slate-800">{formatCurrency(otherExpenseData.totalAmount)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}
              </article>
            );
          }

          if (row.name === 'Viajes') {
            return (
              <article key={row.name} className="rounded-xl border border-slate-200 bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => setShipmentExpanded((current) => !current)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-sm">{row.icon}</div>
                    <div>
                      <p translate="no" className="text-xl font-extrabold tracking-tight text-amber-500">Viajes</p>
                      <p className="text-sm font-semibold text-slate-600"><span translate="no">{shipmentData.totalRecords}</span> desplazamientos</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                      <p translate="no" className="text-3xl font-extrabold text-amber-500">{formatCompactAmount(shipmentData.totalAmount)}</p>
                    <span className="text-slate-400">{shipmentExpanded ? '⌄' : '›'}</span>
                  </div>
                </button>

                {shipmentExpanded && (
                  <div className="border-t border-slate-200 px-4 pb-3 pt-2">
                    <p className="pb-2 text-sm font-semibold text-slate-600">
                      Resumen · {shipmentData.totalRecords} desplazamientos · {formatCurrency(shipmentData.totalAmount)}
                    </p>

                    <div className="overflow-x-auto rounded border border-slate-200">
                      <table className="min-w-full text-xs">
                        <thead className="bg-slate-100 text-slate-600">
                          <tr>
                            <SortableTh sortKey="name" {...sortProps('shipments')} className="px-1 py-1 text-left">Código</SortableTh>
                            <SortableTh sortKey="vehicle" {...sortProps('shipments')} className="px-1 py-1 text-left">Equipos</SortableTh>
                            <SortableTh sortKey="origin" {...sortProps('shipments')} className="px-1 py-1 text-left">Origen</SortableTh>
                            <SortableTh sortKey="destination" {...sortProps('shipments')} className="px-1 py-1 text-left">Partida destino</SortableTh>
                            <SortableTh sortKey="driver" {...sortProps('shipments')} className="px-1 py-1 text-left">Conductor</SortableTh>
                            <SortableTh sortKey="km_initial" {...sortProps('shipments')} className="px-1 py-1 text-right">Km inicial</SortableTh>
                            <SortableTh sortKey="km_final" {...sortProps('shipments')} className="px-1 py-1 text-right">Km final</SortableTh>
                            <SortableTh sortKey="price" {...sortProps('shipments')} className="px-1 py-1 text-right">Precio</SortableTh>
                            <SortableTh sortKey="qty" {...sortProps('shipments')} className="px-1 py-1 text-right">Cantidad</SortableTh>
                            <SortableTh sortKey="total" {...sortProps('shipments')} className="px-1 py-1 text-right">Total</SortableTh>
                            <SortableTh sortKey="date" {...sortProps('shipments')} className="px-1 py-1 text-left">Fecha</SortableTh>
                          </tr>
                        </thead>
                        <tbody>
                          {shipmentRowsSorted.map((shipment, idx) => (
                            <tr key={`${shipment.id}-${idx}`} className="border-t border-slate-200">
                              <td className="px-1 py-1 text-slate-700 font-mono">{shipment.name}</td>
                              <td className="px-1 py-1 text-slate-600">{shipment.vehicle || '—'}</td>
                              <td className="px-1 py-1 text-slate-600">{shipment.origin_project || '—'}</td>
                              <td className="px-1 py-1 text-slate-600">{shipment.destination_project || '—'}</td>
                              <td className="px-1 py-1 text-slate-600">{shipment.driver || '—'}</td>
                              <td className="px-1 py-1 text-right text-slate-600">{shipment.km_initial.toFixed(2)}</td>
                              <td className="px-1 py-1 text-right text-slate-600">{shipment.km_final.toFixed(2)}</td>
                              <td className="px-1 py-1 text-right text-slate-600">{shipment.price.toFixed(2)} €</td>
                              <td className="px-1 py-1 text-right text-slate-600">{shipment.qty.toFixed(2)}</td>
                              <td className="px-1 py-1 text-right font-semibold text-slate-800">{formatCurrency(shipment.total)}</td>
                              <td className="px-1 py-1 text-slate-600">{formatDateTime(shipment.date)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="border-t border-slate-300 bg-slate-100">
                          <tr>
                            <td className="px-1 py-1 font-bold text-slate-700" colSpan={9}>TOTAL</td>
                            <td className="px-1 py-1 text-right font-bold text-slate-800">{formatCurrency(shipmentData.totalAmount)}</td>
                            <td className="px-1 py-1" />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}
              </article>
            );
          }

          if (row.name !== 'Asistencias' && row.name !== 'Asist. partner') {
            const isShipmentRow = row.name === 'Viajes';
            const isOtherExpenseRow = row.name === 'Otros gastos';
            const isMaterialRow = row.name === 'Materiales';
            const rowRecords = isShipmentRow
              ? `${shipmentData.totalRecords} desplazamientos`
              : isOtherExpenseRow
                ? `${otherExpenseData.totalRecords} registros`
                : isMaterialRow
                  ? `${materialData.totalRecords} líneas`
                : row.records;
            const rowAmount = isShipmentRow
              ? formatCompactAmount(shipmentData.totalAmount)
              : isOtherExpenseRow
                ? formatCompactAmount(otherExpenseData.totalAmount)
                : isMaterialRow
                  ? formatCompactAmount(materialData.totalAmount)
                : row.amount;

            return (
              <button
                key={row.name}
                type="button"
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-sm">{row.icon}</div>
                  <div>
                    <p className={`text-xl font-extrabold tracking-tight ${row.color}`}>{row.name}</p>
                    <p className="text-sm text-slate-500">{rowRecords}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <p className={`text-3xl font-extrabold ${row.color}`}>{rowAmount}</p>
                  <span className="text-slate-400">›</span>
                </div>
              </button>
            );
          }

          if (row.name === 'Asist. partner') {
            return (
              <article key={row.name} className="rounded-xl border border-slate-200 bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => setPartnerAttendanceExpanded((current) => !current)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-sm">{row.icon}</div>
                    <div>
                      <p translate="no" className="text-xl font-extrabold tracking-tight text-rose-500">Asist. partner</p>
                      <p className="text-sm font-semibold text-slate-600"><span translate="no">{partnerAttendanceData.totalRecords}</span> registros</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                      <p translate="no" className="text-3xl font-extrabold text-rose-500">{formatCompactAmount(partnerAttendanceData.totalAmount)}</p>
                    <span className="text-slate-400">{partnerAttendanceExpanded ? '⌄' : '›'}</span>
                  </div>
                </button>

                {partnerAttendanceExpanded && (
                  <div className="border-t border-slate-200 px-4 pb-3 pt-2">
                    <p className="pb-2 text-sm font-semibold text-slate-600">
                      Resumen · {partnerAttendanceData.totalRecords} registros · {formatCurrency(partnerAttendanceData.totalAmount)}
                    </p>

                    <div className="space-y-1.5">
                      {groupedPartnerAttendanceRows.map((companyGroup) => {
                        const companyExpanded = expandedAttendanceCompanies.includes(companyGroup.key);
                        return (
                          <div key={companyGroup.key} className="rounded border border-slate-200 bg-slate-50">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAttendanceCompanies((current) =>
                                  current.includes(companyGroup.key)
                                    ? current.filter((key) => key !== companyGroup.key)
                                    : [...current, companyGroup.key],
                                )
                              }
                              className="flex w-full items-center justify-between px-2 py-1.5 text-left text-sm hover:bg-slate-100"
                            >
                              <span className="font-semibold text-slate-700">{companyExpanded ? '⌄' : '›'} {companyGroup.company}</span>
                              <span className="text-slate-600 whitespace-nowrap">{formatHours(companyGroup.hours)} · {formatCurrency(companyGroup.amount)}</span>
                            </button>

                            {companyExpanded && (
                              <div className="space-y-1 border-t border-slate-200 px-2 py-1.5">
                                {companyGroup.partners.map((partnerGroup) => {
                                  const partnerExpanded = expandedAttendancePartners.includes(partnerGroup.key);
                                  return (
                                    <div key={partnerGroup.key} className="rounded border border-slate-200 bg-white">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedAttendancePartners((current) =>
                                            current.includes(partnerGroup.key)
                                              ? current.filter((key) => key !== partnerGroup.key)
                                              : [...current, partnerGroup.key],
                                          )
                                        }
                                        className="flex w-full items-center justify-between px-2 py-1.5 text-left text-sm hover:bg-slate-50"
                                      >
                                        <span className="font-semibold text-slate-700">{partnerExpanded ? '⌄' : '›'} {partnerGroup.partner}</span>
                                        <span className="text-slate-600 whitespace-nowrap">{formatHours(partnerGroup.hours)} · {formatCurrency(partnerGroup.amount)}</span>
                                      </button>

                                      {partnerExpanded && (
                                        <div className="overflow-x-auto border-t border-slate-200">
                                          <table className="min-w-full text-xs">
                                            <thead className="bg-slate-100 text-slate-600">
                                              <tr>
                                                <SortableTh sortKey="project" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-left" style={{maxWidth:'100px'}}>Proyecto</SortableTh>
                                                <SortableTh sortKey="contract" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-left">Nº Contrato</SortableTh>
                                                <SortableTh sortKey="check_in" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-left">Entrada</SortableTh>
                                                <SortableTh sortKey="check_out" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-left">Salida</SortableTh>
                                                <SortableTh sortKey="contract_in" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-right">H.Ent(C)</SortableTh>
                                                <SortableTh sortKey="contract_out" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-right">H.Sal(C)</SortableTh>
                                                <SortableTh sortKey="check_in_calc" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-left">Ent.Calc.</SortableTh>
                                                <SortableTh sortKey="check_out_calc" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-left">Sal.Calc.</SortableTh>
                                                <SortableTh sortKey="hour_cost" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-right">€/H</SortableTh>
                                                <SortableTh sortKey="tiempo_total" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-right">T.Total</SortableTh>
                                                <SortableTh sortKey="tiempo_calc" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-right">T.Calc.</SortableTh>
                                                <SortableTh sortKey="note" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-left">Notas</SortableTh>
                                                <SortableTh sortKey="total" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-right">Importe</SortableTh>
                                                <SortableTh sortKey="use_calc" {...sortProps('partnerAttendance')} className="px-2 py-1.5 text-center">Imp.Calc</SortableTh>
                                              </tr>
                                            </thead>
                                            <tbody>
                                              {sortRows(partnerGroup.rows, tableSorts.partnerAttendance, PARTNER_ATTENDANCE_GETTERS).map((attendance) => (
                                                <tr key={attendance.id} className="border-t border-slate-200">
                                                  <td className="px-2 py-1.5 text-slate-600 truncate" style={{maxWidth:'100px'}} title={attendance.project_name || ''}>{attendance.project_name || '—'}</td>
                                                  <td className="px-2 py-1.5 text-slate-600">{attendance.contract_name || '—'}</td>
                                                  <td className="px-2 py-1.5 text-slate-600">{formatDateTime(attendance.check_in)}</td>
                                                  <td className="px-2 py-1.5 text-slate-600">{formatDateTime(attendance.check_out)}</td>
                                                  <td className="px-2 py-1.5 text-right text-slate-600">{attendance.contract_check_in_time ? formatFloatTime(attendance.contract_check_in_time) : '—'}</td>
                                                  <td className="px-2 py-1.5 text-right text-slate-600">{attendance.contract_check_out_time ? formatFloatTime(attendance.contract_check_out_time) : '—'}</td>
                                                  <td className="px-2 py-1.5 text-slate-600">{formatDateTime(attendance.check_in_calculated)}</td>
                                                  <td className="px-2 py-1.5 text-slate-600">{formatDateTime(attendance.check_out_calculated)}</td>
                                                  <td className="px-2 py-1.5 text-right text-slate-700">{formatCurrency(attendance.hour_cost)}</td>
                                                  <td className="px-2 py-1.5 text-right text-slate-700">{attendance.tiempo_total.toFixed(2)} h</td>
                                                  <td className="px-2 py-1.5 text-right text-slate-700">{attendance.tiempo_total_calculado.toFixed(2)} h</td>
                                                  <td className="px-2 py-1.5 text-slate-600 max-w-35 truncate" title={attendance.note}>{attendance.note || '—'}</td>
                                                  <td className="px-2 py-1.5 text-right font-semibold text-slate-800">{formatCurrency(attendance.total)}</td>
                                                  <td className="px-2 py-1.5 text-center">{attendance.use_calculated_time ? <span className="inline-block h-3 w-3 rounded-sm bg-brand-500" title="Importe con tiempo calculado" /> : <span className="inline-block h-3 w-3 rounded-sm border border-slate-300" />}</td>
                                                </tr>
                                              ))}
                                            </tbody>
                                            <tfoot className="border-t border-slate-300 bg-slate-100">
                                              <tr>
                                                <td className="px-2 py-1.5 font-bold text-slate-700" colSpan={9}>TOTAL</td>
                                                <td className="px-2 py-1.5 text-right font-bold text-slate-700">{formatHours(partnerGroup.hours)}</td>
                                                <td className="px-2 py-1.5" colSpan={2} />
                                                <td className="px-2 py-1.5 text-right font-bold text-slate-800">{formatCurrency(partnerGroup.amount)}</td>
                                                <td className="px-2 py-1.5" />
                                              </tr>
                                            </tfoot>
                                          </table>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          }

          return (
            <article key={row.name} className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <button
                type="button"
                onClick={() => setAttendanceExpanded((current) => !current)}
                className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-slate-50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-sm">{row.icon}</div>
                  <div>
                    <p translate="no" className="text-xl font-extrabold tracking-tight text-emerald-500">Asistencias</p>
                    <p className="text-sm font-semibold text-slate-600"><span translate="no">{attendanceData.totalRecords}</span> fichajes</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <p translate="no" className="text-3xl font-extrabold text-emerald-500">{formatCompactAmount(attendanceData.totalAmount)}</p>
                  <span className="text-slate-400">{attendanceExpanded ? '⌄' : '›'}</span>
                </div>
              </button>

              {attendanceExpanded && (
                <div className="border-t border-slate-200 px-4 pb-3 pt-2">
                  <p className="pb-2 text-sm font-semibold text-slate-600">
                    Resumen · {attendanceData.totalRecords} fichajes · {formatCurrency(attendanceData.totalAmount)}
                  </p>

                  <div className="space-y-1 pb-2">
                    {attendanceData.summary.slice(0, 5).map((item) => (
                      <div key={item.employee_name} className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-sm">
                        <span className="font-semibold text-slate-700">{item.employee_name}</span>
                        <span className="text-slate-600">{formatHours(item.hours)} · {formatCurrency(item.amount)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="overflow-x-auto rounded border border-slate-200">
                    <table className="min-w-full text-xs">
                      <thead className="bg-slate-100 text-slate-600">
                        <tr>
                          <SortableTh sortKey="job" {...sortProps('attendance')} className="px-0.5 py-1 text-left">Puesto</SortableTh>
                          <SortableTh sortKey="employee" {...sortProps('attendance')} className="px-0.5 py-1 text-left">Empleado</SortableTh>
                          <SortableTh sortKey="check_in" {...sortProps('attendance')} className="px-0.5 py-1 text-left">Entrada</SortableTh>
                          <SortableTh sortKey="check_out" {...sortProps('attendance')} className="px-0.5 py-1 text-left">Salida</SortableTh>
                          <SortableTh sortKey="project" {...sortProps('attendance')} className="px-0.5 py-1 text-left">Proyecto E.</SortableTh>
                          <SortableTh sortKey="project_out" {...sortProps('attendance')} className="px-0.5 py-1 text-left">Proyecto S.</SortableTh>
                          <SortableTh sortKey="de" {...sortProps('attendance')} className="px-0.5 py-1 text-center">DE</SortableTh>
                          <SortableTh sortKey="ds" {...sortProps('attendance')} className="px-0.5 py-1 text-center">DS</SortableTh>
                          <SortableTh sortKey="almuerzo" {...sortProps('attendance')} className="px-0.5 py-1 text-center">A</SortableTh>
                          <SortableTh sortKey="comida" {...sortProps('attendance')} className="px-0.5 py-1 text-center">C</SortableTh>
                          <SortableTh sortKey="note" {...sortProps('attendance')} className="px-0.5 py-1 text-left w-10">Nota</SortableTh>
                          <SortableTh sortKey="festivo" {...sortProps('attendance')} className="px-0.5 py-1 text-center">Fest.</SortableTh>
                          <SortableTh sortKey="ud" {...sortProps('attendance')} className="px-0.5 py-1 text-right">UD</SortableTh>
                          <SortableTh sortKey="mod" {...sortProps('attendance')} className="px-0.5 py-1 text-right">MOD</SortableTh>
                          <SortableTh sortKey="total_hh" {...sortProps('attendance')} className="px-0.5 py-1 text-right">Total HH</SortableTh>
                          <SortableTh sortKey="moe" {...sortProps('attendance')} className="px-0.5 py-1 text-right">MOE</SortableTh>
                          <SortableTh sortKey="mof" {...sortProps('attendance')} className="px-0.5 py-1 text-right">MOF</SortableTh>
                          <SortableTh sortKey="t_extra" {...sortProps('attendance')} className="px-0.5 py-1 text-right">T-Extra</SortableTh>
                          <SortableTh sortKey="dietas" {...sortProps('attendance')} className="px-0.5 py-1 text-right">Dietas</SortableTh>
                          <SortableTh sortKey="hour_cost" {...sortProps('attendance')} className="px-0.5 py-1 text-right">€/H</SortableTh>
                          <SortableTh sortKey="employee_mo" {...sortProps('attendance')} className="px-0.5 py-1 text-right" title="Último MO de la ficha del empleado (pestaña Costes)">MO Emp.</SortableTh>
                          <SortableTh sortKey="employee_moe" {...sortProps('attendance')} className="px-0.5 py-1 text-right" title="Último MOE de la ficha del empleado (pestaña Costes)">MOE Emp.</SortableTh>
                          <SortableTh sortKey="total" {...sortProps('attendance')} className="px-0.5 py-1 text-right">Costo</SortableTh>
                        </tr>
                      </thead>
                      <tbody>
                        {attendanceRowsSorted.map((attendance) => (
                          <tr key={attendance.id} className="border-t border-slate-200">
                            <td className="px-0.5 py-1 text-slate-600">{attendance.job_name || '—'}</td>
                            <td className="px-0.5 py-1 text-slate-700">{attendance.employee_name}</td>
                            <td className="px-0.5 py-1 text-slate-600">{formatDateTime(attendance.check_in)}</td>
                            <td className="px-0.5 py-1 text-slate-600">{formatDateTime(attendance.check_out)}</td>
                            <td className="px-0.5 py-1 text-slate-600">{attendance.project_name || '—'}</td>
                            <td className="px-0.5 py-1 text-slate-600">{attendance.project_out_name || '—'}</td>
                            <td className="px-0.5 py-1 text-center text-slate-600">{attendance.de || '—'}</td>
                            <td className="px-0.5 py-1 text-center text-slate-600">{attendance.ds || '—'}</td>
                            <td className="px-0.5 py-1 text-center">{attendance.almuerzo ? <span className="inline-block h-3 w-3 rounded-sm bg-brand-500" /> : <span className="inline-block h-3 w-3 rounded-sm border border-slate-300" />}</td>
                            <td className="px-0.5 py-1 text-center">{attendance.comida ? <span className="inline-block h-3 w-3 rounded-sm bg-brand-500" /> : <span className="inline-block h-3 w-3 rounded-sm border border-slate-300" />}</td>
                            <td className="px-0.5 py-1 text-slate-600 w-10 max-w-10 truncate" title={attendance.note}>{attendance.note || '—'}</td>
                            <td className="px-0.5 py-1 text-center">{attendance.festivo ? <span className="inline-block h-3 w-3 rounded-sm bg-amber-400" title="Festivo" /> : null}</td>
                            <td className="px-0.5 py-1 text-right text-slate-700">{attendance.ud.toFixed(2)}</td>
                            <td className="px-0.5 py-1 text-right text-slate-700">{attendance.mod.toFixed(2)}</td>
                            <td className="px-0.5 py-1 text-right text-slate-700">{attendance.total_hh.toFixed(2)}</td>
                            <td className="px-0.5 py-1 text-right text-slate-700">{attendance.moe.toFixed(2)}</td>
                            <td className="px-0.5 py-1 text-right text-slate-700">{attendance.mof.toFixed(2)}</td>
                            <td className="px-0.5 py-1 text-right text-slate-700">{attendance.t_extra.toFixed(2)}</td>
                            <td className="px-0.5 py-1 text-right text-slate-700">{attendance.dietas.toFixed(2)}</td>
                            <td className="px-0.5 py-1 text-right text-slate-700">{formatCurrency(attendance.hour_cost)}</td>
                            <td className="px-0.5 py-1 text-right text-slate-700">{(attendance.employee_mo ?? 0).toFixed(2)}</td>
                            <td className="px-0.5 py-1 text-right text-slate-700">{(attendance.employee_moe ?? 0).toFixed(2)}</td>
                            <td className="px-0.5 py-1 text-right font-semibold text-slate-800">{formatCurrency(attendance.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="border-t border-slate-300 bg-slate-100">
                        <tr>
                          <td className="px-0.5 py-1 font-bold text-slate-700" colSpan={14}>TOTAL</td>
                          <td className="px-0.5 py-1 text-right font-bold text-slate-700">{attendanceData.totalHours.toFixed(2)} h</td>
                          <td className="px-0.5 py-1" colSpan={7} />
                          <td className="px-0.5 py-1 text-right font-bold text-slate-800">{formatCurrency(attendanceData.totalAmount)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}
            </article>
          );
        })}
          </div>
        </div>
      </div>
    </section>
  );
}
