/**
 * Wash and Carry — Single Config File (v6)
 * Paste your deployed Google Apps Script Web App /exec URL into API_URL.
 */
window.WC_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbyfbLvLCYLdLczF-PGBUQIC9YZd2ylYdnhKd-GqZjHOQm_rSDepAhwLc67JBLpLUhPX/exec", // e.g. "https://script.google.com/macros/s/AKfycb.../exec"

  // Feature flags
  ENABLE_POS: true,
  ENABLE_DROPOFF: true,

  // Branding
  SHOP_NAME: "Wash and Carry",
  SHOP_TAGLINE: "Self-service Laundry Shop",
  CURRENCY: "₱",
  PRIMARY_COLOR: "#1048a2",
  PRIMARY_DARK: "#0b3578",

  // Default Loyalty Settings (automatically synced with Google Sheets Settings tab)
  LOYALTY_MODE: "CLASSIC", // "CLASSIC" | "MILESTONE" | "MENU"
  STAMPS_REQUIRED: 10,
  REWARD_LABEL: "Free 1 Wash Load",
};
