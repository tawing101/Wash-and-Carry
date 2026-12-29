/**
 * Wash and Carry — Shared API Client, Utilities & Preview Mode
 * Uses text/plain POST to avoid Google Apps Script CORS preflight errors.
 * Automatically runs in local Preview Mode when WC_CONFIG.API_URL is blank.
 */
(function () {
  const cfg = window.WC_CONFIG || {};
  const IS_DEMO = !String(cfg.API_URL || "").trim();
  const DEMO_KEY = "wc_demo_db_v1";
  const STAMPS_REQ = (cfg.promo && cfg.promo.stampsRequired) || 10;

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "req-" + Date.now() + "-" + Math.random().toString(36).slice(2, 10);
  }

  function normalizeMobile(raw) {
    const digits = String(raw || "").replace(/\D/g, "");
    if (/^09\d{9}$/.test(digits)) return digits;
    if (/^639\d{9}$/.test(digits)) return "0" + digits.slice(2);
    if (/^9\d{9}$/.test(digits)) return "0" + digits;
    return "";
  }

  function formatMobile(raw) {
    const m = normalizeMobile(raw);
    if (!m) return String(raw || "");
    return m.slice(0, 4) + " " + m.slice(4, 7) + " " + m.slice(7);
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    try {
      return d.toLocaleString("en-PH", {
        timeZone: (cfg.shop && cfg.shop.cityTimezone) || "Asia/Manila",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
    } catch (e) {
      return d.toLocaleString();
    }
  }

  function fmtShortDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    try {
      return d.toLocaleDateString("en-PH", {
        timeZone: (cfg.shop && cfg.shop.cityTimezone) || "Asia/Manila",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch (e) {
      return d.toLocaleDateString();
    }
  }

  function getOpenStatus() {
    const hours = (cfg.shop && cfg.shop.hours) || [];
    if (!hours.length) return { open: true, label: "Check hours below", todayDay: new Date().getDay() };
    try {
      const tz = (cfg.shop && cfg.shop.cityTimezone) || "Asia/Manila";
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(new Date());
      const wk = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      const pMap = {};
      parts.forEach((p) => { pMap[p.type] = p.value; });
      const day = wk[pMap.weekday] != null ? wk[pMap.weekday] : new Date().getDay();
      const hh = Number(pMap.hour) % 24;
      const mm = Number(pMap.minute);
      const minsNow = hh * 60 + mm;
      const row = hours.find((h) => h.day === day);
      if (!row || row.closed) return { open: false, label: "Closed today", todayDay: day };
      const [oh, om] = row.open.split(":").map(Number);
      const [ch, cm] = row.close.split(":").map(Number);
      const openM = oh * 60 + om;
      const closeM = ch * 60 + cm;
      const isOpen = minsNow >= openM && minsNow < closeM;
      const fmt12 = (t) => {
        const [h, m] = t.split(":").map(Number);
        const ap = h >= 12 ? "PM" : "AM";
        const h12 = h % 12 || 12;
        return m ? `${h12}:${String(m).padStart(2, "0")} ${ap}` : `${h12} ${ap}`;
      };
      return {
        open: isOpen,
        label: isOpen ? `Open now · Until ${fmt12(row.close)}` : `Closed · Opens ${fmt12(row.open)}`,
        todayDay: day,
        fmt12,
      };
    } catch (e) {
      return { open: true, label: "Open daily", todayDay: new Date().getDay() };
    }
  }

  function renderQrSvg(el, text, options) {
    if (!el) return false;
    const opts = options || {};
    if (typeof window.qrcode !== "function") {
      el.innerHTML = `<div class="muted-text" style="padding:18px;border:1px dashed #cbd5e1;border-radius:10px;">QR library didn't load. Check your internet connection or show code: <strong>${escapeHtml(text)}</strong></div>`;
      return false;
    }
    const qr = window.qrcode(0, opts.level || "M");
    qr.addData(String(text));
    qr.make();
    el.innerHTML = qr.createSvgTag(opts.cellSize || 6, opts.margin != null ? opts.margin : 2);
    const svg = el.querySelector("svg");
    if (svg) {
      const w = parseInt(svg.getAttribute("width"), 10);
      const h = parseInt(svg.getAttribute("height"), 10);
      if (w && h && !svg.getAttribute("viewBox")) {
        svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      }
      svg.setAttribute("width", "100%");
      svg.setAttribute("height", "auto");
      svg.removeAttribute("height");
      svg.style.display = "block";
      svg.style.width = "100%";
      svg.style.height = "auto";
    }
    return true;
  }

  function showToast(msg, kind) {
    let el = document.getElementById("wc-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "wc-toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = "toast show" + (kind ? " " + kind : "");
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.className = "toast"; }, 2900);
  }

  function safeStorage(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      if (val === null) localStorage.removeItem(key);
      else localStorage.setItem(key, val);
    } catch (e) {
      return null;
    }
    return null;
  }

  // -------------------- LOCAL PREVIEW BACKEND --------------------
  function loadDemoDb() {
    const raw = safeStorage(DEMO_KEY);
    if (raw) {
      try { return JSON.parse(raw); } catch (e) {}
    }
    const now = Date.now();
    const sixteenDaysAgo = new Date(now - 16 * 86400000).toISOString();
    const db = {
      customers: [
        {
          customerId: "WC-DEMO01",
          name: "Maria Santos",
          mobile: "09170001111",
          pin: "1234",
          birthday: "05-14",
          stamps: 8,
          lifetimeStamps: 18,
          totalRedeemed: 1,
          createdAt: new Date(now - 45 * 86400000).toISOString(),
          lastVisitAt: new Date(now - 2 * 86400000).toISOString(),
          status: "ACTIVE",
        },
        {
          customerId: "WC-DEMO02",
          name: "Jun Reyes",
          mobile: "09182223333",
          pin: "4321",
          birthday: "",
          stamps: 9,
          lifetimeStamps: 9,
          totalRedeemed: 0,
          createdAt: new Date(now - 30 * 86400000).toISOString(),
          lastVisitAt: sixteenDaysAgo,
          status: "ACTIVE",
        },
      ],
      tx: [
        {
          txId: "TX-DEMO-1",
          requestId: "seed-1",
          timestamp: new Date(now - 2 * 86400000).toISOString(),
          customerId: "WC-DEMO01",
          customerName: "Maria Santos",
          mobile: "09170001111",
          action: "STAMP",
          deltaStamps: 2,
          balanceAfter: 8,
          note: "Washer #1 & #3",
          staffName: "Owner (Demo)",
          status: "ACTIVE",
        },
      ],
      staff: [
        { staffId: "STF-01", name: "Owner (Demo)", role: "admin", pin: "9999", active: true, createdAt: new Date().toISOString() },
      ],
      feedback: [],
    };
    safeStorage(DEMO_KEY, JSON.stringify(db));
    return db;
  }

  function saveDemoDb(db) {
    safeStorage(DEMO_KEY, JSON.stringify(db));
  }

  function demoPublicCustomer(c) {
    return {
      customerId: c.customerId,
      name: c.name,
      mobile: c.mobile,
      birthday: c.birthday || "",
      stamps: c.stamps,
      lifetimeStamps: c.lifetimeStamps,
      totalRedeemed: c.totalRedeemed,
      freeReady: Math.floor(c.stamps / STAMPS_REQ),
      lastVisitAt: c.lastVisitAt,
      createdAt: c.createdAt,
      stampsToRedeem: STAMPS_REQ,
    };
  }

  function demoSummary(db) {
    const today = new Date().toISOString().slice(0, 10);
    let stampsToday = 0, redeemsToday = 0, signupsToday = 0;
    db.tx.forEach((t) => {
      if (t.status !== "ACTIVE" || t.timestamp.slice(0, 10) !== today) return;
      if (t.action === "STAMP") stampsToday += t.deltaStamps;
      if (t.action === "REDEEM") redeemsToday += 1;
    });
    db.customers.forEach((c) => {
      if (c.createdAt.slice(0, 10) === today) signupsToday += 1;
    });
    return { date: today, stampsToday, redeemsToday, signupsToday, totalCustomers: db.customers.length };
  }

  async function demoCall(action, payload) {
    await new Promise((r) => setTimeout(r, 120));
    const db = loadDemoDb();
    const p = payload || {};

    if (action === "register") {
      const mobile = normalizeMobile(p.mobile);
      if (!p.name || p.name.trim().length < 2) return { ok: false, error: "Please enter your name or nickname." };
      if (!mobile) return { ok: false, error: "Enter a valid Philippine mobile number (e.g. 09171234567)." };
      if (!/^\d{4,6}$/.test(String(p.pin || ""))) return { ok: false, error: "PIN must be 4 to 6 digits." };
      if (db.customers.some((c) => c.mobile === mobile)) {
        return { ok: false, error: "That mobile number already has a card. Switch to Log In instead." };
      }
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      let cid = "WC-";
      for (let i = 0; i < 6; i++) cid += chars[Math.floor(Math.random() * chars.length)];
      const now = new Date().toISOString();
      const c = {
        customerId: cid, name: p.name.trim(), mobile, pin: String(p.pin),
        birthday: String(p.birthday || "").trim(), stamps: 0, lifetimeStamps: 0,
        totalRedeemed: 0, createdAt: now, lastVisitAt: now, status: "ACTIVE",
      };
      db.customers.push(c);
      saveDemoDb(db);
      return { ok: true, token: "demo:" + cid, customer: demoPublicCustomer(c), history: [] };
    }

    if (action === "login") {
      const mobile = normalizeMobile(p.mobile);
      const c = db.customers.find((x) => x.mobile === mobile && x.pin === String(p.pin || ""));
      if (!c) return { ok: false, error: "Invalid mobile number or PIN. (Demo: 09170001111 / 1234)" };
      const hist = db.tx.filter((t) => t.customerId === c.customerId).slice(-15).reverse();
      return { ok: true, token: "demo:" + c.customerId, customer: demoPublicCustomer(c), history: hist };
    }

    if (action === "getCard") {
      const cid = String(p.token || "").replace(/^demo:/, "");
      const c = db.customers.find((x) => x.customerId === cid);
      if (!c) return { ok: false, code: "AUTH", error: "Session expired." };
      const hist = db.tx.filter((t) => t.customerId === c.customerId).slice(-15).reverse();
      return { ok: true, customer: demoPublicCustomer(c), history: hist };
    }

    if (action === "submitFeedback") {
      db.feedback.push({
        feedbackId: "FB-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
        timestamp: new Date().toISOString(),
        rating: Number(p.rating || 0),
        name: p.name || "",
        mobile: p.mobile || "",
        message: p.message || "",
        status: "OPEN",
      });
      saveDemoDb(db);
      return { ok: true };
    }

    if (action === "staffLogin") {
      const s = db.staff.find((x) => x.active && x.pin === String(p.pin || ""));
      if (!s) return { ok: false, error: "Wrong PIN. (Demo Admin PIN: 9999)" };
      return {
        ok: true,
        staffToken: "dems:" + s.staffId,
        staff: { staffId: s.staffId, name: s.name, role: s.role },
        summary: demoSummary(db),
        recent: db.tx.slice(-15).reverse(),
      };
    }

    const sid = String(p.staffToken || "").replace(/^dems:/, "");
    const staff = db.staff.find((x) => x.staffId === sid && x.active);
    if (!staff) return { ok: false, code: "AUTH", error: "Staff session expired." };

    if (action === "staffDashboard") {
      return { ok: true, staff: { staffId: staff.staffId, name: staff.name, role: staff.role }, summary: demoSummary(db), recent: db.tx.slice(-15).reverse() };
    }

    if (action === "lookupCustomer") {
      let q = String(p.query || "").trim();
      const m = q.match(/^WC1:(WC-[A-Z0-9]{6})$/i);
      if (m) q = m[1].toUpperCase();
      const qu = q.toUpperCase(), qd = q.replace(/\D/g, ""), qn = normalizeMobile(q), ql = q.toLowerCase();
      const exact = db.customers.find((c) => c.customerId === qu || (qn && c.mobile === qn));
      if (exact) return { ok: true, exact: true, matches: [demoPublicCustomer(exact)] };
      const matches = db.customers.filter((c) =>
        c.customerId.includes(qu) || (qd.length >= 3 && c.mobile.includes(qd)) || (ql.length >= 2 && c.name.toLowerCase().includes(ql))
      ).map(demoPublicCustomer);
      return { ok: true, exact: false, matches };
    }

    if (action === "addStamps") {
      const c = db.customers.find((x) => x.customerId === p.customerId);
      if (!c) return { ok: false, error: "Customer not found." };
      const dup = db.tx.find((t) => t.requestId === p.requestId);
      if (dup) return { ok: true, duplicate: true, customer: demoPublicCustomer(c), summary: demoSummary(db), recent: db.tx.slice(-15).reverse() };
      const cnt = Math.max(1, Math.min(20, parseInt(p.count, 10) || 1));
      c.stamps += cnt; c.lifetimeStamps += cnt; c.lastVisitAt = new Date().toISOString();
      db.tx.push({
        txId: "TX-" + Date.now().toString().slice(-6),
        requestId: p.requestId || uuid(),
        timestamp: c.lastVisitAt, customerId: c.customerId, customerName: c.name, mobile: c.mobile,
        action: "STAMP", deltaStamps: cnt, balanceAfter: c.stamps, note: p.note || "", staffName: staff.name, status: "ACTIVE",
      });
      saveDemoDb(db);
      return { ok: true, customer: demoPublicCustomer(c), summary: demoSummary(db), recent: db.tx.slice(-15).reverse() };
    }

    if (action === "redeemFreeWash") {
      const c = db.customers.find((x) => x.customerId === p.customerId);
      if (!c) return { ok: false, error: "Customer not found." };
      if (c.stamps < STAMPS_REQ) return { ok: false, error: `Needs ${STAMPS_REQ} stamps to redeem.` };
      c.stamps -= STAMPS_REQ; c.totalRedeemed += 1; c.lastVisitAt = new Date().toISOString();
      db.tx.push({
        txId: "TX-" + Date.now().toString().slice(-6),
        requestId: p.requestId || uuid(),
        timestamp: c.lastVisitAt, customerId: c.customerId, customerName: c.name, mobile: c.mobile,
        action: "REDEEM", deltaStamps: -STAMPS_REQ, balanceAfter: c.stamps, note: p.note || "Free wash redeemed", staffName: staff.name, status: "ACTIVE",
      });
      saveDemoDb(db);
      return { ok: true, customer: demoPublicCustomer(c), summary: demoSummary(db), recent: db.tx.slice(-15).reverse() };
    }

    if (action === "undoTransaction") {
      const orig = db.tx.find((t) => t.txId === p.txId);
      if (!orig || orig.status !== "ACTIVE") return { ok: false, error: "Already undone or invalid." };
      const c = db.customers.find((x) => x.customerId === orig.customerId);
      if (!c) return { ok: false, error: "Customer not found." };
      const rev = -orig.deltaStamps;
      if (c.stamps + rev < 0) return { ok: false, error: "Cannot undo: stamps already redeemed." };
      c.stamps += rev;
      if (orig.action === "STAMP") c.lifetimeStamps = Math.max(0, c.lifetimeStamps - orig.deltaStamps);
      if (orig.action === "REDEEM") c.totalRedeemed = Math.max(0, c.totalRedeemed - 1);
      orig.status = "REVERSED";
      db.tx.push({
        txId: "TX-" + Date.now().toString().slice(-6),
        requestId: p.requestId || uuid(),
        timestamp: new Date().toISOString(), customerId: c.customerId, customerName: c.name, mobile: c.mobile,
        action: "UNDO", deltaStamps: rev, balanceAfter: c.stamps, note: "Undo " + orig.txId, staffName: staff.name, status: "ACTIVE",
      });
      saveDemoDb(db);
      return { ok: true, customer: demoPublicCustomer(c), summary: demoSummary(db), recent: db.tx.slice(-15).reverse() };
    }

    if (staff.role !== "admin") return { ok: false, error: "Admin access required." };

    if (action === "listInactive") {
      const days = parseInt(p.days, 10) || 14;
      const cutoff = Date.now() - days * 86400000;
      const list = db.customers
        .filter((c) => c.stamps > 0 && new Date(c.lastVisitAt).getTime() <= cutoff)
        .map((c) => Object.assign(demoPublicCustomer(c), { daysSinceVisit: Math.floor((Date.now() - new Date(c.lastVisitAt).getTime()) / 86400000) }));
      return { ok: true, days, customers: list };
    }

    if (action === "resetCustomerPin") {
      const c = db.customers.find((x) => x.customerId === p.customerId);
      if (!c) return { ok: false, error: "Customer not found." };
      c.pin = String(p.newPin);
      saveDemoDb(db);
      return { ok: true, customerId: c.customerId, name: c.name };
    }

    if (action === "listStaff") {
      return { ok: true, staff: db.staff.map(({ staffId, name, role, active, createdAt }) => ({ staffId, name, role, active, createdAt })) };
    }

    if (action === "saveStaff") {
      if (p.staffId) {
        const s = db.staff.find((x) => x.staffId === p.staffId);
        if (!s) return { ok: false, error: "Not found." };
        s.name = p.name; s.role = p.role; s.active = p.active !== false;
        if (p.pin) s.pin = String(p.pin);
      } else {
        if (!/^\d{4,8}$/.test(String(p.pin || ""))) return { ok: false, error: "Set a 4–8 digit PIN." };
        if (db.staff.some((x) => x.active && x.pin === String(p.pin))) return { ok: false, error: "PIN already in use." };
        db.staff.push({
          staffId: "STF-0" + (db.staff.length + 1), name: p.name, role: p.role || "staff",
          pin: String(p.pin), active: true, createdAt: new Date().toISOString(),
        });
      }
      saveDemoDb(db);
      return { ok: true, staff: db.staff.map(({ staffId, name, role, active, createdAt }) => ({ staffId, name, role, active, createdAt })) };
    }

    if (action === "listFeedback") {
      return { ok: true, feedback: db.feedback.slice(-30).reverse() };
    }

    if (action === "resolveFeedback") {
      const fb = db.feedback.find((f) => f.feedbackId === p.feedbackId);
      if (fb) fb.status = "RESOLVED";
      saveDemoDb(db);
      return { ok: true, feedback: db.feedback.slice(-30).reverse() };
    }

    return { ok: false, error: "Unknown demo action." };
  }

  async function call(action, payload) {
    if (IS_DEMO) return demoCall(action, payload);
    const body = Object.assign({ action }, payload || {});
    const res = await fetch(cfg.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body),
      redirect: "follow",
    });
    if (!res.ok) throw new Error(`Network error (${res.status}). Please try again.`);
    return res.json();
  }

  window.WC_API = { call, isDemo: IS_DEMO };
  window.WC_UTILS = {
    escapeHtml, uuid, normalizeMobile, formatMobile,
    fmtDate, fmtShortDate, getOpenStatus, renderQrSvg, showToast, safeStorage,
  };
})();
