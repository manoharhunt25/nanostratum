// Cost, material and rating model for printed-concrete builds.
//
// Every rate below is a demo assumption, not a quote. The numbers are kept in
// one place so the design rating and the build planner always agree.

const SQFT_TO_M2 = 0.092903;

// Printable concrete mixes. cost: USD per cubic yard. co2: kg CO2e per cubic yard.
const MIXES = {
  standard: { label: "Standard printable mix", cost: 260, co2: 300, note: "General-purpose mix for walls up to two stories." },
  "high-strength": { label: "High-strength fibre mix", cost: 340, co2: 360, note: "Fibre-reinforced, for taller walls and storm-prone sites." },
  "low-carbon": { label: "Low-carbon mix", cost: 300, co2: 190, note: "Replaces part of the cement with supplementary materials." },
};

// Printer and crew time, USD per print hour
const MACHINE_RATE = 95;
const CREW_RATE = 120;
// Roof, slab and finishing per square foot of floor
const ROOF_RATE = 14;
const PRINT_HOURS_PER_DAY = 10;

// Doors, windows and lintels bought from dealers
const COMPONENTS = {
  windows: { label: "Windows", unit: 650 },
  doors: { label: "Exterior doors", unit: 1200 },
  lintels: { label: "Lintels (one per opening)", unit: 90 },
};

// Optional extras added to the base design
const ADD_ONS = [
  { key: "solar", label: "Rooftop solar array (5 kW)", cost: 11500, concrete: 0, hours: 0, categories: ["residential", "adu", "commercial", "shelter"] },
  { key: "porch", label: "Printed front porch", cost: 2800, concrete: 3, hours: 4, categories: ["residential", "adu"] },
  { key: "garage", label: "Attached single garage", cost: 6500, concrete: 12, hours: 14, categories: ["residential"] },
  { key: "rainwater", label: "Rainwater tank (5,000 L)", cost: 2100, concrete: 2, hours: 3, categories: ["residential", "adu", "commercial", "shelter", "infrastructure"] },
  { key: "storm", label: "Storm-rated wall upgrade", cost: 3200, concrete: 4, hours: 6, categories: ["residential", "adu", "shelter"] },
  { key: "segments", label: "Three extra wall segments", cost: 400, concrete: 3, hours: 4, categories: ["infrastructure"] },
];

const round = (n, d = 0) => Math.round(n * 10 ** d) / 10 ** d;
const clamp = (n, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));

const addOnsFor = (category) => ADD_ONS.filter((a) => a.categories.includes(category));

// A sensible starting point for the planner, from the design's own specs
const defaultSelections = (design) => {
  const s = design.specs || {};
  const isBuilding = design.category !== "infrastructure";
  return {
    mix: "standard",
    addOns: [],
    windows: isBuilding ? Math.max(1, (s.bedrooms || 0) * 2 + 2) : 0,
    doors: isBuilding ? 1 + ((s.stories || 1) > 1 ? 1 : 0) : 0,
  };
};

const toInt = (v, max) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? clamp(n, 0, max) : 0;
};

// Accepts untrusted input and returns only known keys and safe numbers
const cleanSelections = (design, input = {}) => {
  const base = defaultSelections(design);
  const allowed = addOnsFor(design.category).map((a) => a.key);
  return {
    mix: Object.hasOwn(MIXES, input.mix) ? input.mix : base.mix,
    addOns: Array.isArray(input.addOns) ? [...new Set(input.addOns.filter((k) => allowed.includes(k)))] : base.addOns,
    windows: input.windows === undefined ? base.windows : toInt(input.windows, 60),
    doors: input.doors === undefined ? base.doors : toInt(input.doors, 12),
  };
};

// Itemised estimate of what it costs to print and finish one build
const estimate = (design, input) => {
  const sel = cleanSelections(design, input);
  const s = design.specs || {};
  const mix = MIXES[sel.mix];
  const extras = addOnsFor(design.category).filter((a) => sel.addOns.includes(a.key));

  const concrete = (s.concreteCubicYards || 0) + extras.reduce((t, a) => t + a.concrete, 0);
  const hours = (s.printTimeHours || 0) + extras.reduce((t, a) => t + a.hours, 0);
  const lintels = sel.windows + sel.doors;

  const lines = [
    { group: "Licence", item: `Design licence: ${design.title}`, qty: 1, unit: "licence", unitCost: design.price },
    { group: "Materials", item: mix.label, qty: round(concrete, 1), unit: "yd³", unitCost: mix.cost },
    { group: "Printing", item: "Printer time", qty: hours, unit: "h", unitCost: MACHINE_RATE },
    { group: "Printing", item: "Print crew (3 people)", qty: hours, unit: "h", unitCost: CREW_RATE },
  ];
  if (s.areaSqFt) lines.push({ group: "Finishing", item: "Slab, roof and finishing", qty: s.areaSqFt, unit: "sq ft", unitCost: ROOF_RATE });
  if (sel.windows) lines.push({ group: "Components", item: COMPONENTS.windows.label, qty: sel.windows, unit: "each", unitCost: COMPONENTS.windows.unit });
  if (sel.doors) lines.push({ group: "Components", item: COMPONENTS.doors.label, qty: sel.doors, unit: "each", unitCost: COMPONENTS.doors.unit });
  if (lintels) lines.push({ group: "Components", item: COMPONENTS.lintels.label, qty: lintels, unit: "each", unitCost: COMPONENTS.lintels.unit });
  for (const a of extras) lines.push({ group: "Add-ons", item: a.label, qty: 1, unit: "each", unitCost: a.cost });

  for (const l of lines) l.total = round(l.qty * l.unitCost, 2);
  const total = round(lines.reduce((t, l) => t + l.total, 0), 2);

  return {
    selections: sel,
    lines,
    total,
    costPerSqFt: s.areaSqFt ? round(total / s.areaSqFt, 2) : null,
    concreteCubicYards: round(concrete, 1),
    printHours: hours,
    printDays: Math.ceil(hours / PRINT_HOURS_PER_DAY),
    co2Tonnes: round((concrete * mix.co2) / 1000, 1),
  };
};

const grade = (score) => (score >= 80 ? "A" : score >= 65 ? "B" : score >= 50 ? "C" : score >= 35 ? "D" : "E");

// A design's "credit value": a few 0–100 scores from the
// listed specs, and an overall grade. An estimate, not an engineering review.
const rateDesign = (design) => {
  const s = design.specs || {};
  const area = s.areaSqFt || 0;
  const scores = [];

  if (area && s.concreteCubicYards) {
    const perYd = area / s.concreteCubicYards; // floor area per yd³ of concrete
    scores.push({ key: "material", label: "Material efficiency", score: round(clamp(((perYd - 18) / (38 - 18)) * 100)), detail: `${round(perYd, 1)} sq ft per yd³ of concrete` });
  }
  if (area && s.printTimeHours) {
    const perHour = area / s.printTimeHours;
    scores.push({ key: "speed", label: "Print speed", score: round(clamp(((perHour - 10) / (30 - 10)) * 100)), detail: `${round(perHour, 1)} sq ft printed per hour` });
  }
  if (area) {
    const { costPerSqFt } = estimate(design);
    scores.push({ key: "cost", label: "Build cost value", score: round(clamp(((90 - costPerSqFt) / (90 - 30)) * 100)), detail: `about $${Math.round(costPerSqFt)} per sq ft to build` });
  }
  const stories = s.stories || 1;
  scores.push({
    key: "simplicity",
    label: "Build simplicity",
    score: round(clamp(100 - (stories - 1) * 25 - Math.min(35, (s.printTimeHours || 0) / 4))),
    detail: `${stories} ${stories === 1 ? "story" : "stories"}, ${s.printTimeHours || 0} h on the printer`,
  });
  const sales = design.salesCount || 0;
  const reviews = design.reviewCount || 0;
  scores.push({
    key: "popularity",
    label: "Popularity",
    score: round(clamp(sales * 15 + (reviews ? (design.ratingAvg / 5) * 40 : 0))),
    detail: `${sales} ${sales === 1 ? "sale" : "sales"}${reviews ? `, rated ${round(design.ratingAvg, 1)}/5 by ${reviews} ${reviews === 1 ? "builder" : "builders"}` : ""}`,
  });

  // Popularity counts for less: a new design shouldn't be marked down hard
  const weights = { material: 1, speed: 1, cost: 1.2, simplicity: 0.8, popularity: 0.5 };
  const wsum = scores.reduce((t, x) => t + weights[x.key], 0);
  const overall = round(scores.reduce((t, x) => t + x.score * weights[x.key], 0) / wsum);
  return { overall, grade: grade(overall), scores };
};

module.exports = {
  MIXES,
  COMPONENTS,
  ADD_ONS,
  MACHINE_RATE,
  CREW_RATE,
  ROOF_RATE,
  SQFT_TO_M2,
  addOnsFor,
  defaultSelections,
  cleanSelections,
  estimate,
  rateDesign,
};
