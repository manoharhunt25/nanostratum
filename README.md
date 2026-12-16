# Nanostratum

A marketplace for 3D printed construction: architects sell printable building designs, builders view them in 3D, plan the build and buy the files, and printing contractors, concrete suppliers and equipment dealers connect with the projects that need them.

**Live demo:** https://nanostratum.vercel.app (demo data; the server sleeps when idle, so the first load can take about a minute)

Built on the **MERN stack** (MongoDB, Express, React, Node.js) with three.js for the 3D viewer and Socket.IO for live chat.

The **messaging** module started as my team's university capstone work. That original version lives in its own repository, [cat-messaging](https://github.com/manoharhunt25/cat-messaging). The rest of the platform is my own portfolio project.

> **Portfolio prototype.** Checkout is a demo: no payment is taken. Costs and CO2 figures are estimates, not quotes.

![Home page](docs/screenshots/home.jpg)

| Design library | Design detail | On a phone |
|---|---|---|
| ![Design library with filters](docs/screenshots/design-library.jpg) | ![Design detail with specs and files](docs/screenshots/design-detail.jpg) | <img src="docs/screenshots/design-detail-phone.jpg" alt="Design detail on a phone" width="200"> |

| View in 3D | Build planner |
|---|---|
| ![3D model with its own plan shape and roof, print-progress slider and printer gantry](docs/screenshots/design-3d.jpg) | ![Build planner with itemised cost, concrete, print time and CO2](docs/screenshots/build-planner.jpg) |

| Architect dashboard | Messaging with a design attached |
|---|---|
| ![Architect dashboard with sales and royalties](docs/screenshots/architect-dashboard.jpg) | ![Chat between a customer and an architect](docs/screenshots/messaging.jpg) |

## Features

| For | What they can do |
|---|---|
| **Everyone** | Browse the design library with filters (type, price, bedrooms, search), view design details and specs, and browse the builders & suppliers directory |
| **3D view** | "View in 3D" on every design: rotate, zoom and pan a massing model generated from the design's specs, with printed wall layers, a print-progress slider that slices the model, and the printer gantry. It shows size and layout, not the architect's exact drawings |
| **Build planner** | `/designs/:id/plan`: pick a build site, a concrete mix, add-ons (solar, porch, garage, rainwater tank, storm-rated walls) and doors and windows, then get an itemised cost, concrete volume, print time, embodied CO2 and the nearest contractors, suppliers and dealers. Download or print the plan, or send it to a builder as a message |
| **Design rating** | Every design gets an A–E grade from five scores (material efficiency, print speed, build cost, build simplicity, popularity), estimated from its listed specs. Not an engineering review |
| **Build reports** | Buyers post how their build is going (stage, site, print hours, star rating, notes). Ratings show on cards and the library can sort by them |
| **Customers & builders** | Add designs to a cart, add customisation notes, check out (demo), download the G-code and blueprints they bought, and message architects and providers |
| **Architects** | Publish designs with images and private files, edit or unpublish them, and track sales and their 70% royalties on a dashboard, including buyers' customisation requests |
| **Contractors, suppliers, dealers** | Appear in the directory with a company profile; receive messages from buyers |
| **Messaging** | Real-time one-to-one and group chat, a "Find people" search, unread counts in the navbar, and messages that carry a design card ("Ask the architect") |

## Repository layout

```
client/   React 18 + Vite + Chakra UI + three.js
  src/pages/        Home, Designs, DesignDetail, Cart, Orders, Dashboard, DesignForm, Providers, Messages, Auth, Profile
  src/messaging/    Chat components from the messaging module
  src/context/      App-wide state: user, cart, owned designs, chats
server/   Express + Mongoose + Socket.IO
  models/           User (with role), Design, Order, Chat, Message
  controllers/      users, designs, orders, chats, messages
  scripts/seed.js   Demo data: users, 9 designs with images and files, orders, a chat
```

## Quick start

You need **Node.js 18+** (tested on Node 26) and a **MongoDB** database. A free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cluster works; add your IP under **Network Access**.

**1. Server** (terminal 1)

```bash
cd server
npm install
cp config/.enviro.example config/.enviro   # fill in MONGO_URI and JWT_SECRET
npm run seed                                # optional: WIPES the database, then adds demo data
npm start                                   # http://localhost:4000
```

`npm run seed` writes the demo accounts and their shared password to `server/seed-accounts.local.txt` (git-ignored). **Point `MONGO_URI` at a database used only for this app** before seeding.

**2. Client** (terminal 2)

```bash
cd client
npm install
npm run dev        # http://localhost:3000
```

The client calls `http://localhost:4000` by default; set `VITE_API_URL` in `client/.env` to change it. The server only accepts browser requests from `CLIENT_ORIGIN` (default `http://localhost:3000`).

## Configuration

| Where | Variable | Default | Purpose |
|---|---|---|---|
| `server/config/.enviro` | `MONGO_URI` | – | MongoDB connection string; the path after `.net/` is the database name |
| | `JWT_SECRET` | – | Signs login tokens |
| | `PORT` | `4000` | API port |
| | `CLIENT_ORIGIN` | `http://localhost:3000` | The web client's address, for CORS and Socket.IO |
| `client/.env` | `VITE_API_URL` | `http://localhost:4000` | The API's address |

## Deploying

The website and the server are hosted separately, because the server needs an always-on process for live chat (Socket.IO), which serverless hosts don't offer.

| Part | Host | Config |
|---|---|---|
| Website (`client/`) | **Vercel**: Root Directory `client`, env `VITE_API_URL` = the server's URL | [`client/vercel.json`](client/vercel.json) sends every path to the app, so links like `/designs/123` open directly |
| Server (`server/`) | **Render**: New + → Blueprint → this repo, then fill in `MONGO_URI` and `CLIENT_ORIGIN` (the Vercel URL) | [`render.yaml`](render.yaml) |
| Database | **MongoDB Atlas** | Render has no fixed outgoing IP, so Atlas Network Access must allow `0.0.0.0/0`. Use a strong database password. |

On Render's free plan the server sleeps after 15 minutes without traffic, so the first request after that takes about a minute.

Uploaded images and design files are stored in MongoDB (GridFS buckets `images` and `designFiles`), not on the server's disk, so they survive restarts and redeploys. Each file can be up to 25 MB; Atlas's free tier holds 512 MB in total. On start, `node scripts/seed.js --assets-only` stores any missing demo-design files and otherwise does nothing. To add the demo build reports to a database seeded before they existed, run `node scripts/seed.js --add-reports` once.

## API overview

All routes are under `/api`. 🔒 = needs `Authorization: Bearer <token>`.

| Area | Routes |
|---|---|
| Users | `POST /user` register (with `role`), `POST /user/login`, 🔒 `GET/PUT /user/me`, 🔒 `GET /user?search=`, `GET /user/providers?role=&search=` |
| Designs | `GET /designs?search&category&minPrice&maxPrice&bedrooms&architect&sort`, `GET /designs/:id`, 🔒 architect: `GET /designs/mine`, `POST /designs`, `PUT /designs/:id`, `DELETE /designs/:id` (multipart: `images`, `files`, `fileKinds`), 🔒 `GET /designs/:id/files/:fileId` (owner or buyer) |
| Planning | `GET /designs/:id/plan` options, `POST /designs/:id/plan` `{ mix, addOns, windows, doors, state }` → estimate and nearby providers |
| Build reports | `GET /designs/:id/reports`, 🔒 buyers: `POST /designs/:id/reports` `{ rating, stage, location, printHours, notes }` (one per builder; posting again updates it), 🔒 `DELETE /designs/:id/reports/mine` |
| Orders | 🔒 `POST /orders` `{ items: [{ designId, customization }] }`, 🔒 `GET /orders/mine`, 🔒 `GET /orders/owned`, 🔒 architect: `GET /orders/sales` |
| Messaging | 🔒 `/chat` and `/message` routes plus Socket.IO events, as documented in [cat-messaging](https://github.com/manoharhunt25/cat-messaging/blob/main/server/README.md). Messages accept an optional `designId`. |

## Security notes

- Prices are always read from the database at checkout, never from the client.
- Design files live outside the public folder and are only served to the design's architect or to buyers.
- Uploaded images are limited to JPG, PNG and WebP and served with headers that stop them running scripts.
- Only architects can publish designs, and only their owner can change them. Sold designs are unpublished rather than deleted, so buyers keep their files.
- Only buyers of a design can post a build report on it, and report authors' emails are never sent to the browser.
- The build planner accepts only known mixes and add-ons and clamps every number, so it can't be used to inject queries or huge values.
- Messaging keeps the access rules of the original component: members-only chats, admin-only group changes, and authenticated sockets.

## Testing

```bash
cd client
npm test
```

The tests cover routing, the role-protected pages, empty states, the cart clean-up, the build planner and the message helpers. The server has no automated test suite yet. During development, its API was checked with a 48-step script (browsing, filters, permissions, uploads, checkout and downloads) and the site was tested by hand in a browser at desktop and phone sizes. The planner, rating and build-report API was checked with a further 21-step script.

Cost rates, mix prices and CO2 figures live in `server/lib/buildModel.js`. They are demo assumptions, not quotes.

## Credits

- Messaging: based on my team's capstone work in [cat-messaging](https://github.com/manoharhunt25/cat-messaging).
- Demo people, companies, designs and prices are fictional.
