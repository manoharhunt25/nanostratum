// Footprints and roofs for a design's 3D model. Architects can pick them;
// "auto" chooses one from the category and size, so every design has a model.

export const PLAN_OPTIONS = [
  ["auto", "Automatic"],
  ["rounded", "Rounded rectangle"],
  ["box", "Rectangle"],
  ["long", "Long bar"],
  ["wave", "Wave façade"],
  ["arc", "Curved façade"],
  ["lshape", "L-shape"],
  ["courtyard", "Courtyard"],
  ["corner", "Curved corner"],
  ["twin", "Twin units"],
  ["round", "Round"],
  ["hex", "Hexagon"],
];

export const ROOF_OPTIONS = [
  ["auto", "Automatic"],
  ["flat", "Flat"],
  ["parapet", "Flat with parapet"],
  ["shed", "Single slope"],
  ["gable", "Gable"],
  ["vault", "Barrel vault"],
  ["dome", "Dome"],
  ["canopy", "Wide canopy"],
];

const label = (list, key) => (list.find(([k]) => k === key) || [, key])[1];
export const planLabel = (key) => label(PLAN_OPTIONS, key);
export const roofLabel = (key) => label(ROOF_OPTIONS, key);

// Roofs that only make sense over a plan of the right shape
const ROOF_FITS = {
  gable: ["rounded", "box", "long", "twin", "wave"],
  vault: ["box", "long", "rounded", "twin"],
  dome: ["round", "hex"],
};
export const roofFits = (plan, roof) => !ROOF_FITS[roof] || ROOF_FITS[roof].includes(plan);

// Small stable hash, so an "auto" design always gets the same form
const hash = (str) => {
  let h = 2166136261;
  for (const ch of String(str)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};
const pick = (list, seed) => list[seed % list.length];

function autoPlan(design, seed) {
  const s = design.specs || {};
  const area = s.areaSqFt || 0;
  switch (design.category) {
    case "shelter":
      return area < 400 ? "round" : "long";
    case "commercial":
      return area < 400 ? "hex" : pick(["corner", "box", "lshape"], seed);
    case "adu":
      return pick(["arc", "rounded", "box"], seed);
    default:
      if ((s.stories || 1) > 1) return pick(["twin", "box", "rounded"], seed);
      return pick(area > 1500 ? ["courtyard", "lshape", "wave", "rounded"] : ["rounded", "lshape", "wave", "box"], seed);
  }
}

function autoRoof(plan, design, seed) {
  if (plan === "round") return "dome";
  if (plan === "hex") return "canopy";
  if (plan === "long") return "vault";
  if (plan === "courtyard") return "parapet";
  if (plan === "twin") return "gable";
  if (design.category === "commercial") return pick(["flat", "parapet"], seed);
  const choices = ["flat", "shed", "parapet"].concat(roofFits(plan, "gable") ? ["gable"] : []);
  return pick(choices, seed >>> 3);
}

// The plan and roof the viewer draws for a design
export function resolveForm(design) {
  const f = design.form || {};
  const seed = hash(design._id || design.title || "");
  const plan = f.plan && f.plan !== "auto" ? f.plan : autoPlan(design, seed);
  let roof = f.roof && f.roof !== "auto" ? f.roof : autoRoof(plan, design, seed);
  if (!roofFits(plan, roof)) roof = "flat";
  return { plan, roof };
}
