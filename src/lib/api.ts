/**
 * Cliente API del portal.
 * Todas las llamadas van a /api/* (Next.js API Routes),
 * que actúan como proxy hacia Odoo para evitar problemas de CORS.
 */

export interface PartnerInfo {
  id: number;
  name: string;
  email: string;
  login: string;
  portal_all_projects?: boolean;
  portal_production?: boolean;
  portal_accounting?: boolean;
}

export interface ApiResponse {
  success: boolean;
  error?: string;
  message?: string;
  token?: string;
  partner?: PartnerInfo;
}

export interface PortalProject {
  id: number;
  code: string;
  name: string;
  display_name: string;
  is_manager: boolean;
  manager_id: number | false;
  manager_name: string;
  foreman_id: number | false;
  foreman_name: string;
  state_name: string;
  company_id: number | false;
  company_name: string;
}

export interface PortalPartner {
  id: number;
  name: string;
}

export interface PortalPartnersResponse extends ApiResponse {
  portal_partners?: PortalPartner[];
}

export interface ProjectsResponse extends ApiResponse {
  projects?: PortalProject[];
}

export interface AttendanceItem {
  id: number;
  code_bim: string;
  job_name: string;
  employee_name: string;
  check_in: string | false;
  check_out: string | false;
  project_name: string;
  project_out_name: string;
  de: string;
  ds: string;
  almuerzo: boolean;
  comida: boolean;
  note: string;
  festivo: boolean;
  ud: number;
  mod: number;
  total_hh: number;
  moe: number;
  mof: number;
  t_extra: number;
  dietas: number;
  hours: number;
  hour_cost: number;
  /** Último MO de la pestaña Costes de la ficha del empleado */
  employee_mo: number;
  /** Último MOE de la pestaña Costes de la ficha del empleado */
  employee_moe: number;
  total: number;
}

export interface AttendanceSummaryItem {
  employee_name: string;
  hours: number;
  amount: number;
}

export interface AttendancesResponse extends ApiResponse {
  attendances?: AttendanceItem[];
  total_records?: number;
  total_hours?: number;
  total_amount?: number;
  employee_summary?: AttendanceSummaryItem[];
}

export interface PartnerAttendanceItem {
  id: number;
  partner_name: string;
  partner_parent: string;
  project_name: string;
  contract_name: string;
  check_in: string | false;
  check_out: string | false;
  contract_check_in_time: number;
  contract_check_out_time: number;
  check_in_calculated: string | false;
  check_out_calculated: string | false;
  hours: number;
  tiempo_total: number;
  tiempo_total_calculado: number;
  hour_cost: number;
  total: number;
  note: string;
  use_calculated_time: boolean;
}

export interface PartnerAttendanceSummaryItem {
  partner_name: string;
  partner_parent: string;
  hours: number;
  amount: number;
}

export interface PartnerAttendancesResponse extends ApiResponse {
  partner_attendances?: PartnerAttendanceItem[];
  total_records?: number;
  total_hours?: number;
  total_amount?: number;
  partner_summary?: PartnerAttendanceSummaryItem[];
}

export interface ShipmentItem {
  id: number;
  name: string;
  date: string | false;
  origin_project: string;
  destination_project: string;
  vehicle: string;
  driver: string;
  km_initial: number;
  km_final: number;
  price: number;
  qty: number;
  total: number;
}

export interface ShipmentsResponse extends ApiResponse {
  shipments?: ShipmentItem[];
  total_records?: number;
  total_amount?: number;
}

export interface OtherExpenseLineItem {
  id: number;
  expense_id: number;
  expense_name: string;
  project_name: string;
  date: string | false;
  total: number;
}

export interface OtherExpensesResponse extends ApiResponse {
  lines?: OtherExpenseLineItem[];
  total_records?: number;
  total_amount?: number;
}

export interface MaterialLineItem {
  id: number;
  picking_name: string;
  project_name: string;
  reference: string;
  product_name: string;
  description: string;
  category_name: string;
  date: string | false;
  scheduled_date: string | false;
  partner_name: string;
  qty: number;
  unit_price: number;
  uom_name: string;
  subtotal: number;
}

export interface MaterialsResponse extends ApiResponse {
  lines?: MaterialLineItem[];
  total_records?: number;
  total_amount?: number;
}

export interface InvoicedInvoiceItem {
  id: number;
  name: string;
  date: string | false;
  customer_name: string;
  project_name: string;
  total: number;
}

export interface PickingAnalysisLineItem {
  id: number;
  note: string;
  product_cost: number;
  assets_qty: number;
  subtotal: number;
  oenc: boolean;
}

export interface PickingAnalysisItem {
  id: number;
  name: string;
  project_id: number | false;
  project_name: string;
  end_date: string | false;
  created_by: string;
  create_date: string | false;
  line_count: number;
  subtotal: number;
  state: string;
  project_state: string;
  lines: PickingAnalysisLineItem[];
}

export interface PickingAnalysesResponse extends ApiResponse {
  analyses?: PickingAnalysisItem[];
  total_records?: number;
  total_amount?: number;
  prev_month_total?: number;
}

export interface CreatePickingAnalysisResponse extends ApiResponse {
  analysis?: PickingAnalysisItem;
  warning?: string | false;
}

export interface UpdatePickingAnalysisResponse extends ApiResponse {
  analysis?: PickingAnalysisItem;
}

export interface ProjectBudgetItem {
  id: number;
  name: string;
  code: string;
  display_name: string;
}

export interface ProjectBudgetsResponse extends ApiResponse {
  budgets?: ProjectBudgetItem[];
}

export interface PaidstateItem {
  id: number;
  name: string;
  project_id: number | false;
  project_name: string;
  budget_id: number | false;
  budget_name: string;
  price: number;
  line_count?: number;
  state: 'draft' | 'validated' | 'invoiced' | 'cancel' | string;
  date: string | false;
  amount_total: number;
  project_state: string;
}

export interface PaidstatesResponse extends ApiResponse {
  paidstates?: PaidstateItem[];
  total_records?: number;
}

export interface CreatePaidstateResponse extends ApiResponse {
  paidstate?: PaidstateItem;
}

export interface CertificationItem {
  id: number;
  name: string;
  project_id: number | false;
  project_name: string;
  budget_id: number | false;
  budget_name: string;
  stage_id: number | false;
  stage_name: string;
  stage_date_start: string | false;
  stage_date_stop: string | false;
  stage_state: 'draft' | 'process' | 'approved' | 'cancel' | string;
  state: 'draft' | 'loaded' | 'ready' | 'done' | 'cancelled' | string;
  certification_date: string | false;
  total_fit: number;
  total_certif: number;
  percent_certif: number;
  paid_state_id: number | false;
  paid_state_name: string;
  invoice_state: 'pending' | 'invoiced' | string;
}

export interface LaborResourceHours {
  id: number;
  name: string;
  hours_presup: number;
  hours_act: number;
  hours_ori: number;
  hours_ant: number;
}

export interface CertificationLineItem {
  id: number;
  chapter: string;
  chapter_path: string[];
  concept: string;
  stage_name: string;
  budget_qty: number;
  sale_price: number;
  amount_budget: number;
  qty_acc: number;
  imp_ant: number;
  quantity_to_cert_o: number;
  imp_orig: number;
  quantity_to_cert: number;
  amount_certif: number;
  hours_presup: number;
  hours_act: number;
  hours_ori: number;
  hours_ant: number;
  labor_resources: LaborResourceHours[];
}

export interface CertificationsResponse extends ApiResponse {
  certifications?: CertificationItem[];
  total_records?: number;
}

export interface CertificationResponse extends ApiResponse {
  certification?: CertificationItem;
  paidstate?: PaidstateItem | false;
}

export interface CertificationLinesResponse extends ApiResponse {
  certification?: CertificationItem;
  lines?: CertificationLineItem[];
}

export interface CertificationLineResponse extends ApiResponse {
  line?: CertificationLineItem;
  certification?: CertificationItem;
}

export interface CertificationStageHistoryItem {
  id: number;
  chapter: string;
  chapter_path: string[];
  concept: string;
  stage_id: number | false;
  stage_name: string;
  project_id: number | false;
  project_name: string;
  budget_id: number | false;
  budget_name: string;
  budget_qty: number;
  amount_budget: number;
  certif_qty: number;
  certif_percent: number;
  amount_certif: number;
}

export interface CertificationStagesHistoryResponse extends ApiResponse {
  lines?: CertificationStageHistoryItem[];
  total_records?: number;
}

export interface InvoicedResponse extends ApiResponse {
  invoices?: InvoicedInvoiceItem[];
  total_records?: number;
  total_amount?: number;
}

async function post(path: string, body: Record<string, unknown> = {}, token?: string): Promise<ApiResponse> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(path, { method: 'POST', headers, body: JSON.stringify(body) });
  return res.json();
}

export const apiLogin = (login: string, password: string) =>
  post('/api/login', { login, password });

export const apiMe = (token: string) =>
  post('/api/me', {}, token);

export const apiChangePassword = (
  token: string,
  current_password: string,
  new_password: string,
  confirm_password: string,
) => post('/api/change-password', { current_password, new_password, confirm_password }, token);

export const apiLogout = (token: string) =>
  post('/api/logout', {}, token);

export const apiProjects = async (token: string): Promise<ProjectsResponse> =>
  post('/api/projects', {}, token) as Promise<ProjectsResponse>;

export const apiAttendances = async (
  token: string,
  project_id: number | 'all' = 'all',
  month?: number,
  filter_mode: 'origin' | 'month' = 'origin',
  months?: number[],
  year?: number,
  company_ids?: number[],
  project_ids?: number[],
): Promise<AttendancesResponse> =>
  post('/api/attendances', { project_id, month, months, filter_mode, year, company_ids, project_ids }, token) as Promise<AttendancesResponse>;

export const apiPartnerAttendances = async (
  token: string,
  project_id: number | 'all' = 'all',
  month?: number,
  filter_mode: 'origin' | 'month' = 'origin',
  months?: number[],
  year?: number,
  company_ids?: number[],
  project_ids?: number[],
): Promise<PartnerAttendancesResponse> =>
  post('/api/partner-attendances', { project_id, month, months, filter_mode, year, company_ids, project_ids }, token) as Promise<PartnerAttendancesResponse>;

export const apiShipments = async (
  token: string,
  project_id: number | 'all' = 'all',
  month?: number,
  filter_mode: 'origin' | 'month' = 'origin',
  months?: number[],
  year?: number,
  company_ids?: number[],
  project_ids?: number[],
): Promise<ShipmentsResponse> =>
  post('/api/shipments', { project_id, month, months, filter_mode, year, company_ids, project_ids }, token) as Promise<ShipmentsResponse>;

export const apiOtherExpenses = async (
  token: string,
  project_id: number | 'all' = 'all',
  month?: number,
  filter_mode: 'origin' | 'month' = 'origin',
  months?: number[],
  year?: number,
  company_ids?: number[],
  project_ids?: number[],
): Promise<OtherExpensesResponse> =>
  post('/api/other-expenses', { project_id, month, months, filter_mode, year, company_ids, project_ids }, token) as Promise<OtherExpensesResponse>;

export const apiMaterials = async (
  token: string,
  project_id: number | 'all' = 'all',
  month?: number,
  filter_mode: 'origin' | 'month' = 'origin',
  months?: number[],
  year?: number,
  company_ids?: number[],
  project_ids?: number[],
): Promise<MaterialsResponse> =>
  post('/api/materials', { project_id, month, months, filter_mode, year, company_ids, project_ids }, token) as Promise<MaterialsResponse>;

export const apiInvoiced = async (
  token: string,
  project_id: number | 'all' = 'all',
  month?: number,
  filter_mode: 'origin' | 'month' = 'origin',
  months?: number[],
  year?: number,
  company_ids?: number[],
  project_ids?: number[],
): Promise<InvoicedResponse> =>
  post('/api/invoiced', { project_id, month, months, filter_mode, year, company_ids, project_ids }, token) as Promise<InvoicedResponse>;

export const apiPickingAnalyses = async (
  token: string,
  project_id: number | 'all' = 'all',
  month?: number,
  filter_mode: 'origin' | 'month' = 'origin',
  months?: number[],
  year?: number,
  company_ids?: number[],
  project_ids?: number[],
  all_periods?: boolean,
): Promise<PickingAnalysesResponse> =>
  post('/api/picking-analyses', { project_id, month, months, filter_mode, year, company_ids, project_ids, all_periods }, token) as Promise<PickingAnalysesResponse>;

export interface PickingAnalysisFormLine {
  note: string;
  product_cost: number;
  assets_qty: number;
  oenc: boolean;
}

export interface PickingAnalysisEditLine extends PickingAnalysisFormLine {
  id?: number;
}

export const apiCreatePickingAnalysis = async (
  token: string,
  project_id: number,
  end_date: string,
  lines: PickingAnalysisFormLine[],
  type: 'in' | 'out' | 'internal' | 'all' = 'all',
): Promise<CreatePickingAnalysisResponse> =>
  post('/api/picking-analyses/create', { project_id, end_date, lines, type }, token) as Promise<CreatePickingAnalysisResponse>;

export const apiDeletePickingAnalysis = async (
  token: string,
  analysis_id: number,
): Promise<ApiResponse> =>
  post('/api/picking-analyses/delete', { analysis_id }, token);

export const apiUpdatePickingAnalysis = async (
  token: string,
  analysis_id: number,
  end_date: string,
  lines: PickingAnalysisEditLine[],
): Promise<UpdatePickingAnalysisResponse> =>
  post('/api/picking-analyses/update', { analysis_id, end_date, lines }, token) as Promise<UpdatePickingAnalysisResponse>;

export const apiDuplicatePickingAnalysis = async (
  token: string,
  analysis_id: number,
): Promise<UpdatePickingAnalysisResponse> =>
  post('/api/picking-analyses/duplicate', { analysis_id }, token) as Promise<UpdatePickingAnalysisResponse>;

export const apiProjectBudgets = async (
  token: string,
  project_id: number,
): Promise<ProjectBudgetsResponse> =>
  post('/api/project-budgets', { project_id }, token) as Promise<ProjectBudgetsResponse>;

export const apiPaidstates = async (
  token: string,
  project_id: number | 'all' = 'all',
): Promise<PaidstatesResponse> =>
  post('/api/paidstates', { project_id }, token) as Promise<PaidstatesResponse>;

export interface NewPaidstateLine {
  budget_id: number;
  name: string;
  quantity: number;
  price_unit: number;
  certification_factor: number;
}

export const apiCreatePaidstate = async (
  token: string,
  project_id: number,
  lines: NewPaidstateLine[],
  date?: string,
): Promise<CreatePaidstateResponse> =>
  post('/api/paidstates/create', { project_id, lines: lines as unknown as Record<string, unknown>[], date }, token) as Promise<CreatePaidstateResponse>;

export const apiSetPaidstateState = async (
  token: string,
  paidstate_id: number,
  target_state: 'draft' | 'validated',
): Promise<CreatePaidstateResponse> =>
  post('/api/paidstates/set-state', { paidstate_id, target_state }, token) as Promise<CreatePaidstateResponse>;

export const apiDeletePaidstate = async (
  token: string,
  paidstate_id: number,
): Promise<ApiResponse> =>
  post('/api/paidstates/delete', { paidstate_id }, token);

export const apiUpdatePaidstatePrice = async (
  token: string,
  paidstate_id: number,
  price: number,
): Promise<CreatePaidstateResponse> =>
  post('/api/paidstates/update-price', { paidstate_id, price }, token) as Promise<CreatePaidstateResponse>;

export const apiUpdatePaidstateDate = async (
  token: string,
  paidstate_id: number,
  date: string,
): Promise<CreatePaidstateResponse> =>
  post('/api/paidstates/update-date', { paidstate_id, date }, token) as Promise<CreatePaidstateResponse>;

export const apiCertifications = async (
  token: string,
  project_id: number | 'all' = 'all',
): Promise<CertificationsResponse> =>
  post('/api/certifications', { project_id }, token) as Promise<CertificationsResponse>;

export const apiCreateCertification = async (
  token: string,
  project_id: number,
  budget_id: number,
): Promise<CertificationResponse> =>
  post('/api/certifications/create', { project_id, budget_id }, token) as Promise<CertificationResponse>;

export const apiDeleteCertification = async (
  token: string,
  certification_id: number,
): Promise<ApiResponse> =>
  post('/api/certifications/delete', { certification_id }, token) as Promise<ApiResponse>;

export const apiCertificationLines = async (
  token: string,
  certification_id: number,
): Promise<CertificationLinesResponse> =>
  post('/api/certifications/lines', { certification_id }, token) as Promise<CertificationLinesResponse>;

export const apiUpdateCertificationLine = async (
  token: string,
  line_id: number,
  field: 'quantity_to_cert' | 'quantity_to_cert_o',
  value: number,
): Promise<CertificationLineResponse> =>
  post('/api/certifications/update-line', { line_id, [field]: value }, token) as Promise<CertificationLineResponse>;

export const apiUpdateCertificationAdjustment = async (
  token: string,
  certification_id: number,
  total_fit: number,
): Promise<CertificationResponse> =>
  post('/api/certifications/update-adjustment', { certification_id, total_fit }, token) as Promise<CertificationResponse>;

export const apiValidateCertification = async (
  token: string,
  certification_id: number,
): Promise<CertificationResponse> =>
  post('/api/certifications/validate', { certification_id }, token) as Promise<CertificationResponse>;

export const apiResetDraftCertification = async (
  token: string,
  certification_id: number,
): Promise<CertificationResponse> =>
  post('/api/certifications/reset-draft', { certification_id }, token) as Promise<CertificationResponse>;

export const apiLoadCertification = async (
  token: string,
  certification_id: number,
): Promise<CertificationResponse> =>
  post('/api/certifications/load', { certification_id }, token) as Promise<CertificationResponse>;

export const apiCertifyCertification = async (
  token: string,
  certification_id: number,
): Promise<CertificationResponse> =>
  post('/api/certifications/certify', { certification_id }, token) as Promise<CertificationResponse>;

export const apiCertificationStagesHistory = async (
  token: string,
  project_id: number | 'all' = 'all',
): Promise<CertificationStagesHistoryResponse> =>
  post('/api/certification-stages-history', { project_id }, token) as Promise<CertificationStagesHistoryResponse>;

// ------------------------------------------------------------------ //
//  result.table                                                       //
// ------------------------------------------------------------------ //

export interface ResultTableItem {
  id: number;
  name: string;
  title: string;
  from_date: string | false;
  to_date: string | false;
  line_count: number;
  created_by?: string;
  states: string[];
  managers: { id: number; name: string }[];
  project_ids: { id: number; display_name: string }[];
}

export interface ResultTableLineItem {
  id: number;
  state_project: string;
  nexecution_manager: string;
  project_name: string;
  year: string;
  month: string;
  // Contrato
  contracted_sale: number;
  expansion_contract: number;
  contracted_cost: number;
  contracted_coefficient: number;
  pending_execution: number;
  // FdO / Cte origen
  fdo_orig: number;
  cte_orig: number;
  // Origen
  o_mat: number;
  o_partner: number;
  o_asist: number;
  o_viajes: number;
  o_otros: number;
  // Año
  fdo_year: number;
  cte_year: number;
  cte_year_mat: number;
  cte_year_partner: number;
  cte_year_asist: number;
  cte_year_viajes: number;
  cte_year_otros: number;
  // Mes
  fdo_mon: number;
  cte_mes: number;
  mat: number;
  partner: number;
  asist: number;
  viajes: number;
  otros: number;
  // A/P
  ap_year: number;
  ap_mon: number;
  // Resultado
  result_orig: number;
  result_year: number;
  // Márgenes
  mbrut_orig: number;
  mbrut_year: number;
  mnet_orig: number;
  mmnet_year: number;
}

export interface ResultTableDetailItem extends ResultTableItem {
  lines: ResultTableLineItem[];
}

export interface ResultTablesResponse extends ApiResponse {
  result_tables?: ResultTableItem[];
  total_records?: number;
}

export interface ResultTableDetailResponse extends ApiResponse {
  result_table?: ResultTableDetailItem;
}

export interface CreateResultTableResponse extends ApiResponse {
  result_table?: ResultTableItem;
}

export const apiResultTables = async (token: string): Promise<ResultTablesResponse> =>
  post('/api/result-tables', {}, token) as Promise<ResultTablesResponse>;

export const apiResultTableDetail = async (
  token: string,
  table_id: number,
): Promise<ResultTableDetailResponse> =>
  post('/api/result-tables/detail', { table_id }, token) as Promise<ResultTableDetailResponse>;

export const apiCreateResultTable = async (
  token: string,
  title: string,
  from_date: string,
  to_date: string,
): Promise<CreateResultTableResponse> =>
  post('/api/result-tables/create', { title, from_date, to_date }, token) as Promise<CreateResultTableResponse>;

export const apiUpdateAndCalcResultTable = async (
  token: string,
  table_id: number,
  from_date: string,
  to_date: string,
  project_ids: number[],
  manager_ids?: number[],
): Promise<ResultTableDetailResponse> =>
  post('/api/result-tables/update-and-calc', { table_id, from_date, to_date, project_ids, manager_ids }, token) as Promise<ResultTableDetailResponse>;

export const apiUpdateResultTableTitle = async (
  token: string,
  table_id: number,
  title: string,
): Promise<CreateResultTableResponse> =>
  post('/api/result-tables/update-title', { table_id, title }, token) as Promise<CreateResultTableResponse>;

export const apiDeleteResultTable = async (
  token: string,
  table_id: number,
): Promise<ApiResponse> =>
  post('/api/result-tables/delete', { table_id }, token) as Promise<ApiResponse>;

export const apiPortalPartners = async (token: string): Promise<PortalPartnersResponse> =>
  post('/api/portal-partners', {}, token) as Promise<PortalPartnersResponse>;

// ------------------------------------------------------------------ //
//  Budgets, Objetivos, Mano de Obra                                   //
// ------------------------------------------------------------------ //

export interface BudgetItem {
  id: number;
  code: string;
  name: string;
  display_name: string;
  state_name?: string;
}
export interface BudgetsResponse extends ApiResponse { budgets?: BudgetItem[]; }

export interface ObjectiveItem {
  id: number | null;
  date_from: string;
  date_to: string;
  product_id: number | false;
  product_name: string;
  daily_units: number;
  hh: number;
  /** UD / HH, calculado en Odoo */
  performance?: number;
  /** Solo lectura en el portal */
  employee_name?: string;
  partner_name?: string;
}
export interface ObjectivesResponse extends ApiResponse { objectives?: ObjectiveItem[]; }

export interface LaborLineItem {
  id: number;
  product_name: string;
  h_presupuesto: number;
  h_imputadas: number;
  resultado: number;
  desvio: number;
}
export interface LaborResponse extends ApiResponse {
  lines?: LaborLineItem[];
  total_labor?: number;
  total_material?: number;
  total_other?: number;
}

export interface ProductOption { id: number; name: string; }
export interface ProductsResponse extends ApiResponse { products?: ProductOption[]; }

export const apiBudgets = (token: string, project_id?: number): Promise<BudgetsResponse> =>
  post('/api/budgets', project_id ? { project_id } : {}, token) as Promise<BudgetsResponse>;

export const apiBudgetObjectives = (token: string, budget_id: number): Promise<ObjectivesResponse> =>
  post('/api/budget-objectives', { budget_id }, token) as Promise<ObjectivesResponse>;

export const apiBudgetObjectivesSave = (token: string, budget_id: number, objectives: ObjectiveItem[]): Promise<ApiResponse> =>
  post('/api/budget-objectives/save', { budget_id, objectives }, token);

export const apiBudgetObjectiveProducts = (token: string): Promise<ProductsResponse> =>
  post('/api/budget-objectives/products', {}, token) as Promise<ProductsResponse>;

export const apiBudgetLabor = (token: string, budget_id: number): Promise<LaborResponse> =>
  post('/api/budget-labor', { budget_id }, token) as Promise<LaborResponse>;

export const apiBudgetLaborCompute = (token: string, budget_id: number): Promise<LaborResponse> =>
  post('/api/budget-labor/compute', { budget_id }, token) as Promise<LaborResponse>;

// ------------------------------------------------------------------ //
//  Compras (purchase.order) — solo lectura                            //
// ------------------------------------------------------------------ //

export interface PurchaseItem {
  id: number;
  name: string;
  partner_name: string;
  project_name: string;
  company_name: string;
  user_name: string;
  date_order: string | false;
  date_approve: string | false;
  receipt_status: string;
  receipt_status_label: string;
  invoice_status: string;
  invoice_status_label: string;
  state: string;
  state_label: string;
  amount_untaxed: number;
  amount_total: number;
}

export interface PurchasesResponse extends ApiResponse {
  purchases?: PurchaseItem[];
  total_records?: number;
  total_untaxed?: number;
  total_amount?: number;
}

export interface PurchaseLineItem {
  id: number;
  display_type: 'line_section' | 'line_note' | false;
  name: string;
  product_name?: string;
  product_qty?: number;
  qty_received?: number;
  qty_invoiced?: number;
  uom_name?: string;
  price_unit?: number;
  discount?: number;
  taxes?: string;
  price_subtotal?: number;
  price_total?: number;
}

export interface PurchaseDetail {
  id: number;
  name: string;
  partner_name: string;
  partner_vat: string;
  partner_ref: string;
  project_name: string;
  company_name: string;
  user_name: string;
  currency_name: string;
  origin: string;
  date_order: string | false;
  date_approve: string | false;
  date_planned: string | false;
  picking_type_name: string;
  payment_term_name: string;
  receipt_status_label: string;
  invoice_status_label: string;
  state: string;
  state_label: string;
  notes: string;
  amount_untaxed: number;
  amount_tax: number;
  amount_total: number;
  invoices: { id: number; name: string; state: string }[];
  lines: PurchaseLineItem[];
}

export interface PurchaseDetailResponse extends ApiResponse {
  purchase?: PurchaseDetail;
}

export const apiPurchases = async (
  token: string,
  project_id: number | 'all' = 'all',
  state: string = 'all',
  search?: string,
): Promise<PurchasesResponse> =>
  post('/api/purchases', { project_id, state, search }, token) as Promise<PurchasesResponse>;

export const apiPurchaseDetail = async (token: string, purchase_id: number): Promise<PurchaseDetailResponse> =>
  post('/api/purchases/detail', { purchase_id }, token) as Promise<PurchaseDetailResponse>;

// ------------------------------------------------------------------ //
//  Otros gastos propios (other.expense) — el usuario es el proveedor  //
// ------------------------------------------------------------------ //

export interface MyExpenseLine {
  id: number;
  product_name: string;
  name: string;
  project_name: string;
  qty: number;
  price_unit: number;
  total: number;
}

export interface MyExpense {
  id: number;
  name: string;
  date: string | false;
  partner_name: string;
  user_name: string;
  company_id: number;
  company_name: string;
  state: string;
  state_label: string;
  project_names: string;
  total: number;
  lines?: MyExpenseLine[];
}

export interface MyExpensesResponse extends ApiResponse {
  expenses?: MyExpense[];
  total_records?: number;
  total_amount?: number;
}

export interface MyExpenseDetailResponse extends ApiResponse {
  expense?: MyExpense;
}

export interface ExpenseProductOption {
  id: number;
  code: string;
  name: string;
  display_name: string;
  price_unit: number;
}

export interface ExpenseProjectOption {
  id: number;
  display_name: string;
  company_id: number;
  company_name: string;
  state_name: string;
}

export interface MyExpenseOptionsResponse extends ApiResponse {
  partner_name?: string;
  companies?: { id: number; name: string }[];
  default_company_id?: number | false;
  products?: ExpenseProductOption[];
  projects?: ExpenseProjectOption[];
}

export interface NewExpenseLine {
  product_id: number;
  project_id: number;
  name: string;
  qty: number;
}

export const apiMyExpenses = async (token: string, state = 'all', search?: string): Promise<MyExpensesResponse> =>
  post('/api/my-expenses', { state, search }, token) as Promise<MyExpensesResponse>;

export const apiMyExpenseDetail = async (token: string, expense_id: number): Promise<MyExpenseDetailResponse> =>
  post('/api/my-expenses/detail', { expense_id }, token) as Promise<MyExpenseDetailResponse>;

export const apiMyExpenseOptions = async (token: string): Promise<MyExpenseOptionsResponse> =>
  post('/api/my-expenses/options', {}, token) as Promise<MyExpenseOptionsResponse>;

export const apiCreateMyExpense = async (
  token: string,
  date: string,
  company_id: number,
  lines: NewExpenseLine[],
): Promise<MyExpenseDetailResponse> =>
  post('/api/my-expenses/create', { date, company_id, lines: lines as unknown as Record<string, unknown>[] }, token) as Promise<MyExpenseDetailResponse>;

export const apiSetMyExpenseState = async (
  token: string,
  expense_id: number,
  state: 'draft' | 'done',
): Promise<MyExpenseDetailResponse> =>
  post('/api/my-expenses/set-state', { expense_id, state }, token) as Promise<MyExpenseDetailResponse>;

export const apiDeleteMyExpense = async (token: string, expense_id: number): Promise<ApiResponse> =>
  post('/api/my-expenses/delete', { expense_id }, token);

export const apiAddMyExpenseLines = async (
  token: string,
  expense_id: number,
  lines: NewExpenseLine[],
): Promise<MyExpenseDetailResponse> =>
  post('/api/my-expenses/add-lines', { expense_id, lines: lines as unknown as Record<string, unknown>[] }, token) as Promise<MyExpenseDetailResponse>;

export const apiUpdateMyExpense = async (
  token: string,
  expense_id: number,
  values: { date?: string; company_id?: number },
): Promise<MyExpenseDetailResponse> =>
  post('/api/my-expenses/update', { expense_id, ...values }, token) as Promise<MyExpenseDetailResponse>;

// ------------------------------------------------------------------ //
//  Proyectos propios (bim.project) — el usuario es resp. de ejecución //
// ------------------------------------------------------------------ //

export interface MyProject {
  id: number;
  company_id: number;
  company_name: string;
  code: string;
  name: string;
  customer_name: string;
  manager_name: string;
  foreman_name: string;
  t_desplazamiento: number;
  contracted_sale: number;
  contracted_cost: number;
  contracted_coefficient: number;
  expansion_contract: number;
  state_name: string;
}

export interface MyProjectsResponse extends ApiResponse {
  projects?: MyProject[];
  total_records?: number;
  partner_name?: string;
  companies?: { id: number; name: string }[];
  default_company_id?: number | false;
}

export interface MyProjectCreateResponse extends ApiResponse {
  project?: MyProject;
}

export const apiMyProjects = async (token: string, search?: string): Promise<MyProjectsResponse> =>
  post('/api/my-projects', { search }, token) as Promise<MyProjectsResponse>;

export const apiCreateMyProject = async (
  token: string,
  values: { company_id: number; name: string; contracted_sale: number; contracted_cost: number },
): Promise<MyProjectCreateResponse> =>
  post('/api/my-projects/create', values, token) as Promise<MyProjectCreateResponse>;

export const apiUpdateMyProject = async (
  token: string,
  project_id: number,
  values: { name: string; expansion_contract: number },
): Promise<MyProjectCreateResponse> =>
  post('/api/my-projects/update', { project_id, ...values }, token) as Promise<MyProjectCreateResponse>;

export interface PaidstateDetailLine {
  id: number;
  budget_id: number | false;
  budget_name: string;
  name: string;
  quantity: number;
  price_unit: number;
  certification_factor: number;
  amount: number;
  amount_total: number;
}

export interface PaidstateDetail extends PaidstateItem {
  company_name: string;
  object_name: string;
  type: string;
  amount: number;
  editable: boolean;
  lines: PaidstateDetailLine[];
  budgets: ProjectBudgetItem[];
}

export interface PaidstateDetailResponse extends ApiResponse {
  paidstate?: PaidstateDetail;
}

export const apiPaidstateDetail = async (token: string, paidstate_id: number): Promise<PaidstateDetailResponse> =>
  post('/api/paidstates/detail', { paidstate_id }, token) as Promise<PaidstateDetailResponse>;

export const apiSavePaidstate = async (
  token: string,
  paidstate_id: number,
  date: string,
  lines: (NewPaidstateLine & { id?: number })[],
): Promise<PaidstateDetailResponse> =>
  post('/api/paidstates/save', { paidstate_id, date, lines: lines as unknown as Record<string, unknown>[] }, token) as Promise<PaidstateDetailResponse>;

// ------------------------------------------------------------------ //
//  Editor de presupuesto (bim.concepts: capítulos y partidas manuales) //
// ------------------------------------------------------------------ //

export interface BudgetNode {
  id: number;
  parent_id: number | false;
  type: 'chapter' | 'departure';
  code: string;
  name: string;
  sequence: number;
  quantity: number;
  /** Coste unitario (manual o calculado) */
  cost: number;
  /** Importe de coste = cantidad × coste */
  amount: number;
  /** Margen % */
  margin: number;
  sale_price: number;
  sale_amount: number;
  /** Partida de precio manual: cantidad, coste y margen editables */
  is_manual: boolean;
  /** Partida con recursos (mano de obra, material...) creada desde Odoo */
  has_resources: boolean;
  /** Nº de líneas de medición de la partida */
  measure_count?: number;
}

export interface BudgetMeasurement {
  id: number;
  space_id: number | false;
  space: string;
  name: string;
  qty: number;
  length: number;
  width: number;
  height: number;
  formula_id: number | false;
  formula: string;
  subtotal: number;
  /** agreed · null (no suma) · modified_approved · modified_pending */
  characteristic: string;
  characteristic_label: string;
  stage: string;
}

export interface BudgetMeasurementsData {
  concept_id: number;
  measurements: BudgetMeasurement[];
  total: number;
  /** Espacios del presupuesto y fórmulas (desplegables) */
  spaces: { id: number; name: string }[];
  formulas: { id: number; name: string }[];
}

export interface BudgetMeasurementsResponse extends Partial<BudgetMeasurementsData> {
  success: boolean;
  error?: unknown;
}

export interface BudgetMeasurementValues {
  name?: string;
  space_id?: number | false;
  qty?: number;
  length?: number;
  width?: number;
  height?: number;
  formula_id?: number | false;
}

export interface BudgetEditorInfo {
  id: number;
  code: string;
  name: string;
  display_name: string;
  state_name: string;
  locked: boolean;
  default_margin: number;
  total_cost: number;
  total_sale: number;
  total_margin: number;
}

export interface BudgetStageItem {
  id: number;
  name: string;
  code: string;
  date_start: string | false;
  date_stop: string | false;
  state: string;
}

export interface BudgetEditorResponse extends ApiResponse {
  budget?: BudgetEditorInfo;
  nodes?: BudgetNode[];
  stages?: BudgetStageItem[];
  created_id?: number;
  /** Mediciones de la partida tras crear/modificar/borrar una línea */
  measurements?: BudgetMeasurementsData;
}

export interface BudgetNodeValues {
  name?: string;
  code?: string;
  quantity?: number;
  cost?: number;
  margin?: number;
}

export const apiBudgetEditor = (token: string, budget_id: number): Promise<BudgetEditorResponse> =>
  post('/api/budget-editor', { budget_id }, token) as Promise<BudgetEditorResponse>;

export const apiBudgetEditorMeasurements = (
  token: string,
  budget_id: number,
  concept_id: number,
): Promise<BudgetMeasurementsResponse> =>
  post('/api/budget-editor/measurements', { budget_id, concept_id }, token) as Promise<BudgetMeasurementsResponse>;

export const apiBudgetEditorMeasurement = (
  token: string,
  budget_id: number,
  concept_id: number,
  action: 'create' | 'update' | 'delete',
  measurement_id?: number,
  values: BudgetMeasurementValues = {},
): Promise<BudgetEditorResponse> =>
  post('/api/budget-editor/measurement', { budget_id, concept_id, action, measurement_id, values }, token) as Promise<BudgetEditorResponse>;

export const apiBudgetEditorCreate = (
  token: string,
  budget_id: number,
  type: 'chapter' | 'departure',
  parent_id: number | false,
  values: BudgetNodeValues = {},
): Promise<BudgetEditorResponse> =>
  post('/api/budget-editor/create', { budget_id, type, parent_id, ...values }, token) as Promise<BudgetEditorResponse>;

export const apiBudgetEditorUpdate = (
  token: string,
  budget_id: number,
  concept_id: number,
  values: BudgetNodeValues,
): Promise<BudgetEditorResponse> =>
  post('/api/budget-editor/update', { budget_id, concept_id, values: values as Record<string, unknown> }, token) as Promise<BudgetEditorResponse>;

export const apiBudgetEditorDelete = (token: string, budget_id: number, concept_id: number): Promise<BudgetEditorResponse> =>
  post('/api/budget-editor/delete', { budget_id, concept_id }, token) as Promise<BudgetEditorResponse>;

export const apiBudgetEditorMove = (
  token: string,
  budget_id: number,
  concept_id: number,
  direction: 'up' | 'down',
): Promise<BudgetEditorResponse> =>
  post('/api/budget-editor/move', { budget_id, concept_id, direction }, token) as Promise<BudgetEditorResponse>;

export const apiBudgetEditorRecalculate = (token: string, budget_id: number): Promise<BudgetEditorResponse> =>
  post('/api/budget-editor/recalculate', { budget_id }, token) as Promise<BudgetEditorResponse>;

// ------------------------------------------------------------------ //
//  Contabilidad (portal_accounting)                                   //
// ------------------------------------------------------------------ //

export interface AccountingCompany { id: number; name: string; short?: string }
export interface AccountingAmountRow { id?: number; name: string; amount: number }
export interface AccountingAging {
  current: number; d30: number; d60: number; d90: number; d90p: number; overdue: number; total: number;
}

/** Retención de garantía pendiente de una factura (no es deuda: se devuelve/paga en su fecha). */
export interface AccountingRetention {
  move_id: number;
  invoice: string;
  kind: 'customers' | 'suppliers';
  company_id: number | false;
  partner_id: number | false;
  partner: string;
  project_id: number | false;
  project: string;
  amount: number;
  invoice_date: string | null;
  /** Clientes: Fecha Fin de Garantía del proyecto (null = pendiente). Proveedores: fecha de factura + 1 año. */
  return_date: string | null;
  overdue: boolean;
}

export interface AccountingRetentionTotals { total: number; count: number; undated: number; undated_count: number; overdue: number }
export interface AccountingRetentionSummary { customers: AccountingRetentionTotals; suppliers: AccountingRetentionTotals }

export interface AccountingDebtCompany {
  id: number; name: string; short: string;
  customers: { total: number; overdue: number; count: number };
  suppliers: { total: number; overdue: number; count: number };
  retention?: { customers: number; suppliers: number };
  draft_bills_count: number; draft_bills_amount: number; to_check_count: number;
}

export interface AccountingOverviewResponse extends ApiResponse {
  today?: string;
  companies?: AccountingCompany[];
  selected_company_ids?: number[];
  debt?: { customers: AccountingAging & { count: number }; suppliers: AccountingAging & { count: number } };
  debt_companies?: AccountingDebtCompany[];
  retentions?: AccountingRetentionSummary;
  retention_items?: AccountingRetention[];
  overdue_customers?: AccountingAmountRow[];
  overdue_suppliers?: AccountingAmountRow[];
  treasury?: { id: number; name: string; type: string; company: string; company_short: string; portfolio: boolean; entity: string; balance: number }[];
  treasury_total?: number;
  treasury_liquid?: number;
  monthly?: { month: string; in: number; out: number; net: number }[];
  payments_in_12m?: number;
  payments_out_12m?: number;
  adjustments_monthly_out?: number;
  top_customers?: AccountingAmountRow[];
  top_suppliers?: AccountingAmountRow[];
  methods_in?: AccountingAmountRow[];
  methods_out?: AccountingAmountRow[];
  top_projects?: { name: string; company_short: string; amount: number }[];
}

export interface AccountingFutureMove {
  date: string; partner: string; ref: string; amount: number; balance: number; draft: boolean;
}

export interface AccountingBankJournal {
  id: number;
  name: string;
  type: string;
  company: string;
  company_id: number;
  bank_account: string;
  balance: number;
  statement_balance: number | null;
  statement_date: string | null;
  pending_count: number;
  pending_amount: number;
  forecast_balance: number;
  future_moves: AccountingFutureMove[];
}

export interface AccountingBanksResponse extends ApiResponse {
  today?: string;
  companies?: AccountingCompany[];
  selected_company_ids?: number[];
  journals?: AccountingBankJournal[];
}

export const apiAccountingOverview = (token: string, company_ids: number[] = []): Promise<AccountingOverviewResponse> =>
  post('/api/accounting/overview', { company_ids }, token) as Promise<AccountingOverviewResponse>;

export const apiAccountingBanks = (token: string, company_ids: number[] = []): Promise<AccountingBanksResponse> =>
  post('/api/accounting/banks', { company_ids }, token) as Promise<AccountingBanksResponse>;

export interface AccountingForecastEvent {
  date: string;
  kind: 'in' | 'out' | 'adj';
  amount: number;
  company_id: number;
  concept: string;
  journal_id: number | false;
  journal: string;
  draft: boolean;
}

export interface AccountingAdjustment {
  id: number;
  /** 'period' = Contabilidad › Previsión de Tesorería; 'recurring' = asiento recurrente en borrador */
  source?: 'period' | 'recurring';
  name: string;
  journal_id: number | false;
  journal: string;
  company_id: number;
  start: string;
  until: string | null;
  months: number;
  next_date: string | null;
  amount: number;
  only_business_days?: boolean;
}

export interface AccountingForecastJournal {
  id: number;
  name: string;
  company_id: number;
  kind: 'banco' | 'cartera' | 'tarjeta' | 'efectivo' | 'fintech';
  entity: string;
  portfolio: boolean;
  bank_account: string;
  balance: number;
  has_statement: boolean;
  statement_balance: number;
  statement_date: string | null;
  pending_count: number;
  pending_amount: number;
}

export interface AccountingForecastResponse extends ApiResponse {
  today?: string;
  companies?: AccountingCompany[];
  selected_company_ids?: number[];
  journals?: AccountingForecastJournal[];
  events?: AccountingForecastEvent[];
  adjustments?: AccountingAdjustment[];
  estimate?: { company_id: number; in: number; out: number }[];
  estimate_days?: number;
  retentions?: AccountingRetentionSummary;
  retention_items?: AccountingRetention[];
}

export const apiAccountingForecast = (token: string, company_ids: number[] = []): Promise<AccountingForecastResponse> =>
  post('/api/accounting/forecast', { company_ids }, token) as Promise<AccountingForecastResponse>;

export interface AccountingUnmapped { year: number; code: string; name: string; amount: number; to: string }

export interface AccountingAnalysisResponse extends ApiResponse {
  today?: string;
  companies?: AccountingCompany[];
  selected_company_ids?: number[];
  years?: number[];
  days?: number[];
  partial_last_year?: boolean;
  /** Meses analizados de cada ejercicio (misma posición que `years`). */
  months_by_year?: number[][];
  values?: Record<string, number[]>;
  unmapped?: AccountingUnmapped[];
  employees_now?: number;
  /** Retenciones de garantía pendientes hoy (informativo: siguen dentro de los saldos contables). */
  retentions?: AccountingRetentionSummary;
  include_draft?: boolean;
  available_years?: number[];
  /** Explotación mes a mes (si se pidió `monthly`): una columna por mes elegido ya empezado. */
  monthly?: { years: number[]; months: number[]; days: number[]; values: Record<string, number[]> } | null;
}

/** Ejercicio a analizar y sus meses (vacío = año completo). */
export interface AccountingPeriod { year: number; months: number[] }

/** `periods`: ejercicios a comparar con sus meses (vacío = los 3 últimos años completos). */
export const apiAccountingAnalysis = (token: string, company_ids: number[] = [], periods: AccountingPeriod[] = [], include_draft = true, monthly = false): Promise<AccountingAnalysisResponse> =>
  post('/api/accounting/analysis', { company_ids, periods, include_draft, monthly }, token) as Promise<AccountingAnalysisResponse>;

/** Parte del pendiente: solo deuda (por defecto), solo retenciones de garantía o ambas. */
export type AccountingDebtPart = 'debt' | 'ret' | 'all';

/** Descripción de un importe a desglosar en apuntes (la interpreta Odoo). */
export type AccountingDrillSpec =
  | { t: 'debt'; side: 'customers' | 'suppliers'; overdue?: boolean; partner?: number; r?: AccountingDebtPart; c?: number[]; l?: string }
  | { t: 'treasury'; j?: number[]; c?: number[]; l?: string }
  | { t: 'pay'; dir: 'in' | 'out'; month?: string; partner?: number; c?: number[]; l?: string }
  | { t: 'sched'; dir: 'in' | 'out'; to?: string; j?: number[]; c?: number[]; l?: string }
  | { t: 'estim'; r?: AccountingDebtPart; c?: number[]; l?: string }
  | { t: 'acct'; key: string; year: number; m?: number[]; draft?: boolean; c?: number[]; l?: string }
  | { t: 'free'; from?: string; to?: string; account?: string; journal?: number; partner?: string; text?: string; draft?: boolean; c?: number[]; l?: string };

export interface AccountingMoveLine {
  id: number; date: string | null; move_id: number | false; move: string; journal: string; account: string; partner: string;
  label: string; ref: string; debit: number; credit: number; balance: number; residual: number; date_maturity: string | null;
  /** Parte del pendiente que es retención de garantía (en deuda y estimación). */
  retention?: number;
  state: string; company_id: number | false;
}

export interface AccountingMoveLinesResponse extends ApiResponse {
  today?: string;
  companies?: AccountingCompany[];
  selected_company_ids?: number[];
  count?: number;
  offset?: number;
  limit?: number;
  totals?: { debit: number; credit: number; balance: number; residual: number };
  lines?: AccountingMoveLine[];
  groups?: { company_id: number; count: number; debit: number; credit: number; balance: number; residual: number }[];
  /** Subgrupos del nodo pedido (id 0 = sin contacto; en meses, id 'AAAA-MM'). */
  subgroups?: AccountingMoveLineGroup[];
  /** Primer nivel de la vista agrupada (cuando se pide root_group). */
  root_groups?: AccountingMoveLineGroup[] | null;
  root_group?: AccountingMoveLineDim | null;
  journals?: { id: number; name: string; company_id: number }[];
  odoo_url?: string;
}

export interface AccountingMoveLineGroup { id: number | string; name: string; count: number; debit: number; credit: number; balance: number; residual: number }

/** Dimensiones de agrupación de los apuntes. */
export type AccountingMoveLineDim = 'company' | 'account' | 'partner' | 'month';

export interface AccountingMoveLinesScope {
  only_company?: number;
  only_account?: number;
  only_partner?: number;
  /** Filtros del nodo desplegado: id de compañía, cuenta o contacto (0 = sin contacto) y mes 'AAAA-MM'. */
  path?: Partial<Record<AccountingMoveLineDim, number | string>>;
  /** Siguiente nivel de agrupación bajo `path`. */
  group_by?: AccountingMoveLineDim;
  /** Primer nivel de la vista agrupada, devuelto con la página de apuntes. */
  root_group?: AccountingMoveLineDim;
}

export const apiAccountingMoveLines = (
  token: string, spec: AccountingDrillSpec, company_ids: number[] = [], offset = 0, limit = 100, scope: AccountingMoveLinesScope = {},
): Promise<AccountingMoveLinesResponse> =>
  post('/api/accounting/move-lines', { spec: spec as unknown as Record<string, unknown>, company_ids, offset, limit, ...scope }, token) as Promise<AccountingMoveLinesResponse>;
