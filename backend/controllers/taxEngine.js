/**
 * Tax Calculation Engine
 * Supports New Regime (2024-25) and Old Regime
 */

// ── Sector allocation weights (Union Budget 2024-25) ────────
const SECTOR_WEIGHTS = {
  infrastructure:    0.21,
  defence:           0.13,
  healthcare:        0.08,
  education:         0.10,
  socialWelfare:     0.18,
  ruralDevelopment:  0.14,
  administration:    0.09,
  others:            0.07,
};

const SECTOR_LABELS = {
  infrastructure:    'Infrastructure',
  defence:           'Defence',
  healthcare:        'Healthcare',
  education:         'Education',
  socialWelfare:     'Social Welfare',
  ruralDevelopment:  'Rural Development',
  administration:    'Administration',
  others:            'Others',
};

// ── New Regime slabs (FY 2024-25) ───────────────────────────
function calcNewRegime(income) {
  if (income <= 300000) return 0;
  let tax = 0;
  const slabs = [
    { upto: 300000,  rate: 0 },
    { upto: 600000,  rate: 0.05 },
    { upto: 900000,  rate: 0.10 },
    { upto: 1200000, rate: 0.15 },
    { upto: 1500000, rate: 0.20 },
    { upto: Infinity, rate: 0.30 },
  ];
  let prev = 0;
  for (const slab of slabs) {
    if (income <= prev) break;
    const taxable = Math.min(income, slab.upto) - prev;
    tax += taxable * slab.rate;
    prev = slab.upto;
  }
  // Rebate u/s 87A — full rebate if income ≤ 7,00,000
  if (income <= 700000) tax = 0;
  return Math.round(tax);
}

// ── Old Regime slabs ─────────────────────────────────────────
function calcOldRegime(income) {
  const STANDARD_DEDUCTION = 50000;
  const taxableIncome = Math.max(0, income - STANDARD_DEDUCTION);
  if (taxableIncome <= 250000) return 0;
  let tax = 0;
  const slabs = [
    { upto: 250000,  rate: 0 },
    { upto: 500000,  rate: 0.05 },
    { upto: 1000000, rate: 0.20 },
    { upto: Infinity, rate: 0.30 },
  ];
  let prev = 0;
  for (const slab of slabs) {
    if (taxableIncome <= prev) break;
    const taxable = Math.min(taxableIncome, slab.upto) - prev;
    tax += taxable * slab.rate;
    prev = slab.upto;
  }
  // Rebate u/s 87A — full rebate if taxable income ≤ 5,00,000
  if (taxableIncome <= 500000) tax = 0;
  return Math.round(tax);
}

// ── Add 4% health & education cess ──────────────────────────
function addCess(tax) {
  return Math.round(tax * 1.04);
}

// ── Main calculation function ─────────────────────────────────
function calculateTax(income, regime = 'new') {
  if (!income || income < 0) throw new Error('Invalid income');

  const baseTax = regime === 'old' ? calcOldRegime(income) : calcNewRegime(income);
  const totalTax = addCess(baseTax);
  const effectiveRate = income > 0 ? ((totalTax / income) * 100).toFixed(2) : 0;

  const sectorBreakdown = Object.entries(SECTOR_WEIGHTS).map(([key, weight]) => ({
    sector: key,
    label: SECTOR_LABELS[key],
    percentage: (weight * 100).toFixed(1),
    amount: Math.round(totalTax * weight),
  }));

  return {
    income,
    regime,
    baseTax,
    cess: totalTax - baseTax,
    totalTax,
    effectiveRate: parseFloat(effectiveRate),
    dailyContribution: Math.round(totalTax / 365),
    sectorBreakdown,
  };
}

module.exports = { calculateTax, SECTOR_WEIGHTS, SECTOR_LABELS };
