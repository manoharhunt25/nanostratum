// Fills the marketplace database with demo users, designs, orders and a chat.
//
//   node scripts/seed.js --reset
//
// --reset is required: it deletes ALL users, designs, orders, chats and
// messages in the configured database first. Use a database meant for demos.
// The demo password is random and written to seed-accounts.local.txt (git-ignored).
//
//   node scripts/seed.js --add-reports
//
// Adds the demo build reports to an already-seeded database (updates them if
// they exist). Touches nothing else.
//
//   node scripts/seed.js --assets-only
//
// Stores any of the demo designs' images and files that are missing from the
// database's file storage, without touching users, designs or orders. Safe to
// run on every start; it does nothing once the files are there.
require("../config/nodeCompat");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
require("dotenv").config({ path: path.join(__dirname, "..", "config", ".enviro") });
const mongoose = require("mongoose");
const User = require("../models/userModel");
const Design = require("../models/designModel");
const Order = require("../models/orderModel");
const { ROYALTY_RATE } = require("../models/orderModel");
const Chat = require("../models/chatModel");
const Message = require("../models/messageModel");
const BuildReport = require("../models/buildReportModel");
const { refreshRating } = require("../controllers/buildControllers");
const fileStore = require("../config/fileStore");

const ASSETS_ONLY = process.argv.includes("--assets-only");
const ADD_REPORTS = process.argv.includes("--add-reports");
if (!ASSETS_ONLY && !ADD_REPORTS && !process.argv.includes("--reset")) {
  console.error("Refusing to run without --reset (it wipes the configured database). Use --assets-only to rewrite demo files only.");
  process.exit(1);
}

// ---------------------------------------------------------------- images ----
const PALETTES = [
  { sky1: "#FFE9A8", sky2: "#FFF8E6", wall: "#B8B2A7", band: "#A39C90", roof: "#2B2B2B" },
  { sky1: "#CFE3F2", sky2: "#F2F7FB", wall: "#C9C2B6", band: "#B3AC9F", roof: "#1F1F1F" },
  { sky1: "#F7D9B5", sky2: "#FCF1E4", wall: "#BDB5A9", band: "#A8A094", roof: "#333333" },
];

// A stylised printed building: layered concrete bands, openings and the printer gantry
function exteriorSvg(seed, { stories = 1, wide = 1 }) {
  const p = PALETTES[seed % PALETTES.length];
  const W = 800, H = 500, ground = 410;
  const bw = 300 + wide * 140, bh = 110 + stories * 70;
  const x0 = (W - bw) / 2, y0 = ground - bh;
  let bands = "";
  for (let y = y0; y < ground; y += 9) {
    bands += `<path d="M${x0} ${y + 4} Q${x0 + bw / 4} ${y + 1} ${x0 + bw / 2} ${y + 4} T${x0 + bw} ${y + 4}" stroke="${p.band}" stroke-width="2" fill="none" opacity="0.55"/>`;
  }
  let windows = "";
  const cols = 2 + wide;
  for (let s = 0; s < stories; s++) {
    for (let c = 0; c < cols; c++) {
      const wx = x0 + 40 + c * ((bw - 80) / cols) + 10;
      const wy = y0 + 30 + s * 70;
      const ww = (bw - 80) / cols - 40;
      windows += `<rect x="${wx}" y="${wy}" width="${ww}" height="38" rx="19" fill="#2E3A44" opacity="0.85"/>`;
    }
  }
  const door = `<rect x="${x0 + bw / 2 - 24}" y="${ground - 78}" width="48" height="78" rx="24" fill="#3B2F26"/>`;
  const gantry = `<g stroke="#FFC500" stroke-width="10" fill="none" stroke-linecap="square">
    <path d="M${x0 - 40} ${ground} V${y0 - 60} H${x0 + bw + 40} V${ground}"/></g>
    <rect x="${x0 + bw * 0.62}" y="${y0 - 70}" width="46" height="26" fill="#111"/>
    <rect x="${x0 + bw * 0.62 + 18}" y="${y0 - 44}" width="10" height="${30}" fill="#555"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky1}"/><stop offset="1" stop-color="${p.sky2}"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  <circle cx="${120 + (seed * 97) % 560}" cy="90" r="38" fill="#FFF3C4" opacity="0.9"/>
  <rect y="${ground}" width="${W}" height="${H - ground}" fill="#D9CFBF"/>
  <rect x="${x0}" y="${y0}" width="${bw}" height="${bh}" rx="28" fill="${p.wall}"/>
  ${bands}${windows}${door}
  <rect x="${x0 - 6}" y="${y0 - 8}" width="${bw + 12}" height="12" rx="6" fill="${p.roof}"/>
  ${gantry}
</svg>`;
}

// A simple floor plan drawing in blueprint style
function planSvg(seed, { rooms = 3 }) {
  const W = 800, H = 500;
  let walls = `<rect x="120" y="80" width="560" height="340" fill="none" stroke="#FFFFFF" stroke-width="8" rx="30"/>`;
  for (let i = 1; i < rooms; i++) {
    const x = 120 + (560 / rooms) * i;
    walls += `<line x1="${x}" y1="80" x2="${x}" y2="${i % 2 ? 300 : 420}" stroke="#FFFFFF" stroke-width="5"/>`;
  }
  walls += `<line x1="120" y1="300" x2="${120 + 560 / rooms}" y2="300" stroke="#FFFFFF" stroke-width="5"/>`;
  let grid = "";
  for (let x = 0; x <= W; x += 40) grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#2F5D8A" stroke-width="1"/>`;
  for (let y = 0; y <= H; y += 40) grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#2F5D8A" stroke-width="1"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#1B4A7A"/>${grid}${walls}
  <text x="400" y="470" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="20" text-anchor="middle">FLOOR PLAN — NOT FOR CONSTRUCTION</text>
</svg>`;
}

// ------------------------------------------------------------ demo files ----
const gcode = (title, layers) =>
  [`; ${title}`, "; Demo G-code for Nanostratum. Not for real printing.", "G21 ; mm", "G90 ; absolute", "G28 ; home"]
    .concat(Array.from({ length: layers }, (_, i) => `G1 Z${(i + 1) * 20} F600 ; layer ${i + 1}\nG1 X0 Y0 E1\nG1 X6000 Y0 E1\nG1 X6000 Y4000 E1\nG1 X0 Y4000 E1\nG1 X0 Y0 E1`))
    .concat(["M2 ; end"])
    .join("\n");

// A one-page PDF floor plan, written by hand so no PDF library is needed
function planPdf(title) {
  const safe = title.replace(/[()\\]/g, "");
  const content = `0.1 0.3 0.5 rg 0 0 612 792 re f 1 1 1 RG 6 w 80 200 452 420 re S 3 w 230 200 m 230 520 l S 380 360 m 380 620 l S 80 520 m 230 520 l S BT /F1 22 Tf 1 1 1 rg 80 680 Td (${safe}) Tj ET BT /F1 12 Tf 1 1 1 rg 80 150 Td (Demo floor plan - Nanostratum sample file. Not for construction.) Tj ET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((off) => (pdf += `${String(off).padStart(10, "0")} 00000 n \n`));
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return pdf;
}

// ------------------------------------------------------------------ data ----
const PEOPLE = [
  { key: "maya", name: "Maya Torres", role: "architect", company: "Studio Lumen", location: "Austin, TX", bio: "Compact, light-filled homes designed around the strengths of printed concrete walls." },
  { key: "daniel", name: "Daniel Okafor", role: "architect", company: "Arcform Design", location: "Chicago, IL", bio: "Curved-wall residential and small commercial designs, optimised for fast print times." },
  { key: "priya", name: "Priya Nair", role: "architect", company: "Terra Print Architects", location: "Phoenix, AZ", bio: "Resilient shelters and site infrastructure for hot, dry climates." },
  { key: "sam", name: "Sam Rivera", role: "customer", company: "", location: "Peoria, IL", bio: "Planning a family home build." },
  { key: "lena", name: "Lena Brooks", role: "customer", company: "Brooks Development", location: "Denver, CO", bio: "Small residential developer." },
  { key: "mpb", name: "Jordan Lee", role: "contractor", company: "Midwest Print Builders", location: "Peoria, IL", bio: "Licensed 3D concrete printing contractor. Gantry printers for homes up to 2,500 sq ft." },
  { key: "gulf", name: "Ava Thompson", role: "contractor", company: "Gulf Coast 3D Construct", location: "Houston, TX", bio: "Printed homes and storm shelters along the Gulf Coast." },
  { key: "printcrete", name: "Marcus Chen", role: "supplier", company: "Printcrete Materials", location: "Kansas City, MO", bio: "Proprietary printable concrete mixes, delivered by the truckload." },
  { key: "ferrous", name: "Elena Petrova", role: "supplier", company: "Ferrous Mix Co.", location: "Pittsburgh, PA", bio: "Fibre-reinforced mixes and rebar systems for printed walls." },
  { key: "dealer", name: "Chris Walker", role: "dealer", company: "Heartland Equipment", location: "Des Moines, IA", bio: "Equipment dealer: printer rental, site machinery and service." },
];

const DESIGNS = [
  { by: "maya", title: "Horizon 2BR Printed Home", form: { plan: "wave", roof: "flat" }, category: "residential", price: 2400, summary: "A bright two-bedroom home with flowing printed walls.", specs: { areaSqFt: 1050, bedrooms: 2, bathrooms: 1, stories: 1, printTimeHours: 48, concreteCubicYards: 38 }, tags: ["family", "starter home", "single story"], customizable: ["Window placement", "Kitchen layout", "Exterior finish"], wide: 1, stories: 1, rooms: 3 },
  { by: "maya", title: "Arc Studio ADU", form: { plan: "arc", roof: "shed" }, category: "adu", price: 950, summary: "A backyard studio with a curved façade and a full bath.", specs: { areaSqFt: 420, bedrooms: 1, bathrooms: 1, stories: 1, printTimeHours: 22, concreteCubicYards: 14 }, tags: ["backyard", "rental", "compact"], customizable: ["Entry side", "Loft option"], wide: 0, stories: 1, rooms: 2 },
  { by: "daniel", title: "Canyon Courtyard House", form: { plan: "courtyard", roof: "parapet" }, category: "residential", price: 4200, summary: "Three bedrooms wrapped around a shaded central courtyard.", specs: { areaSqFt: 1850, bedrooms: 3, bathrooms: 2, stories: 1, printTimeHours: 80, concreteCubicYards: 62 }, tags: ["courtyard", "family", "desert"], customizable: ["Courtyard size", "Garage add-on", "Roof style"], wide: 2, stories: 1, rooms: 4 },
  { by: "daniel", title: "Duplex Twin Terrace", form: { plan: "twin", roof: "gable" }, category: "residential", price: 5500, summary: "Two mirrored 2-bedroom units over two stories.", specs: { areaSqFt: 2400, bedrooms: 4, bathrooms: 3, stories: 2, printTimeHours: 120, concreteCubicYards: 88 }, tags: ["duplex", "investment", "two story"], customizable: ["Unit layout", "Balcony", "Stair position"], wide: 2, stories: 2, rooms: 4 },
  { by: "daniel", title: "Corner Café Pavilion", form: { plan: "corner", roof: "flat" }, category: "commercial", price: 3600, summary: "An open-plan café shell with a curved glazed corner.", specs: { areaSqFt: 1300, bedrooms: 0, bathrooms: 2, stories: 1, printTimeHours: 55, concreteCubicYards: 44 }, tags: ["retail", "food service"], customizable: ["Counter position", "Patio"], wide: 1, stories: 1, rooms: 2 },
  { by: "priya", title: "Relief Shelter R1", form: { plan: "round", roof: "dome" }, category: "shelter", price: 180, summary: "A one-room emergency shelter printed in under ten hours.", specs: { areaSqFt: 210, bedrooms: 1, bathrooms: 0, stories: 1, printTimeHours: 9, concreteCubicYards: 6 }, tags: ["disaster relief", "rapid build"], customizable: ["Door side"], wide: 0, stories: 1, rooms: 1 },
  { by: "priya", title: "Cove Barracks Module", form: { plan: "long", roof: "vault" }, category: "shelter", price: 1500, summary: "A four-bunk module that links into larger compounds.", specs: { areaSqFt: 640, bedrooms: 2, bathrooms: 1, stories: 1, printTimeHours: 30, concreteCubicYards: 21 }, tags: ["modular", "workforce housing"], customizable: ["Bunk count", "Link doors"], wide: 1, stories: 1, rooms: 3 },
  { by: "priya", title: "Garden Wall & Planter Kit", category: "infrastructure", price: 220, summary: "Curved boundary walls with built-in planters, in 3 m segments.", specs: { areaSqFt: 0, bedrooms: 0, bathrooms: 0, stories: 1, printTimeHours: 6, concreteCubicYards: 4 }, tags: ["landscape", "wall", "planter"], customizable: ["Segment count", "Planter depth"], wide: 0, stories: 1, rooms: 2 },
  { by: "maya", title: "Retail Kiosk K2", form: { plan: "hex", roof: "canopy" }, category: "commercial", price: 600, summary: "A compact kiosk for markets, parks and campuses.", specs: { areaSqFt: 180, bedrooms: 0, bathrooms: 0, stories: 1, printTimeHours: 8, concreteCubicYards: 5 }, tags: ["kiosk", "retail", "compact"], customizable: ["Service window side"], wide: 0, stories: 1, rooms: 1 },
];

const describe = (d) =>
  `${d.summary}\n\nDesigned for gantry-style concrete 3D printers. The purchase includes printer-ready G-code for the wall system and an architectural floor plan. ` +
  `Printed walls take about ${d.specs.printTimeHours} hours and roughly ${d.specs.concreteCubicYards} cubic yards of printable concrete.\n\n` +
  `Customisable on request: ${d.customizable.join(", ")}. Message the architect before ordering to discuss changes.`;

const slugOf = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

// Stores one demo design's two images and two files. The names never change,
// so the database records stay valid when the files are stored again.
// With onlyMissing, files already stored are left alone.
async function writeSeedAssets(i, d, onlyMissing = false) {
  const slug = slugOf(d.title);
  const gname = `seed-${slug}.gcode`;
  const pname = `seed-${slug}.pdf`;
  const assets = [
    [fileStore.IMAGES, `seed-${slug}-1.svg`, exteriorSvg(i, d), "image/svg+xml"],
    [fileStore.IMAGES, `seed-${slug}-2.svg`, planSvg(i, d), "image/svg+xml"],
    [fileStore.DESIGN_FILES, gname, gcode(d.title, 6 + d.stories * 4), fileStore.fileType(".gcode")],
    [fileStore.DESIGN_FILES, pname, planPdf(d.title), fileStore.fileType(".pdf")],
  ];
  const sizes = {};
  let written = 0;
  for (const [bucketName, name, content, type] of assets) {
    const buffer = Buffer.from(content);
    sizes[name] = buffer.length;
    if (onlyMissing && (await fileStore.exists(bucketName, name))) continue;
    await fileStore.put(bucketName, name, buffer, type);
    written++;
  }
  return { slug, gname, pname, sizes, written };
}

const connect = async () => {
  const uri = require("../config/db").cleanUri(process.env.MONGO_URI);
  if (!uri) throw new Error("MONGO_URI is not set");
  await mongoose.connect(uri);
  console.log("Connected to database:", mongoose.connection.name);
};

// Demo build reports, each by a seeded buyer about a design they bought
const REPORTS = [
  { by: "sam", design: 0, location: "Peoria, IL", stage: "printing", rating: 5, printHours: 51, notes: "Walls are up to the window line after four print days. Midwest Print Builders ran the gantry; the G-code needed no changes." },
  { by: "lena", design: 2, location: "Denver, CO", stage: "complete", rating: 4, printHours: 86, notes: "Finished and sold. Plan for extra print time in cold weather; we lost a day to frost." },
  { by: "lena", design: 3, location: "Denver, CO", stage: "planning", rating: 4, notes: "Permit drawings went through first time with the included plans." },
];

// users: key -> user; designs: index in DESIGNS -> design
async function addReports(users, designs) {
  let n = 0;
  for (const { by, design: i, ...report } of REPORTS) {
    const author = users[by];
    const design = designs[i];
    if (!author || !design) continue;
    await BuildReport.updateOne({ design: design._id, author: author._id }, { $set: report }, { upsert: true });
    await refreshRating(design._id);
    n++;
  }
  return n;
}

if (ADD_REPORTS) {
  (async () => {
    await connect();
    const users = {};
    for (const p of PEOPLE) users[p.key] = await User.findOne({ email: `${p.key}@demo.nanostratum.example` });
    const designs = await Promise.all(DESIGNS.map((d) => Design.findOne({ title: d.title, architect: users[d.by] && users[d.by]._id })));
    const n = await addReports(users, designs);
    console.log(`Demo build reports: saved ${n} of ${REPORTS.length}.`);
    await mongoose.disconnect();
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
  return;
}

if (ASSETS_ONLY) {
  (async () => {
    await connect();
    let written = 0;
    for (const [i, d] of DESIGNS.entries()) written += (await writeSeedAssets(i, d, true)).written;
    console.log(`Demo assets: stored ${written} missing file(s) for ${DESIGNS.length} designs.`);
    // Give demo designs saved before plan/roof existed their 3D form
    let formed = 0;
    for (const d of DESIGNS) {
      if (!d.form) continue;
      const architect = await User.findOne({ email: `${d.by}@demo.nanostratum.example` }).select("_id");
      if (!architect) continue;
      const r = await Design.updateOne(
        { title: d.title, architect: architect._id, $or: [{ "form.plan": { $exists: false } }, { "form.plan": "auto" }] },
        { $set: { form: d.form } }
      );
      formed += r.modifiedCount;
    }
    if (formed) console.log(`Demo designs: set the 3D form on ${formed}.`);
    await mongoose.disconnect();
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
  return;
}

(async () => {
  await connect();

  await Promise.all([User, Design, Order, Chat, Message, BuildReport].map((M) => M.deleteMany({})));
  await fileStore.clear(fileStore.IMAGES);
  await fileStore.clear(fileStore.DESIGN_FILES);

  const password = crypto.randomBytes(9).toString("base64url");
  const users = {};
  for (const p of PEOPLE) {
    users[p.key] = await User.create({ ...p, email: `${p.key}@demo.nanostratum.example`, password });
  }

  const designs = [];
  for (const [i, d] of DESIGNS.entries()) {
    const { slug, gname, pname, sizes } = await writeSeedAssets(i, d);

    designs.push(
      await Design.create({
        title: d.title,
        summary: d.summary,
        description: describe(d),
        architect: users[d.by]._id,
        category: d.category,
        form: d.form,
        price: d.price,
        specs: d.specs,
        tags: d.tags,
        customizable: d.customizable,
        images: [`/uploads/images/seed-${slug}-1.svg`, `/uploads/images/seed-${slug}-2.svg`],
        files: [
          { name: `${slug}-walls.gcode`, kind: "gcode", storedAs: gname, size: sizes[gname] },
          { name: `${slug}-floor-plan.pdf`, kind: "blueprint", storedAs: pname, size: sizes[pname] },
        ],
        createdAt: new Date(Date.now() - (DESIGNS.length - i) * 86400000),
      })
    );
  }

  // Two sample orders so dashboards and order history aren't empty
  const buy = async (buyer, list) => {
    const items = list.map((d) => ({ design: d._id, title: d.title, architect: d.architect, price: d.price, royalty: Math.round(d.price * ROYALTY_RATE * 100) / 100 }));
    await Order.create({ buyer: buyer._id, items, total: items.reduce((s, x) => s + x.price, 0) });
    await Design.updateMany({ _id: { $in: list.map((d) => d._id) } }, { $inc: { salesCount: 1 } });
  };
  await buy(users.sam, [designs[0]]);
  await buy(users.lena, [designs[2], designs[3]]);

  // Builders' reports on what they bought
  await addReports(users, designs);

  // A conversation about a design between a customer and its architect
  const chat = await Chat.create({ chatName: "sender", isGroupChat: false, users: [users.sam._id, users.maya._id] });
  const m1 = await Message.create({ sender: users.sam._id, chat: chat._id, design: designs[0]._id, content: "Hi Maya, could the Horizon home take a third bedroom in place of the study?" });
  await Message.create({ sender: users.maya._id, chat: chat._id, content: "Yes. I can extend the east wing by about 140 sq ft. Want me to send a revised plan?" });
  const m3 = await Message.create({ sender: users.sam._id, chat: chat._id, content: "Please do, thanks!" });
  await Chat.findByIdAndUpdate(chat._id, { latestMessage: m3._id });
  void m1;

  const lines = [
    "Nanostratum demo accounts (git-ignored; created by scripts/seed.js)",
    `Password for every account: ${password}`,
    "",
    ...PEOPLE.map((p) => `${p.role.padEnd(10)} ${p.name.padEnd(16)} ${p.key}@demo.nanostratum.example`),
  ];
  fs.writeFileSync(path.join(__dirname, "..", "seed-accounts.local.txt"), lines.join("\n") + "\n");

  console.log(`Seeded ${PEOPLE.length} users, ${designs.length} designs, 2 orders, 3 build reports, 1 chat.`);
  console.log("Account list and password: server/seed-accounts.local.txt");
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
