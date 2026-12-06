import type {
  CustomerRfmRow,
  DatasetBundle,
  FactInvoice,
  RfmSegmentName,
} from '../types/bi';

function assignQuintiles(values: number[], higherIsBetter: boolean): number[] {
  const n = values.length;
  if (n === 0) return [];
  const indexed = values.map((v, i) => ({ v, i }));
  indexed.sort((a, b) => (higherIsBetter ? a.v - b.v : b.v - a.v));
  const scores = new Array<number>(n);
  for (let rank = 0; rank < n; rank++) {
    const pct = (rank + 0.5) / n;
    const score = Math.min(5, Math.max(1, Math.ceil(pct * 5)));
    scores[indexed[rank].i] = score;
  }
  return scores;
}

export function computeRfmSegmentation(
  dataset: DatasetBundle,
  filteredInvoices?: FactInvoice[]
): CustomerRfmRow[] {
  const invoices = filteredInvoices ?? dataset.invoices;
  const dates = invoices.map((i) => i.invoice_date).filter(Boolean).sort();
  const refDateStr = dates[dates.length - 1] ?? '2026-12-30';
  const refMs = new Date(`${refDateStr}T00:00:00Z`).getTime();

  const linesByInv = new Map<string, { product_code: string; quantity: number }[]>();
  for (const l of dataset.invoiceLines) {
    const arr = linesByInv.get(l.invoice_code) ?? [];
    arr.push({ product_code: l.product_code, quantity: l.quantity });
    linesByInv.set(l.invoice_code, arr);
  }

  const accessoryKeywords = ['BEANIE', 'CAP', 'SOCKS', 'TOTE'];

  const custCompleted = new Map<
    string,
    {
      count: number;
      monetary: number;
      lastDate: string;
      invs: FactInvoice[];
    }
  >();
  const custReturned = new Map<string, number>();

  for (const inv of invoices) {
    if (inv.is_returned === 0) {
      const cur = custCompleted.get(inv.customer_code) ?? {
        count: 0,
        monetary: 0,
        lastDate: '',
        invs: [],
      };
      cur.count += 1;
      cur.monetary += inv.total_amount;
      if (!cur.lastDate || inv.invoice_date > cur.lastDate) {
        cur.lastDate = inv.invoice_date;
      }
      cur.invs.push(inv);
      custCompleted.set(inv.customer_code, cur);
    } else {
      custReturned.set(inv.customer_code, (custReturned.get(inv.customer_code) ?? 0) + 1);
    }
  }

  // Reseller heuristic aligned with FORM Studio BRD
  const resellerReasons = new Map<string, string>();
  for (const [custCode, info] of custCompleted.entries()) {
    const reasons: string[] = [];
    let totalQty = 0;
    let hasAccessory = false;

    for (const inv of info.invs) {
      const items = linesByInv.get(inv.invoice_code) ?? [];
      let hoodieLines = 0;
      let hoodieQty = 0;
      for (const item of items) {
        totalQty += item.quantity;
        if (item.product_code.includes('HOODIE')) {
          hoodieLines += 1;
          hoodieQty += item.quantity;
        }
        if (accessoryKeywords.some((kw) => item.product_code.includes(kw))) {
          hasAccessory = true;
        }
      }
      if (hoodieLines >= 2 && hoodieQty >= 3) {
        reasons.push(`Mua gom ${hoodieQty} áo Hoodie qua ${hoodieLines} SKU trên đơn ${inv.invoice_code}`);
        break;
      }
    }

    if (totalQty >= 4 && !hasAccessory) {
      reasons.push(`Mua số lượng lớn (${totalQty} sản phẩm chính, 0 phụ kiện)`);
    }

    if (info.invs.length >= 2 && info.invs.every((i) => i.pricebook === 'Flash Sale 11.11')) {
      reasons.push('Chỉ mua hàng trong đợt Flash Sale 11.11');
    }

    if (reasons.length > 0) {
      resellerReasons.set(custCode, reasons.join('; '));
    }
  }

  // Build active list for quintiles
  const activeCustomers = dataset.customers.filter((c) => custCompleted.has(c.customer_code));
  const recencies = activeCustomers.map((c) => {
    const last = custCompleted.get(c.customer_code)!.lastDate;
    const ms = new Date(`${last}T00:00:00Z`).getTime();
    return Math.max(0, Math.round((refMs - ms) / 86400000));
  });
  const frequencies = activeCustomers.map((c) => custCompleted.get(c.customer_code)!.count);
  const monetaries = activeCustomers.map((c) => custCompleted.get(c.customer_code)!.monetary);

  const rScores = assignQuintiles(recencies, false); // lower recency days => higher score
  const fScores = assignQuintiles(frequencies, true);
  const mScores = assignQuintiles(monetaries, true);

  const scoreLookup = new Map<string, { r: number; f: number; m: number; recencyDays: number }>();
  activeCustomers.forEach((c, idx) => {
    scoreLookup.set(c.customer_code, {
      r: rScores[idx],
      f: fScores[idx],
      m: mScores[idx],
      recencyDays: recencies[idx],
    });
  });

  const rows: CustomerRfmRow[] = dataset.customers.map((c) => {
    const comp = custCompleted.get(c.customer_code);
    const retCount = custReturned.get(c.customer_code) ?? 0;
    const freq = comp?.count ?? 0;
    const monetary = comp?.monetary ?? 0;
    const totalInvoices = freq + retCount;
    const returnRatePct = totalInvoices > 0 ? (retCount / totalInvoices) * 100 : 0;
    const resellerReason = resellerReasons.get(c.customer_code) ?? '';

    const scores = scoreLookup.get(c.customer_code);
    const rScore = scores?.r ?? 0;
    const fScore = scores?.f ?? 0;
    const mScore = scores?.m ?? 0;
    const recencyDays = scores ? scores.recencyDays : null;

    let segment: RfmSegmentName;
    if (freq === 0 && retCount > 0) {
      segment = 'Return-Only';
    } else if (freq === 0) {
      segment = 'Dormant / Never Ordered';
    } else if (resellerReason) {
      segment = 'Reseller Alert';
    } else if (rScore >= 4 && fScore >= 4 && mScore >= 4) {
      segment = 'VIP / Champions';
    } else if (fScore >= 3 && mScore >= 3 && rScore >= 2) {
      segment = 'Loyal Fans';
    } else if (rScore <= 2 && fScore >= 2) {
      segment = 'At-Risk';
    } else if (rScore <= 2 && fScore === 1) {
      segment = 'At-Risk';
    } else {
      segment = 'Potential / Newbies';
    }

    const earlyAccessEligible =
      !resellerReason &&
      returnRatePct <= 25 &&
      (segment === 'VIP / Champions' || (segment === 'Loyal Fans' && freq >= 2));

    return {
      customer_code: c.customer_code,
      customer_name: c.customer_name,
      phone: c.phone,
      area: c.area,
      recencyDays,
      frequency: freq,
      monetary,
      returnedCount: retCount,
      totalInvoices,
      returnRatePct,
      rScore,
      fScore,
      mScore,
      rfmComposite: rScore + fScore + mScore,
      segment,
      resellerReason,
      earlyAccessEligible,
      lastOrderDate: comp?.lastDate ?? c.last_transaction_date,
    };
  });

  return rows.sort((a, b) => b.monetary - a.monetary || b.frequency - a.frequency);
}
