const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usdCents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const money = (n) => (Number.isInteger(n) ? usd.format(n) : usdCents.format(n || 0));
export const number = (n) => new Intl.NumberFormat("en-US").format(n || 0);
export const date = (d) => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

export const CATEGORY_LABELS = {
  residential: "Residential",
  commercial: "Commercial",
  shelter: "Shelter",
  adu: "ADU / Backyard",
  infrastructure: "Infrastructure",
};

export const ROLE_LABELS = {
  customer: "Customer / Builder",
  architect: "Architect",
  contractor: "Printing Contractor",
  supplier: "Concrete Supplier",
  dealer: "Equipment Dealer",
};

export const fileSize = (b) =>
  b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b || 0} B`;
