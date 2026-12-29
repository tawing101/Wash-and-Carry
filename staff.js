/**
 * Wash and Carry — Staff QR Scanner & Admin Console (staff.html)
 */
(function () {
  const cfg = window.WC_CONFIG || {};
  const API = window.WC_API;
  const U = window.WC_UTILS;
  const STAFF_TOKEN_KEY = "wc_staff_token_v1";
  const STAMPS_REQ = (cfg.promo && cfg.promo.stampsRequired) || 10;

  let staffUser = null;
  let selectedCustomer = null;
  let qrScanner = null;
  let cameraRunning = false;
  let scanCooldown = false;

  function $(id) { return document.getElementById(id); }

  function getStaffToken() {
    return U.safeStorage(STAFF_TOKEN_KEY) || "";
  }

  function updateSummary(summary) {
    if (!summary) return;
    $("kpi-stamps").textContent = summary.stampsToday || 0;
    $("kpi-redeems").textContent = summary.redeemsToday || 0;
    $("kpi-customers").textContent = summary.totalCustomers || 0;
  }

  function renderRecent(list) {
    const el = $("staff-recent");
    if (!list || !list.length) {
      el.innerHTML = `<div class="muted-text" style="text-align:center;padding:10px 0;">No transactions yet.</div>`;
      return;
    }
    el.innerHTML = list.map((tx) => {
      const isRev = tx.status === "REVERSED";
      const isPos = Number(tx.deltaStamps) > 0;
      const canUndo = !isRev && (tx.action === "STAMP" || tx.action === "REDEEM");
      const label =
        tx.action === "STAMP" ? `+${tx.deltaStamps} Stamp` :
        tx.action === "REDEEM" ? "Free Wash Redeemed" :
        `Undo (${isPos ? "+" : ""}${tx.deltaStamps})`;
      return `<div class="tx-item${isRev ? " reversed" : ""}">
        <div class="tx-main">
          <div class="tx-title">${U.escapeHtml(tx.customerName || tx.customerId)} · ${U.escapeHtml(label)}</div>
          <div class="tx-meta">${U.escapeHtml(U.fmtDate(tx.timestamp))} · ${U.escapeHtml(tx.staffName || "")}${tx.note ? " · " + U.escapeHtml(tx.note) : ""}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
          <span class="tx-delta ${isPos ? "pos" : "neg"}">${isPos ? "+" : ""}${tx.deltaStamps}</span>
          ${canUndo ? `<button type="button" class="btn btn-danger btn-sm" style="min-height:30px;padding:4px 8px;font-size:0.74rem;" data-undo="${U.escapeHtml(tx.txId)}">Undo</button>` : ""}
        </div>
      </div>`;
    }).join("");

    el.querySelectorAll("[data-undo]").forEach((btn) => {
      btn.addEventListener("click", () => handleUndo(btn.getAttribute("data-undo")));
    });
  }

  function setSignedIn(staff, summary, recent) {
    staffUser = staff;
    $("staff-login-card").classList.add("hidden");
    $("staff-app").classList.remove("hidden");
    $("staff-role-pill").classList.remove("hidden");
    $("btn-staff-logout").classList.remove("hidden");
    $("staff-role-text").textContent = `${staff.name} · ${staff.role.toUpperCase()}`;

    const isAdmin = staff.role === "admin";
    document.querySelectorAll(".admin-only").forEach((el) => {
      el.classList.toggle("hidden", !isAdmin);
    });

    updateSummary(summary);
    renderRecent(recent);
  }

  function setSignedOut() {
    stopCamera();
    staffUser = null;
    selectedCustomer = null;
    U.safeStorage(STAFF_TOKEN_KEY, null);
    $("staff-app").classList.add("hidden");
    $("staff-role-pill").classList.add("hidden");
    $("btn-staff-logout").classList.add("hidden");
    $("staff-login-card").classList.remove("hidden");
    $("staff-pin").value = "";
  }

  function handleAuthError(res) {
    if (res && res.code === "AUTH") {
      U.showToast(res.error || "Session expired. Please sign in again.", "err");
      setSignedOut();
      return true;
    }
    return false;
  }

  function selectCustomer(cust) {
    selectedCustomer = cust;
    if (!cust) {
      $("selected-card").classList.add("hidden");
      return;
    }
    $("selected-card").classList.remove("hidden");
    $("sel-name").textContent = cust.name;
    $("sel-meta").textContent = `${cust.customerId} · ${U.formatMobile(cust.mobile)}`;
    const req = cust.stampsToRedeem || STAMPS_REQ;
    const freeReady = Math.floor(cust.stamps / req);
    $("sel-stamps").textContent = cust.stamps;
    $("sel-lbl").textContent = freeReady > 0 ? `${freeReady} FREE READY` : `${req - (cust.stamps % req)} TO FREE`;

    $("sel-reward-banner").classList.toggle("hidden", freeReady <= 0);
    $("sel-reward-text").textContent =
      `Eligible for ${freeReady} Free Wash Load${freeReady > 1 ? "s" : ""}! Tap Redeem below after starting the free wash.`;
    $("btn-redeem").classList.toggle("hidden", freeReady <= 0);
    $("btn-redeem").textContent = `★ Redeem 1 Free Wash (-${req} stamps)`;

    // Reset load count to 1
    setLoadCount(1);
    $("stamp-note").value = "";
    $("selected-card").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function setLoadCount(n) {
    const val = Math.max(1, Math.min(20, parseInt(n, 10) || 1));
    $("stamp-custom").value = val;
    document.querySelectorAll(".load-chip").forEach((c) => {
      c.classList.toggle("active", Number(c.getAttribute("data-cnt")) === val);
    });
    $("btn-add-stamps").textContent = `✓ Add +${val} Stamp${val > 1 ? "s" : ""}`;
  }

  async function doLookup(query) {
    const q = String(query || "").trim();
    if (!q) return;
    $("lookup-q").value = q;
    const resEl = $("search-results");
    resEl.innerHTML = `<div class="muted-text">Searching...</div>`;
    try {
      const res = await API.call("lookupCustomer", { staffToken: getStaffToken(), query: q });
      if (handleAuthError(res)) return;
      if (!res.ok) {
        resEl.innerHTML = `<div class="muted-text" style="color:#b91c1c;">${U.escapeHtml(res.error || "Lookup failed.")}</div>`;
        return;
      }
      if (!res.matches || !res.matches.length) {
        resEl.innerHTML = `<div class="muted-text">No customer found for "${U.escapeHtml(q)}".</div>`;
        return;
      }
      if (res.exact || res.matches.length === 1) {
        resEl.innerHTML = "";
        selectCustomer(res.matches[0]);
        U.showToast(`Loaded ${res.matches[0].name}`, "ok");
        return;
      }
      resEl.innerHTML = res.matches.map((c, idx) => `
        <button type="button" class="cust-result" data-idx="${idx}">
          <div>
            <div style="font-weight:700;font-size:0.92rem;">${U.escapeHtml(c.name)}</div>
            <div class="small-note">${U.escapeHtml(c.customerId)} · ${U.escapeHtml(U.formatMobile(c.mobile))}</div>
          </div>
          <span class="badge${c.freeReady > 0 ? " gold" : ""}">${c.stamps} stamp${c.stamps === 1 ? "" : "s"}</span>
        </button>
      `).join("");
      resEl.querySelectorAll(".cust-result").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.getAttribute("data-idx"));
          selectCustomer(res.matches[idx]);
          resEl.innerHTML = "";
        });
      });
    } catch (e) {
      resEl.innerHTML = `<div class="muted-text" style="color:#b91c1c;">Network error. Try again.</div>`;
    }
  }

  async function startCamera() {
    if (cameraRunning) return;
    if (typeof window.Html5Qrcode !== "function") {
      U.showToast("QR scanner library didn't load. Use manual search.", "err");
      return;
    }
    try {
      if (!qrScanner) qrScanner = new window.Html5Qrcode("qr-reader");
      await qrScanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 210, height: 210 } },
        (decodedText) => {
          if (scanCooldown) return;
          scanCooldown = true;
          setTimeout(() => { scanCooldown = false; }, 2200);
          stopCamera();
          doLookup(decodedText);
        },
        () => {}
      );
      cameraRunning = true;
      $("btn-cam-start").disabled = true;
      $("btn-cam-stop").disabled = false;
    } catch (err) {
      U.showToast("Camera blocked or unavailable. Use manual search.", "err");
    }
  }

  async function stopCamera() {
    if (!qrScanner || !cameraRunning) return;
    try { await qrScanner.stop(); } catch (e) {}
    cameraRunning = false;
    $("btn-cam-start").disabled = false;
    $("btn-cam-stop").disabled = true;
    $("qr-reader").textContent = "Camera is off. Tap Start Camera above.";
  }

  async function handleAddStamps() {
    if (!selectedCustomer) return;
    const count = Math.max(1, Math.min(20, parseInt($("stamp-custom").value, 10) || 1));
    const note = $("stamp-note").value.trim();
    const btn = $("btn-add-stamps");
    btn.disabled = true;
    btn.textContent = "Saving...";
    try {
      const res = await API.call("addStamps", {
        staffToken: getStaffToken(),
        customerId: selectedCustomer.customerId,
        count,
        note,
        requestId: U.uuid(),
      });
      if (handleAuthError(res)) return;
      if (!res.ok) { U.showToast(res.error || "Could not add stamps.", "err"); return; }
      updateSummary(res.summary);
      renderRecent(res.recent);
      selectCustomer(res.customer);
      U.showToast(`Added +${count} stamp${count > 1 ? "s" : ""} to ${res.customer.name}!`, "ok");
    } catch (e) {
      U.showToast("Network error while saving stamp.", "err");
    } finally {
      btn.disabled = false;
      setLoadCount($("stamp-custom").value);
    }
  }

  async function handleRedeem() {
    if (!selectedCustomer) return;
    const req = selectedCustomer.stampsToRedeem || STAMPS_REQ;
    if (!confirm(`Redeem 1 Free Wash (-${req} stamps) for ${selectedCustomer.name}?`)) return;
    const btn = $("btn-redeem");
    btn.disabled = true;
    try {
      const res = await API.call("redeemFreeWash", {
        staffToken: getStaffToken(),
        customerId: selectedCustomer.customerId,
        note: $("stamp-note").value.trim() || "Free wash redeemed",
        requestId: U.uuid(),
      });
      if (handleAuthError(res)) return;
      if (!res.ok) { U.showToast(res.error || "Redeem failed.", "err"); return; }
      updateSummary(res.summary);
      renderRecent(res.recent);
      selectCustomer(res.customer);
      U.showToast(`Free wash redeemed for ${res.customer.name}!`, "ok");
    } catch (e) {
      U.showToast("Network error.", "err");
    } finally {
      btn.disabled = false;
    }
  }

  async function handleUndo(txId) {
    if (!confirm(`Undo transaction ${txId}? This reverses the stamps.`)) return;
    try {
      const res = await API.call("undoTransaction", {
        staffToken: getStaffToken(),
        txId,
        requestId: U.uuid(),
      });
      if (handleAuthError(res)) return;
      if (!res.ok) { U.showToast(res.error || "Undo failed.", "err"); return; }
      updateSummary(res.summary);
      renderRecent(res.recent);
      if (selectedCustomer && res.customer && selectedCustomer.customerId === res.customer.customerId) {
        selectCustomer(res.customer);
      }
      U.showToast("Transaction undone.", "ok");
    } catch (e) {
      U.showToast("Network error.", "err");
    }
  }

  async function refreshDashboard() {
    try {
      const res = await API.call("staffDashboard", { staffToken: getStaffToken() });
      if (handleAuthError(res)) return false;
      if (!res.ok) return false;
      setSignedIn(res.staff, res.summary, res.recent);
      return true;
    } catch (e) {
      U.showToast("Offline — could not refresh dashboard.", "err");
      return false;
    }
  }

  async function loadInactive() {
    const days = Math.max(1, parseInt($("inactive-days").value, 10) || 14);
    const el = $("inactive-list");
    el.innerHTML = `<div class="muted-text">Loading...</div>`;
    try {
      const res = await API.call("listInactive", { staffToken: getStaffToken(), days });
      if (handleAuthError(res)) return;
      if (!res.ok) { el.innerHTML = `<div class="muted-text" style="color:#b91c1c;">${U.escapeHtml(res.error)}</div>`; return; }
      if (!res.customers.length) {
        el.innerHTML = `<div class="muted-text" style="text-align:center;padding:8px 0;">No inactive customers with stamps (${days}+ days).</div>`;
        return;
      }
      const tpl = (cfg.smsNudge && cfg.smsNudge.template) ||
        "Hi {name}! Laundry day na ba? {remaining} stamp{s} na lang, may {reward} ka na sa {shop}!";
      const reward = (cfg.promo && cfg.promo.rewardLabel) || "1 Free Wash";
      const shop = (cfg.shop && cfg.shop.name) || "Wash and Carry";
      el.innerHTML = res.customers.map((c) => {
        const rem = Math.max(0, STAMPS_REQ - (c.stamps % STAMPS_REQ));
        const msg = tpl
          .replace("{name}", c.name)
          .replace("{remaining}", rem === 0 ? "0" : String(rem))
          .replace("{s}", rem === 1 ? "" : "s")
          .replace("{reward}", reward)
          .replace("{shop}", shop);
        const smsHref = `sms:${c.mobile}?body=${encodeURIComponent(msg)}`;
        return `<div class="tx-item">
          <div class="tx-main">
            <div class="tx-title">${U.escapeHtml(c.name)} (${c.stamps} stamps)</div>
            <div class="tx-meta">${U.escapeHtml(U.formatMobile(c.mobile))} · ${c.daysSinceVisit}d ago</div>
          </div>
          <a class="btn btn-primary btn-sm" href="${U.escapeHtml(smsHref)}">SMS</a>
        </div>`;
      }).join("");
    } catch (e) {
      el.innerHTML = `<div class="muted-text" style="color:#b91c1c;">Network error.</div>`;
    }
  }

  async function loadFeedback() {
    const el = $("feedback-list");
    el.innerHTML = `<div class="muted-text">Loading...</div>`;
    try {
      const res = await API.call("listFeedback", { staffToken: getStaffToken() });
      if (handleAuthError(res)) return;
      if (!res.ok) { el.innerHTML = `<div class="muted-text">${U.escapeHtml(res.error)}</div>`; return; }
      if (!res.feedback.length) {
        el.innerHTML = `<div class="muted-text" style="text-align:center;padding:8px 0;">No feedback notes yet.</div>`;
        return;
      }
      el.innerHTML = res.feedback.map((f) => `
        <div class="tx-item" style="align-items:flex-start;">
          <div class="tx-main" style="white-space:normal;">
            <div class="tx-title">${"★".repeat(f.rating)}${"☆".repeat(Math.max(0, 5 - f.rating))} · ${U.escapeHtml(f.name || "Guest")}</div>
            <div style="font-size:0.84rem;color:#0f172a;margin:3px 0;">${U.escapeHtml(f.message)}</div>
            <div class="tx-meta">${U.escapeHtml(U.fmtDate(f.timestamp))}${f.mobile ? " · " + U.escapeHtml(f.mobile) : ""}</div>
          </div>
          ${f.status === "RESOLVED"
            ? `<span class="badge green">Done</span>`
            : `<button type="button" class="btn btn-secondary btn-sm" data-resolve="${U.escapeHtml(f.feedbackId)}">Resolve</button>`}
        </div>
      `).join("");
      el.querySelectorAll("[data-resolve]").forEach((b) => {
        b.addEventListener("click", async () => {
          const r = await API.call("resolveFeedback", { staffToken: getStaffToken(), feedbackId: b.getAttribute("data-resolve") });
          if (r.ok) { U.showToast("Marked resolved.", "ok"); loadFeedback(); }
        });
      });
    } catch (e) {
      el.innerHTML = `<div class="muted-text" style="color:#b91c1c;">Network error.</div>`;
    }
  }

  async function loadStaff() {
    const el = $("staff-list");
    el.innerHTML = `<div class="muted-text">Loading...</div>`;
    try {
      const res = await API.call("listStaff", { staffToken: getStaffToken() });
      if (handleAuthError(res)) return;
      if (!res.ok) return;
      renderStaffList(res.staff);
    } catch (e) {
      el.innerHTML = `<div class="muted-text" style="color:#b91c1c;">Network error.</div>`;
    }
  }

  function renderStaffList(list) {
    const el = $("staff-list");
    el.innerHTML = (list || []).map((s) => `
      <div class="tx-item">
        <div class="tx-main">
          <div class="tx-title">${U.escapeHtml(s.name)} <span class="badge${s.role === "admin" ? " gold" : ""}">${U.escapeHtml(s.role)}</span></div>
          <div class="tx-meta">${U.escapeHtml(s.staffId)} · ${s.active ? "Active" : "Disabled"}</div>
        </div>
        ${s.staffId !== staffUser?.staffId ? `
          <button type="button" class="btn ${s.active ? "btn-danger" : "btn-secondary"} btn-sm"
            data-toggle-id="${U.escapeHtml(s.staffId)}"
            data-toggle-name="${U.escapeHtml(s.name)}"
            data-toggle-role="${U.escapeHtml(s.role)}"
            data-toggle-active="${s.active ? "1" : "0"}">
            ${s.active ? "Disable" : "Enable"}
          </button>` : `<span class="badge green">You</span>`}
      </div>
    `).join("");
    el.querySelectorAll("[data-toggle-id]").forEach((b) => {
      b.addEventListener("click", async () => {
        const res = await API.call("saveStaff", {
          staffToken: getStaffToken(),
          staffId: b.getAttribute("data-toggle-id"),
          name: b.getAttribute("data-toggle-name"),
          role: b.getAttribute("data-toggle-role"),
          active: b.getAttribute("data-toggle-active") !== "1",
        });
        if (res.ok) { renderStaffList(res.staff); U.showToast("Updated.", "ok"); }
        else U.showToast(res.error || "Update failed.", "err");
      });
    });
  }

  function bindEvents() {
    if (API.isDemo) $("demo-banner").classList.remove("hidden");

    $("form-staff-login").addEventListener("submit", async (e) => {
      e.preventDefault();
      const pin = $("staff-pin").value.trim();
      const btn = $("btn-staff-login");
      btn.disabled = true;
      btn.textContent = "Checking...";
      try {
        const res = await API.call("staffLogin", { pin });
        if (!res.ok) { U.showToast(res.error || "Incorrect PIN.", "err"); return; }
        U.safeStorage(STAFF_TOKEN_KEY, res.staffToken);
        setSignedIn(res.staff, res.summary, res.recent);
        U.showToast(`Welcome, ${res.staff.name}!`, "ok");
      } catch (err) {
        U.showToast(err.message || "Network error.", "err");
      } finally {
        btn.disabled = false;
        btn.textContent = "Unlock Scanner";
      }
    });

    $("btn-staff-logout").addEventListener("click", () => {
      setSignedOut();
      U.showToast("Scanner locked.");
    });

    // Tabs
    document.querySelectorAll("[data-stab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-stab");
        document.querySelectorAll("[data-stab]").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === "stab-" + id));
        if (id !== "scan") stopCamera();
        if (id === "feedback") loadFeedback();
        if (id === "admin") loadStaff();
      });
    });

    $("btn-cam-start").addEventListener("click", startCamera);
    $("btn-cam-stop").addEventListener("click", stopCamera);

    $("form-lookup").addEventListener("submit", (e) => {
      e.preventDefault();
      doLookup($("lookup-q").value);
    });

    document.querySelectorAll(".load-chip").forEach((chip) => {
      chip.addEventListener("click", () => setLoadCount(chip.getAttribute("data-cnt")));
    });
    $("stamp-custom").addEventListener("input", (e) => setLoadCount(e.target.value));

    $("btn-add-stamps").addEventListener("click", handleAddStamps);
    $("btn-redeem").addEventListener("click", handleRedeem);
    $("btn-clear-sel").addEventListener("click", () => {
      selectCustomer(null);
      $("lookup-q").value = "";
      $("search-results").innerHTML = "";
    });

    $("btn-refresh-dash").addEventListener("click", refreshDashboard);
    $("btn-load-inactive").addEventListener("click", loadInactive);
    $("btn-load-feedback").addEventListener("click", loadFeedback);
    $("btn-load-staff").addEventListener("click", loadStaff);

    $("form-reset-pin").addEventListener("submit", async (e) => {
      e.preventDefault();
      const customerId = $("rp-cid").value.trim().toUpperCase();
      const newPin = $("rp-pin").value.trim();
      const res = await API.call("resetCustomerPin", { staffToken: getStaffToken(), customerId, newPin });
      if (handleAuthError(res)) return;
      if (!res.ok) { U.showToast(res.error || "Reset failed.", "err"); return; }
      U.showToast(`PIN reset for ${res.name} (${res.customerId}).`, "ok");
      $("rp-cid").value = "";
      $("rp-pin").value = "";
    });

    $("form-add-staff").addEventListener("submit", async (e) => {
      e.preventDefault();
      const res = await API.call("saveStaff", {
        staffToken: getStaffToken(),
        name: $("ns-name").value.trim(),
        pin: $("ns-pin").value.trim(),
        role: $("ns-role").value,
      });
      if (handleAuthError(res)) return;
      if (!res.ok) { U.showToast(res.error || "Could not add account.", "err"); return; }
      renderStaffList(res.staff);
      $("ns-name").value = "";
      $("ns-pin").value = "";
      U.showToast("Staff account added.", "ok");
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const shopName = (cfg.shop && cfg.shop.name) || "Wash and Carry";
    const promoTitle = (cfg.promo && cfg.promo.title) || "10+1 Loyalty";
    if ($("staff-subtitle")) $("staff-subtitle").textContent = `${shopName} · ${promoTitle}`;
    document.title = `${shopName} — Staff Scanner`;
    bindEvents();
    if (getStaffToken()) refreshDashboard();
  });
})();
