/**
 * IRONHAUS Gym — Express server with a persistent JSON-file database.
 *
 * Endpoints
 *   GET   /api/pricing        public  — current pricing state
 *   POST  /api/leads          public  — submit a lead from the landing page
 *   POST  /api/login          public  — verify admin PIN, returns ok
 *   PUT   /api/pricing        admin   — update pricing (x-admin-pin header)
 *   GET   /api/leads          admin   — list all leads
 *   PATCH /api/leads/:id      admin   — update a lead's status
 *
 * Admin PIN: set via env ADMIN_PIN (default "1234").
 */

const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || "1234";
const DB_PATH = path.join(__dirname, "data", "db.json");

const DEFAULT_DB = {
  pricing: {
    basePrice: 100,
    promoPrice: 80,
    promoEnabled: false,
    promoLabel: "",
    promoEndsAt: "",
    currency: "RM"
  },
  leads: []
};

// ---------- tiny JSON-file DB ----------
function loadDb() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
    // merge defaults so DBs written by older versions gain new pricing fields
    parsed.pricing = { ...DEFAULT_DB.pricing, ...parsed.pricing };
    return parsed;
  } catch {
    saveDb(DEFAULT_DB);
    return JSON.parse(JSON.stringify(DEFAULT_DB));
  }
}
function saveDb(db) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const tmp = DB_PATH + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_PATH);
}

let db = loadDb();

// ---------- middleware ----------
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function requirePin(req, res, next) {
  if (req.headers["x-admin-pin"] === ADMIN_PIN) return next();
  res.status(401).json({ error: "Invalid PIN" });
}

// ---------- public API ----------
app.get("/api/pricing", (req, res) => {
  res.json(db.pricing);
});

app.post("/api/leads", (req, res) => {
  const { name, phone, preferredTime } = req.body || {};
  if (!name || !String(name).trim() || !phone || !String(phone).trim()) {
    return res.status(400).json({ error: "Name and phone are required" });
  }
  const lead = {
    id: crypto.randomUUID(),
    name: String(name).trim().slice(0, 120),
    phone: String(phone).trim().slice(0, 40),
    preferredTime: ["Morning", "Afternoon", "Evening"].includes(preferredTime)
      ? preferredTime
      : "Morning",
    status: "New",
    createdAt: new Date().toISOString()
  };
  db.leads.unshift(lead);
  saveDb(db);
  res.status(201).json(lead);
});

app.post("/api/login", (req, res) => {
  if ((req.body || {}).pin === ADMIN_PIN) return res.json({ ok: true });
  res.status(401).json({ ok: false });
});

// ---------- admin API ----------
app.put("/api/pricing", requirePin, (req, res) => {
  const { basePrice, promoPrice, promoEnabled, promoLabel, promoEndsAt } = req.body || {};
  const base = Number(basePrice);
  const promo = Number(promoPrice);
  if (!Number.isFinite(base) || base <= 0 || !Number.isFinite(promo) || promo <= 0) {
    return res.status(400).json({ error: "Prices must be positive numbers" });
  }
  const endsAt = String(promoEndsAt || "").trim();
  if (endsAt && !/^\d{4}-\d{2}-\d{2}$/.test(endsAt)) {
    return res.status(400).json({ error: "Promo end date must be YYYY-MM-DD" });
  }
  db.pricing = {
    basePrice: base,
    promoPrice: promo,
    promoEnabled: Boolean(promoEnabled),
    promoLabel: String(promoLabel || "").trim().slice(0, 60),
    promoEndsAt: endsAt,
    currency: "RM"
  };
  saveDb(db);
  res.json(db.pricing);
});

app.get("/api/leads", requirePin, (req, res) => {
  res.json(db.leads);
});

app.patch("/api/leads/:id", requirePin, (req, res) => {
  const lead = db.leads.find((l) => l.id === req.params.id);
  if (!lead) return res.status(404).json({ error: "Lead not found" });
  const { status } = req.body || {};
  if (!["New", "Contacted", "Visited"].includes(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }
  lead.status = status;
  saveDb(db);
  res.json(lead);
});

app.delete("/api/leads/:id", requirePin, (req, res) => {
  const idx = db.leads.findIndex((l) => l.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Lead not found" });
  const [removed] = db.leads.splice(idx, 1);
  saveDb(db);
  res.json({ ok: true, removed: removed.id });
});

// ---------- pages ----------
app.get("/admin", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

app.listen(PORT, () => {
  console.log(`IRONHAUS running → http://localhost:${PORT}  (admin: /admin, PIN: ${ADMIN_PIN})`);
});
