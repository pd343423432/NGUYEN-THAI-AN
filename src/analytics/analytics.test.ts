import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildDatasetFromCsvStrings, normalizeDateOnly } from './csvParser';
import {
  applyInvoiceFilters,
  computeChannelBreakdown,
  computeDataQualityReport,
  computeExecutiveKpis,
  computeOrderReconciliation,
  getDefaultFilters,
} from './metrics';
import { computeRfmSegmentation } from './rfm';
import { computeBasketKpis, mineAssociationRules, simulateBundleEconomics } from './mba';

function loadRealDataset() {
  const dataDir = path.resolve(process.cwd(), 'public/data');
  return buildDatasetFromCsvStrings({
    customers: fs.readFileSync(path.join(dataDir, 'DIM_CUSTOMERS.csv'), 'utf-8'),
    employees: fs.readFileSync(path.join(dataDir, 'DIM_EMPLOYEES.csv'), 'utf-8'),
    products: fs.readFileSync(path.join(dataDir, 'DIM_PRODUCTS.csv'), 'utf-8'),
    orders: fs.readFileSync(path.join(dataDir, 'FACT_ORDERS.csv'), 'utf-8'),
    orderLines: fs.readFileSync(path.join(dataDir, 'FACT_ORDERS_LINES.csv'), 'utf-8'),
    invoices: fs.readFileSync(path.join(dataDir, 'FACT_INVOICES.csv'), 'utf-8'),
    invoiceLines: fs.readFileSync(path.join(dataDir, 'FACT_INVOICE_LINES.csv'), 'utf-8'),
  });
}

test('Real FORM Studio dataset loads exact row counts and normalizes mixed dates', () => {
  const ds = loadRealDataset();
  assert.equal(ds.customers.length, 500);
  assert.equal(ds.employees.length, 4);
  assert.equal(ds.products.length, 12);
  assert.equal(ds.orders.length, 500);
  assert.equal(ds.orderLines.length, 810);
  assert.equal(ds.invoices.length, 412);
  assert.equal(ds.invoiceLines.length, 664);

  assert.equal(normalizeDateOnly('2026-03-01'), '2026-03-01');
  assert.equal(normalizeDateOnly('2026-12-30 23:32:57'), '2026-12-30');
});

test('Executive KPIs reconcile exactly against verified FORM Studio totals', () => {
  const ds = loadRealDataset();
  const filters = getDefaultFilters(ds);
  const scope = applyInvoiceFilters(ds, filters);
  const kpis = computeExecutiveKpis(ds, scope, {
    platformFeePct: 7,
    kocCommissionPct: 18,
    returnShippingFee: 30000,
    onlineChannelsOnly: true,
  });

  assert.equal(kpis.totalInvoices, 412);
  assert.equal(kpis.completedInvoices, 341);
  assert.equal(kpis.returnedInvoices, 71);
  assert.equal(kpis.gmv, 282587000);
  assert.equal(kpis.netRevenue, 236112000);
  assert.equal(kpis.returnedRevenue, 46475000);
  assert.ok(Math.abs(kpis.returnRatePct - (71 / 412) * 100) < 0.001);
  assert.ok(kpis.grossProfit > 0 && kpis.grossMarginPct > 55 && kpis.grossMarginPct < 75);
});

test('Channel filtering computes TikTok Shop return rate (22.2%) accurately', () => {
  const ds = loadRealDataset();
  const filters = { ...getDefaultFilters(ds), channel: 'TikTok Shop' };
  const scope = applyInvoiceFilters(ds, filters);
  const kpis = computeExecutiveKpis(ds, scope, {
    platformFeePct: 7,
    kocCommissionPct: 18,
    returnShippingFee: 30000,
    onlineChannelsOnly: true,
  });

  assert.equal(kpis.totalInvoices, 239);
  assert.equal(kpis.returnedInvoices, 53);
  assert.ok(Math.abs(kpis.returnRatePct - (53 / 239) * 100) < 0.001);

  const channels = computeChannelBreakdown(ds, applyInvoiceFilters(ds, getDefaultFilters(ds)), {
    platformFeePct: 7,
    kocCommissionPct: 18,
    returnShippingFee: 30000,
    onlineChannelsOnly: true,
  });
  const offline = channels.find((c) => c.channel === 'Cửa hàng Offline');
  assert.ok(offline);
  // Offline has 0% platform/KOC fee when onlineChannelsOnly = true, so estimatedNetProfit = grossProfit - returned*30000
  assert.equal(
    Math.round(offline.estimatedNetProfit),
    Math.round(offline.grossProfit - offline.returnedInvoices * 30000)
  );
});

test('Order reconciliation detects exact 72 completed orders without invoices', () => {
  const ds = loadRealDataset();
  const recon = computeOrderReconciliation(ds, getDefaultFilters(ds));
  assert.equal(recon.totalOrders, 500);
  assert.equal(recon.completedWithInvoice, 412);
  assert.equal(recon.completedWithoutInvoice, 72);
  assert.equal(recon.cancelledOrders, 9);
  assert.equal(recon.inProgressOrders, 7);
});

test('Data quality report flags 0 payment/line mismatches and 0 customer sales mismatches', () => {
  const ds = loadRealDataset();
  const checks = computeDataQualityReport(ds);
  const payCheck = checks.find((c) => c.checkName === 'Đối soát Phương thức Thanh toán');
  const lineCheck = checks.find((c) => c.checkName === 'Đối soát Chi tiết dòng với Tổng hóa đơn');
  const custCheck = checks.find((c) => c.checkName === 'Đồng bộ Doanh số Tích lũy Khách hàng');

  assert.equal(payCheck?.status, 'PASS');
  assert.equal(lineCheck?.status, 'PASS');
  assert.equal(custCheck?.status, 'PASS');
});

test('RFM accounts for all 500 customers including Dormant and Return-Only', () => {
  const ds = loadRealDataset();
  const rfm = computeRfmSegmentation(ds);
  assert.equal(rfm.length, 500);
  const dormant = rfm.filter((r) => r.segment === 'Dormant / Never Ordered');
  const returnOnly = rfm.filter((r) => r.segment === 'Return-Only');
  const active = rfm.filter((r) => r.frequency > 0);

  assert.equal(dormant.length + returnOnly.length + active.length, 500);
  assert.ok(active.length > 200);
});

test('MBA rules and Hoodie + Beanie bundle simulation return valid metrics', () => {
  const ds = loadRealDataset();
  const basket = computeBasketKpis(ds.invoices, ds.invoiceLines);
  assert.equal(basket.completedTransactions, 341);
  assert.ok(basket.multiItemBaskets > 0);

  const rules = mineAssociationRules(ds, ds.invoices, ds.invoiceLines, {
    minSupport: 0.01,
    minConfidence: 0.05,
    minLift: 0.5,
  });
  assert.ok(rules.length > 0);

  const sim = simulateBundleEconomics(['FORM-HOODIE-BLK-M', 'BEANIE-001'], 799000, ds);
  assert.equal(sim.retailSum, 880000);
  assert.equal(sim.costSum, 320000);
  assert.equal(sim.grossProfit, 479000);
  assert.equal(sim.stockSafe, true);
});
