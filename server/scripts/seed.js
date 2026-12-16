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
// Each demo design has two pictures rendered from its own 3D model: finished,
// and part-way through printing. They are made by client/src/dev/renderCovers.js.
const IMAGE_DIR = path.join(__dirname, "seed-images");
const imageNames = (slug) => [`seed-${slug}-1.jpg`, `seed-${slug}-2.jpg`];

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
    ...imageNames(slug).map((n) => [fileStore.IMAGES, n, fs.readFileSync(path.join(IMAGE_DIR, n)), "image/jpeg"]),
    [fileStore.DESIGN_FILES, gname, gcode(d.title, 6 + d.stories * 4), fileStore.fileType(".gcode")],
    [fileStore.DESIGN_FILES, pname, planPdf(d.title), fileStore.fileType(".pdf")],
  ];
  const sizes = {};
  let written = 0;
  for (const [bucketName, name, content, type] of assets) {
    const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content);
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
    // Swap the old drawn pictures for the rendered ones
    let pictured = 0;
    for (const d of DESIGNS) {
      const slug = slugOf(d.title);
      const old = [`/uploads/images/seed-${slug}-1.svg`, `/uploads/images/seed-${slug}-2.svg`];
      const r = await Design.updateMany({ images: old }, { $set: { images: imageNames(slug).map((n) => `/uploads/images/${n}`) } });
      pictured += r.modifiedCount;
    }
    if (pictured) console.log(`Demo designs: rendered pictures set on ${pictured}.`);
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
        images: imageNames(slug).map((n) => `/uploads/images/${n}`),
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
