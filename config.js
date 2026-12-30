/**
 * Wash and Carry — Single Config File
 * Edit this file to update your Google Apps Script URL, prices, hours, Wi-Fi, and links.
 * Leave optional contact/link fields empty ("") to automatically hide them on the page.
 */
window.WC_CONFIG = {
  // Paste your deployed Google Apps Script Web App URL (ends with /exec).
  // Leave blank ("") to run in local browser Preview Mode with sample data.
  API_URL: "https://script.google.com/macros/s/AKfycbyzmYl6mabfB7A3wvhYdu5t3PohzVRzhtA5R2kXfHIpnqNLKwg62mLtzHWo86_ldy8IFg/exec",

  shop: {
    name: "Wash and Carry",
    tagline: "Self-service Laundry Shop",
    address: "",               // e.g. "Purok 2, General Luna, Surigao del Norte"
    cityTimezone: "Asia/Manila",
    // Operating hours in 24-hour format ("HH:MM") for live Open / Closed badge.
    // Set closed: true for any day the shop is closed.
    hours: [
      { day: 0, label: "Sunday",    open: "07:00", close: "21:00", closed: false },
      { day: 1, label: "Monday",    open: "07:00", close: "21:00", closed: false },
      { day: 2, label: "Tuesday",   open: "07:00", close: "21:00", closed: false },
      { day: 3, label: "Wednesday", open: "07:00", close: "21:00", closed: false },
      { day: 4, label: "Thursday",  open: "07:00", close: "21:00", closed: false },
      { day: 5, label: "Friday",    open: "07:00", close: "21:00", closed: false },
      { day: 6, label: "Saturday",  open: "07:00", close: "21:00", closed: false },
    ],
    hoursNote: "Last wash load accepted 1 hour before closing.",
  },

  promo: {
    title: "10 + 1 Loyalty Card",
    stampsRequired: 10,        // Must match STAMPS_TO_REDEEM in Code.gs
    rewardLabel: "1 Free Wash Load",
    rules: [
      "Earn 1 stamp for every paid wash load.",
      "Show your personal QR code to our attendant upon payment so we can stamp your card.",
      "Collect 10 stamps to unlock 1 free wash load (leftover stamps carry over).",
      "No app download needed — bookmark this page or tap Add to Home Screen.",
      "Rewards have no cash value and cannot be combined with other promos unless posted.",
    ],
  },

  // Set isSampleRates to false once you update these with your actual prices.
  isSampleRates: true,
  rates: [
    { category: "Self-Service Loads", items: [
      { name: "Wash (up to 8 kg)",  detail: "Approx. 30–35 mins", price: "₱70" },
      { name: "Dry (up to 8 kg)",   detail: "Approx. 40 mins",    price: "₱75" },
      { name: "Wash + Dry Combo",   detail: "Self-service, 8 kg", price: "₱145" },
    ]},
    { category: "Add-Ons (at Counter)", items: [
      { name: "Liquid Detergent",   detail: "Per sachet",         price: "₱15" },
      { name: "Fabric Conditioner", detail: "Per sachet",         price: "₱10" },
      { name: "Plastic Laundry Bag",detail: "Large",              price: "₱10" },
    ]},
  ],

  // Leave ssid empty ("") to hide the Wi-Fi card.
  wifi: {
    ssid: "",
    password: "",
    encryption: "WPA",         // "WPA", "WEP", or "nopass"
  },

  // Leave any URL/number blank ("") to automatically hide its button.
  links: {
    phone: "",                 // e.g. "09171234567"
    whatsapp: "",              // digits with country code, e.g. "639171234567"
    messengerUrl: "",          // e.g. "https://m.me/yourpage"
    facebookUrl: "",           // e.g. "https://facebook.com/yourpage"
    mapsUrl: "",               // Google Maps share link
    googleReviewUrl: "",       // Direct Google "Write a review" link
  },

  // Message template used by Admin's free 14-day inactive SMS launcher (uses your own phone SIM).
  smsNudge: {
    inactiveDays: 14,
    template: "Hi {name}! Laundry day na ba? {remaining} stamp{s} na lang, may {reward} ka na sa {shop}! See you soon.",
  },
};
