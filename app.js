/**
 * Wash and Carry — Customer QR Hub (index.html)
 */
(function () {
  const cfg = window.WC_CONFIG || {};
  const API = window.WC_API;
  const U = window.WC_UTILS;
  const TOKEN_KEY = "wc_cust_token_v1";
  const CACHE_KEY = "wc_cust_cache_v1";
  const STAMPS_REQ = (cfg.promo && cfg.promo.stampsRequired) || 10;

  let currentCustomer = null;
  let currentHistory = [];
  let selectedRating = 0;

  function $(id) { return document.getElementById(id); }

  function initHeader() {
    const shopName = (cfg.shop && cfg.shop.name) || "Wash and Carry";
    const shopTagline = (cfg.shop && cfg.shop.tagline) || "Self-service Laundry Shop";
    const promoTitle = (cfg.promo && cfg.promo.title) || "10+1 Loyalty Card";
    $("shop-name").textContent = shopName;
    $("shop-tagline").textContent = shopTagline;
    if ($("footer-shop-name")) $("footer-shop-name").textContent = shopName;
    if ($("footer-shop-tagline")) $("footer-shop-tagline").textContent = shopTagline;
    document.title = `${shopName} — ${promoTitle}`;
    const status = U.getOpenStatus();
    $("status-dot").classList.toggle("closed", !status.open);
    $("status-text").textContent = status.label;

    if (API.isDemo) {
      $("demo-banner").classList.remove("hidden");
    }
  }

  function initTabs() {
    const navBtns = document.querySelectorAll(".nav-btn[data-tab]");
    const panels = document.querySelectorAll(".tab-panel");
    navBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const t = btn.getAttribute("data-tab");
        navBtns.forEach((b) => b.classList.toggle("active", b === btn));
        panels.forEach((p) => p.classList.toggle("active", p.id === "tab-" + t));
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    // Auth toggle (Sign Up vs Log In)
    document.querySelectorAll("[data-auth]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-auth]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const mode = btn.getAttribute("data-auth");
        $("form-signup").classList.toggle("hidden", mode !== "signup");
        $("form-login").classList.toggle("hidden", mode !== "login");
      });
    });
  }

  function renderStampSlots(stamps) {
    const filled = stamps % STAMPS_REQ;
    const hasFree = stamps >= STAMPS_REQ;
    const shownFilled = hasFree && filled === 0 ? STAMPS_REQ : filled;
    const dropSvg = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`;
    const starSvg = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;

    let html = "";
    for (let i = 1; i <= STAMPS_REQ; i++) {
      const isFilled = i <= shownFilled;
      const isBonus = i === STAMPS_REQ;
      html += `<div class="stamp-slot${isFilled ? " filled" : ""}${isBonus ? " bonus" : ""}" aria-label="Stamp ${i} ${isFilled ? "earned" : "empty"}">
        ${isFilled ? (isBonus ? starSvg : dropSvg) : `<span>${i}</span>`}
      </div>`;
    }
    $("stamp-grid").innerHTML = html;

    const pct = hasFree && filled === 0 ? 100 : Math.min(100, Math.round((filled / STAMPS_REQ) * 100));
    $("progress-fill").style.width = pct + "%";
  }

  function renderHistory(history) {
    const el = $("cust-history");
    if (!history || !history.length) {
      el.innerHTML = `<div class="muted-text" style="text-align:center;padding:10px 0;">No stamps yet. Show your QR code at the counter after paying!</div>`;
      return;
    }
    el.innerHTML = history.map((tx) => {
      const isRev = tx.status === "REVERSED";
      const isPos = Number(tx.deltaStamps) > 0;
      const title =
        tx.action === "STAMP" ? `${Math.abs(tx.deltaStamps)} Load${Math.abs(tx.deltaStamps) > 1 ? "s" : ""} Stamped` :
        tx.action === "REDEEM" ? "Free Wash Redeemed" :
        "Adjustment (Undo)";
      const sign = isPos ? "+" : "";
      return `<div class="tx-item${isRev ? " reversed" : ""}">
        <div class="tx-main">
          <div class="tx-title">${U.escapeHtml(title)}${isRev ? " (Undone)" : ""}</div>
          <div class="tx-meta">${U.escapeHtml(U.fmtDate(tx.timestamp))}${tx.note ? " · " + U.escapeHtml(tx.note) : ""}</div>
        </div>
        <div class="tx-delta ${isPos ? "pos" : "neg"}">${sign}${Number(tx.deltaStamps)}</div>
      </div>`;
    }).join("");
  }

  function showCard(customer, history, cachedOnly) {
    currentCustomer = customer;
    currentHistory = history || [];
    $("auth-card").classList.add("hidden");
    $("card-view").classList.remove("hidden");

    $("cust-name").textContent = customer.name;
    $("cust-id").textContent = customer.customerId;
    const req = customer.stampsToRedeem || STAMPS_REQ;
    const freeCount = Math.floor(customer.stamps / req);
    const mod = customer.stamps % req;

    $("stamp-big").textContent = `${freeCount > 0 && mod === 0 ? req : mod}/${req}`;
    $("stamp-lbl").textContent = freeCount > 0 ? `${freeCount} FREE READY` : `${req - mod} TO GO`;

    if (freeCount > 0) {
      $("reward-banner").classList.remove("hidden");
      $("reward-banner-text").textContent =
        `You have ${freeCount} Free Wash Load${freeCount > 1 ? "s" : ""} ready! Show your QR to our attendant to redeem.`;
    } else {
      $("reward-banner").classList.add("hidden");
    }

    renderStampSlots(customer.stamps);

    const qrPayload = "WC1:" + customer.customerId;
    U.renderQrSvg($("cust-qr"), qrPayload, { cellSize: 7, margin: 2, level: "M" });
    $("cust-qr-text").textContent = customer.customerId;

    $("cust-meta-line").textContent =
      `Lifetime loads: ${customer.lifetimeStamps || 0} · Redeemed: ${customer.totalRedeemed || 0}${cachedOnly ? " · Offline cache" : ""}`;

    renderHistory(currentHistory);

    // Pre-fill feedback name/mobile for convenience
    if ($("fb-name") && !$("fb-name").value) $("fb-name").value = customer.name;
    if ($("fb-mobile") && !$("fb-mobile").value) $("fb-mobile").value = customer.mobile;
  }

  function showAuth() {
    currentCustomer = null;
    currentHistory = [];
    $("card-view").classList.add("hidden");
    $("auth-card").classList.remove("hidden");
  }

  async function refreshCard(silent) {
    const token = U.safeStorage(TOKEN_KEY);
    if (!token) { showAuth(); return; }
    try {
      const res = await API.call("getCard", { token });
      if (!res.ok) {
        if (res.code === "AUTH") {
          U.safeStorage(TOKEN_KEY, null);
          U.safeStorage(CACHE_KEY, null);
          showAuth();
        }
        if (!silent) U.showToast(res.error || "Could not refresh card.", "err");
        return;
      }
      U.safeStorage(CACHE_KEY, JSON.stringify({ customer: res.customer, history: res.history }));
      showCard(res.customer, res.history, false);
      if (!silent) U.showToast("Card updated!", "ok");
    } catch (e) {
      if (!silent) U.showToast("Offline — showing saved card.", "");
    }
  }

  function bindAuthForms() {
    $("form-signup").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("btn-signup");
      const name = $("su-name").value.trim();
      const mobile = $("su-mobile").value.trim();
      const pin = $("su-pin").value.trim();
      const birthday = $("su-bday").value.trim();
      btn.disabled = true;
      btn.textContent = "Creating card...";
      try {
        const res = await API.call("register", { name, mobile, pin, birthday });
        if (!res.ok) {
          U.showToast(res.error || "Sign up failed.", "err");
          return;
        }
        U.safeStorage(TOKEN_KEY, res.token);
        U.safeStorage(CACHE_KEY, JSON.stringify({ customer: res.customer, history: res.history }));
        showCard(res.customer, res.history, false);
        U.showToast("Welcome! Your 10+1 card is ready.", "ok");
      } catch (err) {
        U.showToast(err.message || "Network error.", "err");
      } finally {
        btn.disabled = false;
        btn.textContent = "Create My 10+1 Card";
      }
    });

    $("form-login").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("btn-login");
      const mobile = $("li-mobile").value.trim();
      const pin = $("li-pin").value.trim();
      btn.disabled = true;
      btn.textContent = "Checking...";
      try {
        const res = await API.call("login", { mobile, pin });
        if (!res.ok) {
          U.showToast(res.error || "Login failed.", "err");
          return;
        }
        U.safeStorage(TOKEN_KEY, res.token);
        U.safeStorage(CACHE_KEY, JSON.stringify({ customer: res.customer, history: res.history }));
        showCard(res.customer, res.history, false);
        U.showToast("Welcome back, " + res.customer.name + "!", "ok");
      } catch (err) {
        U.showToast(err.message || "Network error.", "err");
      } finally {
        btn.disabled = false;
        btn.textContent = "Open My Card";
      }
    });

    $("btn-refresh").addEventListener("click", () => refreshCard(false));
    $("btn-logout").addEventListener("click", () => {
      if (!confirm("Log out of your card on this phone?")) return;
      U.safeStorage(TOKEN_KEY, null);
      U.safeStorage(CACHE_KEY, null);
      showAuth();
      U.showToast("Logged out.");
    });
  }

  function renderRatesAndInfo() {
    // Rates
    const groups = cfg.rates || [];
    $("rates-list").innerHTML = groups.map((g) => `
      <div class="rate-group-title">${U.escapeHtml(g.category)}</div>
      ${g.items.map((it) => `
        <div class="rate-row">
          <div>
            <div class="rate-name">${U.escapeHtml(it.name)}</div>
            ${it.detail ? `<div class="rate-detail">${U.escapeHtml(it.detail)}</div>` : ""}
          </div>
          <div class="rate-price">${U.escapeHtml(it.price)}</div>
        </div>
      `).join("")}
    `).join("");
    if (cfg.isSampleRates) {
      $("rates-sample-note").classList.remove("hidden");
    }

    // Promo rules
    const rules = (cfg.promo && cfg.promo.rules) || [];
    $("promo-rules").innerHTML = rules.map((r) => `<li>${U.escapeHtml(r)}</li>`).join("");

    // Hours
    const status = U.getOpenStatus();
    const hours = (cfg.shop && cfg.shop.hours) || [];
    const fmt = status.fmt12 || ((t) => t);
    $("hours-list").innerHTML = hours.map((h) => `
      <div class="hours-row${h.day === status.todayDay ? " today" : ""}">
        <span>${U.escapeHtml(h.label)}${h.day === status.todayDay ? " (Today)" : ""}</span>
        <span>${h.closed ? "Closed" : `${fmt(h.open)} – ${fmt(h.close)}`}</span>
      </div>
    `).join("");
    if (cfg.shop && cfg.shop.hoursNote) {
      $("hours-note").textContent = cfg.shop.hoursNote;
    }
    if (cfg.shop && cfg.shop.address) {
      $("shop-address").textContent = cfg.shop.address;
      $("shop-address").classList.remove("hidden");
    }

    // Wi-Fi card
    const wifi = cfg.wifi || {};
    if (wifi.ssid) {
      $("wifi-card").classList.remove("hidden");
      $("wifi-ssid").textContent = wifi.ssid;
      if (wifi.password) {
        $("wifi-pass-row").classList.remove("hidden");
        $("wifi-pass").textContent = wifi.password;
        $("btn-copy-wifi").addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(wifi.password);
            U.showToast("Wi-Fi password copied!", "ok");
          } catch (e) {
            U.showToast("Password: " + wifi.password, "");
          }
        });
      }
      const esc = (s) => String(s || "").replace(/([\\;,:"])/g, "\\$1");
      const enc = wifi.encryption || (wifi.password ? "WPA" : "nopass");
      const wifiPayload = `WIFI:T:${enc};S:${esc(wifi.ssid)};P:${esc(wifi.password || "")};;`;
      U.renderQrSvg($("wifi-qr"), wifiPayload, { cellSize: 4, margin: 2, level: "M" });
    }

    // Links grid (hide empty ones)
    const links = cfg.links || {};
    const btns = [];
    if (links.phone) {
      btns.push(`<a class="btn btn-secondary btn-sm" style="width:100%;" href="tel:${U.escapeHtml(links.phone)}">📞 Call Shop</a>`);
    }
    if (links.whatsapp) {
      const wa = String(links.whatsapp).replace(/\D/g, "");
      btns.push(`<a class="btn btn-secondary btn-sm" style="width:100%;" href="https://wa.me/${wa}" target="_blank" rel="noopener">💬 WhatsApp</a>`);
    }
    if (links.messengerUrl) {
      btns.push(`<a class="btn btn-secondary btn-sm" style="width:100%;" href="${U.escapeHtml(links.messengerUrl)}" target="_blank" rel="noopener">✉️ Messenger</a>`);
    }
    if (links.facebookUrl) {
      btns.push(`<a class="btn btn-secondary btn-sm" style="width:100%;" href="${U.escapeHtml(links.facebookUrl)}" target="_blank" rel="noopener">👍 Facebook</a>`);
    }
    if (links.mapsUrl) {
      btns.push(`<a class="btn btn-primary btn-sm" style="width:100%;" href="${U.escapeHtml(links.mapsUrl)}" target="_blank" rel="noopener">📍 Directions</a>`);
    }
    if (btns.length) {
      $("contact-card").classList.remove("hidden");
      $("link-grid").innerHTML = btns.join("");
    } else if (cfg.shop && cfg.shop.address) {
      $("contact-card").classList.remove("hidden");
    }

    // Google Review shortcut inside Feedback Card
    if (links.googleReviewUrl) {
      $("btn-google-review").href = links.googleReviewUrl;
    }
  }

  function bindFeedback() {
    const stars = document.querySelectorAll(".star-btn");
    const reviewUrl = (cfg.links && cfg.links.googleReviewUrl) || "";
    stars.forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedRating = Number(btn.getAttribute("data-star"));
        stars.forEach((s) => s.classList.toggle("lit", Number(s.getAttribute("data-star")) <= selectedRating));
        if (selectedRating >= 4 && reviewUrl) {
          $("fb-google-cta").classList.remove("hidden");
          $("fb-form").classList.add("hidden");
        } else {
          $("fb-google-cta").classList.add("hidden");
          $("fb-form").classList.remove("hidden");
        }
      });
    });

    $("btn-switch-private").addEventListener("click", () => {
      $("fb-google-cta").classList.add("hidden");
      $("fb-form").classList.remove("hidden");
    });

    $("fb-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!selectedRating) { U.showToast("Tap a star rating first.", "err"); return; }
      const message = $("fb-msg").value.trim();
      if (message.length < 3) { U.showToast("Please write a short note.", "err"); return; }
      const btn = $("btn-fb-send");
      btn.disabled = true;
      btn.textContent = "Sending...";
      try {
        const res = await API.call("submitFeedback", {
          rating: selectedRating,
          name: $("fb-name").value.trim(),
          mobile: $("fb-mobile").value.trim(),
          message,
        });
        if (!res.ok) { U.showToast(res.error || "Failed to send.", "err"); return; }
        $("fb-msg").value = "";
        $("fb-form").classList.add("hidden");
        $("fb-thanks").classList.remove("hidden");
        U.showToast("Thank you for your feedback!", "ok");
      } catch (err) {
        U.showToast("Offline — please try again.", "err");
      } finally {
        btn.disabled = false;
        btn.textContent = "Send Private Note";
      }
    });
  }

  function boot() {
    initHeader();
    initTabs();
    bindAuthForms();
    renderRatesAndInfo();
    bindFeedback();
    if (window.WC_GAMES) window.WC_GAMES.initGames("games-root");

    // Show cached card immediately for fast mobile load, then refresh live
    const cached = U.safeStorage(CACHE_KEY);
    const token = U.safeStorage(TOKEN_KEY);
    if (token && cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed && parsed.customer) showCard(parsed.customer, parsed.history, true);
      } catch (e) {}
    }
    if (token) refreshCard(true);
    else showAuth();
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
