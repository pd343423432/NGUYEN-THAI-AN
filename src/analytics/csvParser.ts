import * as XLSX from 'xlsx';
import type {
  DatasetBundle,
  DimCustomer,
  DimEmployee,
  DimProduct,
  FactInvoice,
  FactInvoiceLine,
  FactOrder,
  FactOrderLine,
} from '../types/bi';

/**
 * RFC-4180 CSV parser supporting UTF-8 BOM, quoted commas, newlines inside quotes, and escaped quotes.
 */
export function parseCsvRows(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== '')) rows.push(row);
  }
  return rows;
}

export function parseCsvRecords(text: string): Record<string, string>[] {
  const rows = parseCsvRows(text);
  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map((r) => {
    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rec[h] = r[idx] ?? '';
    });
    return rec;
  });
}

export function toNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  if (val === null || val === undefined || val === '') return fallback;
  const cleaned = String(val).replace(/,/g, '').trim();
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function normalizeDateOnly(raw: unknown): string {
  if (!raw) return '';
  const s = String(raw).trim();
  const isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    return d.toISOString().slice(0, 10);
  }
  return s.slice(0, 10);
}

export function normalizeMonth(raw: unknown): string {
  const dateOnly = normalizeDateOnly(raw);
  return dateOnly.length >= 7 ? dateOnly.slice(0, 7) : '';
}

export function mapCustomers(records: Record<string, unknown>[]): DimCustomer[] {
  return records.map((r) => ({
    customer_code: String(r.customer_code ?? '').trim(),
    customer_type: String(r.customer_type ?? 'Cá nhân').trim(),
    customer_name: String(r.customer_name ?? '').trim(),
    phone: String(r.phone ?? '').trim(),
    email: String(r.email ?? '').trim(),
    address: String(r.address ?? '').trim(),
    area: String(r.area ?? '').trim() || 'Unknown',
    ward: String(r.ward ?? '').trim(),
    company: String(r.company ?? '').trim(),
    tax_code: String(r.tax_code ?? '').trim(),
    debt: toNum(r.debt, 0),
    total_sales: toNum(r.total_sales, 0),
    last_transaction_date: normalizeDateOnly(r.last_transaction_date),
    is_active: toNum(r.is_active, 1),
  }));
}

export function mapEmployees(records: Record<string, unknown>[]): DimEmployee[] {
  return records.map((r) => ({
    employee_code: String(r.employee_code ?? '').trim(),
    employee_name: String(r.employee_name ?? '').trim(),
    phone: String(r.phone ?? '').trim(),
    department: String(r.department ?? '').trim(),
    title: String(r.title ?? '').trim(),
    login: String(r.login ?? '').trim(),
    branch_working: String(r.branch_working ?? '').trim(),
  }));
}

export function mapProducts(records: Record<string, unknown>[]): DimProduct[] {
  return records.map((r) => {
    const categoryPath = String(r.category_path ?? '').trim();
    const parts = categoryPath.split('>').map((s) => s.trim()).filter(Boolean);
    return {
      product_code: String(r.product_code ?? '').trim(),
      barcode: String(r.barcode ?? '').trim(),
      product_name: String(r.product_name ?? '').trim(),
      product_type: String(r.product_type ?? 'Hàng hóa').trim(),
      category_path: categoryPath,
      category_group: parts[1] ?? parts[0] ?? 'Uncategorized',
      category_leaf: parts[parts.length - 1] ?? 'Uncategorized',
      brand: String(r.brand ?? 'FORM Studio').trim(),
      sale_price: toNum(r.sale_price, 0),
      cost_price: toNum(r.cost_price, 0),
      stock_on_hand: toNum(r.stock_on_hand, 0),
      uom: String(r.uom ?? 'Cái').trim(),
      is_active: toNum(r.is_active, 1),
      is_direct_sale: toNum(r.is_direct_sale, 1),
    };
  });
}

export function mapOrders(records: Record<string, unknown>[]): FactOrder[] {
  return records.map((r) => {
    const orderTime = String(r.order_time ?? '').trim();
    return {
      order_code: String(r.order_code ?? '').trim(),
      order_time: orderTime,
      order_date: normalizeDateOnly(orderTime),
      customer_code: String(r.customer_code ?? '').trim(),
      seller: String(r.seller ?? '').trim(),
      sales_channel: String(r.sales_channel ?? '').trim(),
      amount_due: toNum(r.amount_due, 0),
      amount_paid: toNum(r.amount_paid, 0),
      status: String(r.status ?? '').trim(),
      invoice_code: String(r.invoice_code ?? '').trim(),
      note: String(r.note ?? '').trim(),
    };
  });
}

export function mapOrderLines(records: Record<string, unknown>[]): FactOrderLine[] {
  return records.map((r, idx) => ({
    order_line_id: toNum(r.order_line_id, idx + 1),
    order_code: String(r.order_code ?? '').trim(),
    product_code: String(r.product_code ?? '').trim(),
    quantity: toNum(r.quantity, 0),
    unit_price: toNum(r.unit_price, 0),
    discount_percent: toNum(r.discount_percent, 0),
    discount_amount: toNum(r.discount_amount, 0),
    line_total: toNum(r.line_total, 0),
  }));
}

export function mapInvoices(records: Record<string, unknown>[]): FactInvoice[] {
  return records.map((r) => {
    const invoiceTime = String(r.invoice_time ?? '').trim();
    const rawReturned = r.is_returned;
    const isReturned =
      rawReturned === 1 ||
      rawReturned === '1' ||
      rawReturned === true ||
      String(rawReturned).toLowerCase() === 'true' ||
      String(r.order_status ?? '').toUpperCase() === 'RETURNED'
        ? 1
        : 0;
    return {
      invoice_code: String(r.invoice_code ?? '').trim(),
      invoice_time: invoiceTime,
      invoice_date: normalizeDateOnly(invoiceTime),
      invoice_month: normalizeMonth(invoiceTime),
      seller: String(r.seller ?? '').trim(),
      sales_channel: String(r.sales_channel ?? '').trim(),
      customer_code: String(r.customer_code ?? '').trim(),
      order_code: String(r.order_code ?? '').trim(),
      pricebook: String(r.pricebook ?? 'Bảng giá chung').trim(),
      invoice_discount_amount: toNum(r.invoice_discount_amount, 0),
      invoice_discount_percent: toNum(r.invoice_discount_percent, 0),
      total_amount: toNum(r.total_amount, 0),
      pay_cash: toNum(r.pay_cash, 0),
      pay_card: toNum(r.pay_card, 0),
      pay_transfer: toNum(r.pay_transfer, 0),
      note: String(r.note ?? '').trim(),
      order_status: String(r.order_status ?? (isReturned ? 'RETURNED' : 'COMPLETED')).trim(),
      is_returned: isReturned,
    };
  });
}

export function mapInvoiceLines(records: Record<string, unknown>[]): FactInvoiceLine[] {
  return records.map((r, idx) => ({
    invoice_line_id: toNum(r.invoice_line_id, idx + 1),
    invoice_code: String(r.invoice_code ?? '').trim(),
    product_code: String(r.product_code ?? '').trim(),
    quantity: toNum(r.quantity, 0),
    unit_price: toNum(r.unit_price, 0),
    line_discount_percent: toNum(r.line_discount_percent, 0),
    line_discount_amount: toNum(r.line_discount_amount, 0),
    line_total: toNum(r.line_total, 0),
  }));
}

export function buildDatasetFromCsvStrings(texts: {
  customers: string;
  employees: string;
  products: string;
  orders: string;
  orderLines: string;
  invoices: string;
  invoiceLines: string;
}, sourceLabel = 'FORM Studio (GitHub Dataset)'): DatasetBundle {
  return {
    sourceLabel,
    customers: mapCustomers(parseCsvRecords(texts.customers)),
    employees: mapEmployees(parseCsvRecords(texts.employees)),
    products: mapProducts(parseCsvRecords(texts.products)),
    orders: mapOrders(parseCsvRecords(texts.orders)),
    orderLines: mapOrderLines(parseCsvRecords(texts.orderLines)),
    invoices: mapInvoices(parseCsvRecords(texts.invoices)),
    invoiceLines: mapInvoiceLines(parseCsvRecords(texts.invoiceLines)),
  };
}

/**
 * Parses uploaded multi-sheet Excel (.xlsx) or one/more CSV files into a DatasetBundle.
 * Merges uploaded tables on top of baseDataset if only partial tables are uploaded,
 * or parses a complete KiotViet multi-sheet export workbook cleanly.
 */
export async function parseUploadedFiles(
  fileList: File[],
  baseDataset?: DatasetBundle
): Promise<{ dataset: DatasetBundle; updatedTables: string[] }> {
  const next: DatasetBundle = baseDataset
    ? {
        ...baseDataset,
        sourceLabel: fileList.map((f) => f.name).join(', '),
      }
    : {
        sourceLabel: fileList.map((f) => f.name).join(', '),
        customers: [],
        employees: [],
        products: [],
        orders: [],
        orderLines: [],
        invoices: [],
        invoiceLines: [],
      };

  const updatedTables: string[] = [];

  const applyTable = (tableKey: string, records: Record<string, unknown>[]) => {
    const upper = tableKey.toUpperCase().replace(/\s+/g, '_');
    if (upper.includes('DIM_CUSTOMER') || upper === 'CUSTOMERS') {
      next.customers = mapCustomers(records);
      updatedTables.push('DIM_CUSTOMERS');
    } else if (upper.includes('DIM_EMPLOYEE') || upper === 'EMPLOYEES') {
      next.employees = mapEmployees(records);
      updatedTables.push('DIM_EMPLOYEES');
    } else if (upper.includes('DIM_PRODUCT') || upper === 'PRODUCTS') {
      next.products = mapProducts(records);
      updatedTables.push('DIM_PRODUCTS');
    } else if (upper.includes('FACT_ORDERS_LINE') || upper.includes('ORDER_LINE')) {
      next.orderLines = mapOrderLines(records);
      updatedTables.push('FACT_ORDERS_LINES');
    } else if (upper.includes('FACT_ORDER') || upper === 'ORDERS') {
      next.orders = mapOrders(records);
      updatedTables.push('FACT_ORDERS');
    } else if (upper.includes('FACT_INVOICE_LINE') || upper.includes('INVOICE_LINE')) {
      next.invoiceLines = mapInvoiceLines(records);
      updatedTables.push('FACT_INVOICE_LINES');
    } else if (upper.includes('FACT_INVOICE') || upper === 'INVOICES') {
      next.invoices = mapInvoices(records);
      updatedTables.push('FACT_INVOICES');
    } else if (records.length > 0) {
      // Detect by column signatures
      const cols = new Set(Object.keys(records[0]));
      if (cols.has('invoice_line_id') || (cols.has('invoice_code') && cols.has('product_code') && cols.has('line_total'))) {
        next.invoiceLines = mapInvoiceLines(records);
        updatedTables.push('FACT_INVOICE_LINES');
      } else if (cols.has('invoice_code') && cols.has('total_amount')) {
        next.invoices = mapInvoices(records);
        updatedTables.push('FACT_INVOICES');
      } else if (cols.has('order_line_id') || (cols.has('order_code') && cols.has('product_code'))) {
        next.orderLines = mapOrderLines(records);
        updatedTables.push('FACT_ORDERS_LINES');
      } else if (cols.has('order_code') && cols.has('amount_due')) {
        next.orders = mapOrders(records);
        updatedTables.push('FACT_ORDERS');
      } else if (cols.has('product_code') && cols.has('sale_price')) {
        next.products = mapProducts(records);
        updatedTables.push('DIM_PRODUCTS');
      } else if (cols.has('customer_code') && cols.has('customer_name')) {
        next.customers = mapCustomers(records);
        updatedTables.push('DIM_CUSTOMERS');
      } else if (cols.has('employee_code') && cols.has('employee_name')) {
        next.employees = mapEmployees(records);
        updatedTables.push('DIM_EMPLOYEES');
      }
    }
  };

  for (const file of fileList) {
    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.csv')) {
      const text = await file.text();
      const records = parseCsvRecords(text);
      if (records.length === 0) {
        throw new Error(`CSV file "${file.name}" has no data rows or invalid headers.`);
      }
      applyTable(file.name.replace(/\.csv$/i, ''), records);
    } else if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      for (const sheetName of wb.SheetNames) {
        const ws = wb.Sheets[sheetName];
        const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
        if (records.length > 0) {
          applyTable(sheetName, records);
        }
      }
    } else {
      throw new Error(`Unsupported file format "${file.name}". Please upload .csv, .xlsx, or .xls files.`);
    }
  }

  if (updatedTables.length === 0) {
    throw new Error(
      'Could not match uploaded columns to KiotViet / FORM Studio schema (DIM_CUSTOMERS, DIM_PRODUCTS, FACT_INVOICES, FACT_INVOICE_LINES, FACT_ORDERS).'
    );
  }

  return { dataset: next, updatedTables: Array.from(new Set(updatedTables)) };
}
