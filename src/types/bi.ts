export interface DimCustomer {
  customer_code: string;
  customer_type: string;
  customer_name: string;
  phone: string;
  email: string;
  address: string;
  area: string;
  ward: string;
  company: string;
  tax_code: string;
  debt: number;
  total_sales: number;
  last_transaction_date: string;
  is_active: number;
}

export interface DimEmployee {
  employee_code: string;
  employee_name: string;
  phone: string;
  department: string;
  title: string;
  login: string;
  branch_working: string;
}

export interface DimProduct {
  product_code: string;
  barcode: string;
  product_name: string;
  product_type: string;
  category_path: string;
  category_group: string;
  category_leaf: string;
  brand: string;
  sale_price: number;
  cost_price: number;
  stock_on_hand: number;
  uom: string;
  is_active: number;
  is_direct_sale: number;
}

export interface FactOrder {
  order_code: string;
  order_time: string;
  order_date: string;
  customer_code: string;
  seller: string;
  sales_channel: string;
  amount_due: number;
  amount_paid: number;
  status: string;
  invoice_code: string;
  note: string;
}

export interface FactOrderLine {
  order_line_id: number;
  order_code: string;
  product_code: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  discount_amount: number;
  line_total: number;
}

export interface FactInvoice {
  invoice_code: string;
  invoice_time: string;
  invoice_date: string;
  invoice_month: string;
  seller: string;
  sales_channel: string;
  customer_code: string;
  order_code: string;
  pricebook: string;
  invoice_discount_amount: number;
  invoice_discount_percent: number;
  total_amount: number;
  pay_cash: number;
  pay_card: number;
  pay_transfer: number;
  note: string;
  order_status: string;
  is_returned: number;
}

export interface FactInvoiceLine {
  invoice_line_id: number;
  invoice_code: string;
  product_code: string;
  quantity: number;
  unit_price: number;
  line_discount_percent: number;
  line_discount_amount: number;
  line_total: number;
}

export interface DatasetBundle {
  sourceLabel: string;
  customers: DimCustomer[];
  employees: DimEmployee[];
  products: DimProduct[];
  orders: FactOrder[];
  orderLines: FactOrderLine[];
  invoices: FactInvoice[];
  invoiceLines: FactInvoiceLine[];
}

export interface DashboardFilters {
  dateStart: string;
  dateEnd: string;
  channel: string;
  category: string;
  area: string;
  seller: string;
  status: 'ALL' | 'COMPLETED' | 'RETURNED';
  search: string;
}

export interface UnitEconomicsConfig {
  platformFeePct: number;
  kocCommissionPct: number;
  returnShippingFee: number;
  onlineChannelsOnly: boolean;
}

export interface ExecutiveKpis {
  gmv: number;
  netRevenue: number;
  returnedRevenue: number;
  returnRatePct: number;
  totalInvoices: number;
  completedInvoices: number;
  returnedInvoices: number;
  activeCustomers: number;
  aov: number;
  unitsSold: number;
  avgBasketSize: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  platformFee: number;
  kocFee: number;
  returnShippingCost: number;
  estimatedNetProfit: number;
  estimatedNetMarginPct: number;
  isLineAttributed: boolean;
}

export interface ChannelMetric {
  channel: string;
  totalInvoices: number;
  completedInvoices: number;
  returnedInvoices: number;
  returnRatePct: number;
  gmv: number;
  netRevenue: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  estimatedNetProfit: number;
  estimatedNetMarginPct: number;
  aov: number;
}

export interface MonthlyMetric {
  month: string;
  gmv: number;
  netRevenue: number;
  returnedRevenue: number;
  totalInvoices: number;
  returnedInvoices: number;
  returnRatePct: number;
  grossProfit: number;
}

export interface ProductPerformance {
  product_code: string;
  product_name: string;
  category_leaf: string;
  sale_price: number;
  cost_price: number;
  unit_margin_pct: number;
  stock_on_hand: number;
  units_sold: number;
  returned_units: number;
  net_revenue: number;
  cogs: number;
  gross_profit: number;
  gross_margin_pct: number;
  invoice_appearances: number;
}

export interface AreaMetric {
  area: string;
  registeredCustomers: number;
  activeBuyers: number;
  completedInvoices: number;
  returnedInvoices: number;
  returnRatePct: number;
  netRevenue: number;
}

export interface SellerMetric {
  seller: string;
  employeeCode: string;
  department: string;
  branchWorking: string;
  totalInvoices: number;
  completedInvoices: number;
  returnedInvoices: number;
  returnRatePct: number;
  netRevenue: number;
  aov: number;
}

export interface OrderReconciliationSummary {
  totalOrders: number;
  completedWithInvoice: number;
  completedWithoutInvoice: number;
  cancelledOrders: number;
  inProgressOrders: number;
  uninvoicedCompletedValue: number;
  uninvoicedOrders: FactOrder[];
}

export interface CcrNarrative {
  id: string;
  title: string;
  severity: 'info' | 'warning' | 'critical' | 'positive';
  context: string;
  complication: string;
  resolution: string;
}

export interface DataQualityCheck {
  checkName: string;
  category: 'Integrity' | 'Completeness' | 'Formatting' | 'Reconciliation';
  status: 'PASS' | 'WARN' | 'INFO';
  metricValue: string;
  detail: string;
}

export type RfmSegmentName =
  | 'VIP / Champions'
  | 'Loyal Fans'
  | 'Potential / Newbies'
  | 'At-Risk'
  | 'Reseller Alert'
  | 'Return-Only'
  | 'Dormant / Never Ordered';

export interface CustomerRfmRow {
  customer_code: string;
  customer_name: string;
  phone: string;
  area: string;
  recencyDays: number | null;
  frequency: number;
  monetary: number;
  returnedCount: number;
  totalInvoices: number;
  returnRatePct: number;
  rScore: number;
  fScore: number;
  mScore: number;
  rfmComposite: number;
  segment: RfmSegmentName;
  resellerReason: string;
  earlyAccessEligible: boolean;
  lastOrderDate: string;
}

export interface BasketKpis {
  completedTransactions: number;
  multiItemBaskets: number;
  multiItemRatePct: number;
  avgLinesPerBasket: number;
  aov: number;
}

export interface AssociationRule {
  id: string;
  antecedentCode: string;
  antecedentName: string;
  consequentCode: string;
  consequentName: string;
  pairCount: number;
  antecedentCount: number;
  consequentCount: number;
  support: number;
  confidence: number;
  lift: number;
  combinedRetailPrice: number;
  combinedCostPrice: number;
  combinedMarginPct: number;
  minStock: number;
  stockSafe: boolean;
}
