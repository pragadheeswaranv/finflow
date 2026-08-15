const app = document.querySelector("#app");
const SESSION_STORAGE_KEY = "finflow_session_token";
const WORKSPACE_CACHE_PREFIX = "finflow_workspace_cache_v1";
const runtimeConfig = window.__FINFLOW_CONFIG__ && typeof window.__FINFLOW_CONFIG__ === "object" ? window.__FINFLOW_CONFIG__ : {};
const API_ORIGIN = String(runtimeConfig.apiOrigin || "").trim().replace(/\/+$/, "");
let controlsSaveTimer = null;
let restoringWorkspace = false;
const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });

const state = {
  authMode: "login",
  authMessage: "",
  authMessageType: "error",
  user: null,
  invoices: [],
  clients: [],
  suppliers: [],
  summary: null,
  backendStatus: null,
  view: "dashboard",
  drawer: null,
  theme: ["light", "dark"].includes(localStorage.getItem("finflow_theme")) ? localStorage.getItem("finflow_theme") : "light",
  printReportInvoices: null,
  printReportColumns: null,
  printReportTitle: "",
  printClientDetails: null,
  printSupplierDetails: null,
  paymentLetter: null,
  gmailIntegration: { available: false, connected: false, email: "" },
  googleAccounts: [],
  authGoogleOpen: false,
  authRecoveryOpen: false,
  sidebarCollapsed: localStorage.getItem("finflow_sidebar_collapsed") === "true",
  controls: {
    invoices: { search: "", filter: "all", sort: "issued-desc" },
    outstanding: { search: "", filter: "all", sort: "due-asc", fromDate: "", toDate: "" },
    clients: { search: "", filter: "all", sort: "name-asc" },
    suppliers: { search: "", filter: "all", sort: "name-asc" },
    payments: { search: "", filter: "all", sort: "paid-desc", fromDate: "", toDate: "" },
  },
};

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const getSessionToken = () => localStorage.getItem(SESSION_STORAGE_KEY) || "";
const setSessionToken = (token) => {
  if (token) localStorage.setItem(SESSION_STORAGE_KEY, token);
  else localStorage.removeItem(SESSION_STORAGE_KEY);
};
const getWorkspaceCacheKey = () => (state.user ? `${WORKSPACE_CACHE_PREFIX}:${state.user.id}` : "");
const hasWorkspaceData = (workspace) =>
  Boolean(
    (Array.isArray(workspace?.invoices) && workspace.invoices.length) ||
      (Array.isArray(workspace?.clients) && workspace.clients.length) ||
      (Array.isArray(workspace?.suppliers) && workspace.suppliers.length)
  );
const readWorkspaceCache = () => {
  try {
    const key = getWorkspaceCacheKey();
    if (!key) return null;
    const cached = JSON.parse(localStorage.getItem(key) || "null");
    if (!cached || typeof cached !== "object") return null;
    return cached;
  } catch {
    return null;
  }
};
const writeWorkspaceCache = () => {
  const key = getWorkspaceCacheKey();
  if (!key || !state.user) return;
  const snapshot = {
    userId: state.user.id,
    savedAt: new Date().toISOString(),
    invoices: state.invoices,
    clients: state.clients,
    suppliers: state.suppliers,
  };
  localStorage.setItem(key, JSON.stringify(snapshot));
};

function buildApiUrl(url) {
  const raw = String(url || "");
  if (/^https?:\/\//i.test(raw)) return raw;
  return API_ORIGIN && raw.startsWith("/") ? `${API_ORIGIN}${raw}` : raw;
}

function buildLocalApiUrl(url) {
  const raw = String(url || "");
  if (!raw.startsWith("/")) return raw;
  return raw;
}

function isAuthApiUrl(url) {
  try {
    return new URL(buildApiUrl(url), window.location.origin).pathname.startsWith("/api/auth/");
  } catch {
    return String(url || "").includes("/api/auth/");
  }
}

function canUseLocalApiFallback(url, crossOrigin) {
  if (!crossOrigin || !String(url || "").startsWith("/api/")) return false;
  const host = String(window.location.hostname || "").toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || window.location.protocol === "file:";
}

function shouldRetryLocally(response, payload, url, crossOrigin) {
  if (!canUseLocalApiFallback(url, crossOrigin)) return false;
  if (!response) return true;
  if (response.status >= 500) return true;
  const errorMessage = String(payload?.error || "");
  if (!errorMessage) return false;
  if (errorMessage === "Temporary connection issue. Please try signing in again.") return true;
  if (errorMessage === "Temporary connection issue. Please try again.") return true;
  return false;
}

const api = async (url, options = {}) => {
  const sessionToken = getSessionToken();
  const targetUrl = buildApiUrl(url);
  const localFallbackUrl = buildLocalApiUrl(url);
  const requestOrigin = (() => {
    try {
      return new URL(targetUrl, window.location.origin).origin;
    } catch {
      return window.location.origin;
    }
  })();
  const crossOrigin = requestOrigin !== window.location.origin;
  const requestInit = {
    credentials: crossOrigin ? "omit" : "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(sessionToken ? { "X-FinFlow-Session": sessionToken } : {}),
      ...(options.headers || {}),
    },
    ...options,
  };
  const fetchLocalFallback = async () => {
    const fallbackResponse = await fetch(localFallbackUrl, {
      ...requestInit,
      credentials: "same-origin",
    });
    const fallbackPayload = await fallbackResponse.json().catch(() => ({}));
    return { response: fallbackResponse, payload: fallbackPayload };
  };
  let response;
  let payload;
  try {
    response = await fetch(targetUrl, requestInit);
    payload = await response.json().catch(() => ({}));
  } catch (error) {
    if (shouldRetryLocally(null, null, url, crossOrigin)) {
      ({ response, payload } = await fetchLocalFallback());
    } else {
      throw error;
    }
  }
  if (shouldRetryLocally(response, payload, url, crossOrigin)) {
    ({ response, payload } = await fetchLocalFallback());
  }
  if (payload.sessionToken) setSessionToken(payload.sessionToken);
  if (response.status === 401 && !isAuthApiUrl(url)) {
    setSessionToken("");
    state.user = null;
  }
  if (!response.ok) throw new Error(payload.error || "Request failed.");
  return payload;
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const formatDate = (value) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));

const statusText = (status) => (status === "partial" ? "part paid" : status);

function getControls(view = state.view) {
  return state.controls[view] || { search: "", filter: "all", sort: "name-asc", fromDate: "", toDate: "" };
}

function updateControls(view, patch) {
  state.controls[view] = { ...getControls(view), ...patch };
  if (controlsSaveTimer) window.clearTimeout(controlsSaveTimer);
  controlsSaveTimer = window.setTimeout(() => {
    void saveUserPreferences({ controls: state.controls }).catch(() => {
      toast("Could not save section preferences.");
    });
  }, 350);
}

const applyTheme = () => {
  document.body.dataset.theme = state.theme;
};

function syncPreferenceStateFromUser() {
  if (!state.user) return;
  state.theme = ["light", "dark"].includes(state.user.theme) ? state.user.theme : state.theme;
  state.sidebarCollapsed = Boolean(state.user.sidebarCollapsed);
  if (Array.isArray(state.user.printColumns) && state.user.printColumns.length) {
    state.printReportColumns = state.user.printColumns;
    storePrintColumns(state.user.printColumns);
  }
  if (state.user.controls && typeof state.user.controls === "object") {
    state.controls = {
      ...state.controls,
      ...state.user.controls,
    };
  }
  localStorage.setItem("finflow_theme", state.theme);
  localStorage.setItem("finflow_sidebar_collapsed", String(state.sidebarCollapsed));
}

async function saveUserPreferences(patch) {
  if (!state.user) return;
  const { user } = await api("/api/auth/preferences", {
    method: "POST",
    body: JSON.stringify(patch),
  });
  state.user = user;
  syncPreferenceStateFromUser();
}

const clientName = (invoice) => invoice.clientName;
const supplierForInvoice = (invoice) => state.suppliers.find((supplier) => supplier.name === invoice.supplierName);
const outstandingSupplierLabel = (invoice) => {
  const supplier = supplierForInvoice(invoice);
  return supplier?.tagName || invoice.supplierName || "-";
};
const PRINT_COLUMNS_STORAGE_KEY = "finflow_outstanding_print_columns";
const getStoredPrintColumns = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(PRINT_COLUMNS_STORAGE_KEY) || "null");
    if (!Array.isArray(parsed) || !parsed.length) return PRINTABLE_OUTSTANDING_COLUMNS.map((column) => column.key);
    const validKeys = new Set(PRINTABLE_OUTSTANDING_COLUMNS.map((column) => column.key));
    const filtered = parsed.filter((key) => validKeys.has(key));
    return filtered.length ? filtered : PRINTABLE_OUTSTANDING_COLUMNS.map((column) => column.key);
  } catch {
    return PRINTABLE_OUTSTANDING_COLUMNS.map((column) => column.key);
  }
};
const storePrintColumns = (columns) => {
  localStorage.setItem(PRINT_COLUMNS_STORAGE_KEY, JSON.stringify(columns));
};
const setSidebarCollapsed = (collapsed) => {
  state.sidebarCollapsed = collapsed;
  localStorage.setItem("finflow_sidebar_collapsed", String(collapsed));
};
const clientOutstandingTotal = (name) =>
  state.invoices
    .filter((invoice) => clientName(invoice) === name && invoice.balance > 0)
    .reduce((sum, invoice) => sum + invoice.balance, 0);
const PRINTABLE_OUTSTANDING_COLUMNS = [
  { key: "clientName", label: "Client name", render: (invoice) => escapeHtml(clientName(invoice)) },
  { key: "shippedBy", label: "Shipped by", render: (invoice) => escapeHtml(invoice.shippedBy || "-") },
  { key: "supplierName", label: "Factory", render: (invoice) => escapeHtml(outstandingSupplierLabel(invoice)) },
  { key: "invoiceNo", label: "Invoice", render: (invoice) => escapeHtml(invoice.invoiceNo) },
  { key: "issueDate", label: "Invoice date", render: (invoice) => formatDate(invoice.issueDate) },
  { key: "dueDate", label: "Due", render: (invoice) => formatDate(invoice.dueDate) },
  { key: "status", label: "Status", render: (invoice) => statusText(invoice.status) },
  { key: "amount", label: "Amount", render: (invoice) => money.format(invoice.amount) },
  { key: "paid", label: "Paid", render: (invoice) => money.format(invoice.paid) },
  { key: "balance", label: "Outstanding", render: (invoice) => money.format(invoice.balance) },
  { key: "clientTotalBalance", label: "Total balance", render: (invoice) => money.format(clientOutstandingTotal(clientName(invoice))) },
];

const navSymbols = {
  dashboard: "&#9638;",
  invoices: "&#9776;",
  outstanding:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="13" cy="10" r="7"></circle><path d="M13 6v5l3 2"></path><circle cx="7.5" cy="15.5" r="4.5"></circle><path d="M7.5 12.8v5.4M5.8 14.2c.45-.6 2.95-.8 3.3.2.35 1-.9 1.15-1.7 1.25-.85.1-1.9.45-1.55 1.25.35.8 2.75.7 3.35.05"></path></svg>',
  clients:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"></circle><path d="M4 19c.45-3.35 2.15-5 5-5s4.55 1.65 5 5"></path><circle cx="16.5" cy="9" r="2.4"></circle><path d="M14.6 14.8c2.75.15 4.45 1.55 4.9 4.2"></path></svg>',
  suppliers:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5 12 5l8 5.5"></path><path d="M6 10v8h12v-8"></path><path d="M9 18v-4h6v4"></path></svg>',
  payments:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h12v14H6z"></path><path d="M9 9h6M9 13h6M9 17h4"></path></svg>',
  backend:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="4" rx="1"></rect><rect x="4" y="10" width="16" height="4" rx="1"></rect><rect x="4" y="15" width="16" height="4" rx="1"></rect><circle cx="8" cy="7" r="1"></circle><circle cx="8" cy="12" r="1"></circle><circle cx="8" cy="17" r="1"></circle></svg>',
  settings: "&#9881;",
};

const toast = (message) => {
  document.querySelector(".toast")?.remove();
  const node = document.createElement("div");
  node.className = "toast";
  node.textContent = message;
  document.body.appendChild(node);
  window.setTimeout(() => node.remove(), 3000);
};

const desktopPrint = window.finflowDesktop || null;

function runPrintJob() {
  renderApp();
  window.requestAnimationFrame(async () => {
    const title = getActivePrintTitle();
    const html = getActivePrintMarkup(true);
    if (desktopPrint?.openPrintPreview) {
      await desktopPrint.openPrintPreview({ title, html });
      clearPrintState();
      renderApp();
      return;
    }
    window.print();
  });
}

function clearPrintState() {
  state.printReportInvoices = null;
  state.printReportColumns = getStoredPrintColumns();
  state.printReportTitle = "";
  state.printClientDetails = null;
  state.printSupplierDetails = null;
  state.paymentLetter = null;
}

function findClientByName(name) {
  return state.clients.find((client) => String(client.name || "").trim().toLowerCase() === String(name || "").trim().toLowerCase()) || null;
}

function buildPaymentLetterState(payment, invoice) {
  return {
    clientName: payment.clientName,
    supplierName: payment.supplierName,
    invoiceNo: payment.invoiceNo,
    issueDate: invoice.issueDate,
    invoiceAmount: payment.invoiceAmount,
    paidAmount: payment.amount,
    totalPaid: payment.totalPaidAfterPayment,
    balanceRemaining: payment.balanceAfterPayment,
    status: payment.statusAfterPayment,
    paidAt: payment.paidAt,
    bankName: payment.bankName,
    debitAmount: payment.debitAmount,
    note: payment.note,
  };
}

function sanitizeDocumentName(value) {
  return String(value || "payment-letter")
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function buildPaymentLetterDocumentName(letter, extension = "html") {
  const parts = [letter?.clientName || "client", letter?.invoiceNo || "payment-letter", "payment-letter"];
  return `${sanitizeDocumentName(parts.join(" - "))}.${extension}`;
}

function buildStandaloneDocument(title, bodyMarkup) {
  return `<!doctype html>
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>${escapeHtml(title)}</title>
      <style>
        body { margin: 0; padding: 24px; background: #f3f5f4; font-family: Arial, sans-serif; color: #111; }
        .print-report { width: min(920px, 100%); margin: 0 auto; padding: 24px; background: #fff; }
        .print-report header { display: flex; justify-content: space-between; align-items: end; gap: 24px; margin-bottom: 18px; border-bottom: 2px solid #111; padding-bottom: 12px; }
        .print-report h1 { margin: 0; font-size: 24px; }
        .print-report p { margin: 0; color: #333; }
        .print-summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 18px; }
        .print-summary div, .payment-letter-note { border: 1px solid #999; padding: 10px; }
        .print-summary span, .print-summary strong, .payment-letter-note span, .payment-letter-note strong { display: block; }
        .print-summary span, .payment-letter-note span { color: #555; font-size: 11px; text-transform: uppercase; }
        .payment-letter-balance { margin-top: 28px; font-size: 14px; font-weight: 800; color: #111; }
        .payment-letter-balance strong { margin-left: 8px; font-size: 20px; }
        .payment-letter-note { margin-top: 18px; }
        .payment-letter-note strong { margin-top: 6px; font-size: 14px; }
        .print-report table { width: 100%; border-collapse: collapse; font-size: 12px; }
        .print-report th, .print-report td { border: 1px solid #999; padding: 8px; color: #111; }
        .print-report th { background: #f1f1f1; }
        .print-note { margin-top: 14px; color: #333; font-size: 12px; }
        .payment-letter-header-image { margin-bottom: 24px; }
        .payment-letter-header-image img { display: block; width: 100%; max-height: 180px; object-fit: contain; }
        .payment-letter-title { margin-bottom: 14px; }
      </style>
    </head>
    <body>${bodyMarkup}</body>
  </html>`;
}

function renderPaymentLetterDocumentMarkup(letter) {
  const originalLetter = state.paymentLetter;
  state.paymentLetter = letter;
  const markup = renderPaymentLetterReport(true).replace(/<div class="preview-actions no-print">[\s\S]*?<\/div>/, "");
  state.paymentLetter = originalLetter;
  return markup;
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function preparePaymentLetterDocument(letter) {
  const title = `FinFlow Payment Letter - ${letter.invoiceNo}`;
  const htmlMarkup = renderPaymentLetterDocumentMarkup(letter);
  if (desktopPrint?.savePaymentLetterDocument) {
    return desktopPrint.savePaymentLetterDocument({
      title,
      html: htmlMarkup,
      suggestedName: buildPaymentLetterDocumentName(letter, "pdf").replace(/\.pdf$/i, ""),
    });
  }
  const documentHtml = buildStandaloneDocument(title, htmlMarkup);
  downloadFile(buildPaymentLetterDocumentName(letter, "html"), documentHtml, "text/html;charset=utf-8");
  return { ok: true, path: buildPaymentLetterDocumentName(letter, "html") };
}

function isValidEmailAddress(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

function buildGoogleAccountChooserUrl(targetUrl) {
  return `https://accounts.google.com/AccountChooser?continue=${encodeURIComponent(targetUrl)}`;
}

async function connectGoogleMail() {
  const { authUrl } = await api("/api/integrations/gmail/start", {
    method: "POST",
    body: JSON.stringify({}),
  });
  const popup = window.open(authUrl, "_blank", "noopener,noreferrer,width=560,height=720");
  if (!popup) throw new Error("Allow popups to connect Google Mail.");
}

async function disconnectGoogleMail() {
  await api("/api/integrations/gmail/disconnect", {
    method: "POST",
    body: JSON.stringify({}),
  });
  state.gmailIntegration = { available: state.gmailIntegration.available, connected: false, email: "" };
  renderApp();
}

async function createGmailPaymentLetterDraft(letter) {
  return api("/api/integrations/gmail/payment-letter-draft", {
    method: "POST",
    body: JSON.stringify(letter),
  });
}

async function openGmailDraftWindow(openUrl) {
  if (desktopPrint?.openExternal) {
    await desktopPrint.openExternal(openUrl);
    return;
  }
  const popup = window.open(openUrl, "_blank", "noopener,noreferrer");
  if (!popup) throw new Error("Allow popups to open Gmail in a new tab.");
}

async function openPaymentLetterDraft(letter, recipient) {
  const toEmail = String(recipient || "").trim();
  if (!isValidEmailAddress(toEmail)) throw new Error("Enter a valid mail address.");
  const draft = await createGmailPaymentLetterDraft({
    ...letter,
    toEmail,
  });
  await openGmailDraftWindow(draft.openUrl || buildGoogleAccountChooserUrl("https://mail.google.com/mail/#drafts"));
  return draft;
}

function getActivePrintTitle() {
  if (state.paymentLetter) return "FinFlow Payment Letter";
  if (state.printClientDetails) return "FinFlow Client Details";
  if (state.printSupplierDetails) return "FinFlow Factory Details";
  if (state.printReportTitle) return state.printReportTitle;
  return "FinFlow Print";
}

function getActivePrintMarkup(preview = false) {
  if (state.printReportInvoices) return renderPrintReport(preview);
  if (state.printClientDetails) return renderClientPrintReport(preview);
  if (state.printSupplierDetails) return renderSupplierPrintReport(preview);
  if (state.paymentLetter) return renderPaymentLetterReport(preview);
  return "";
}

async function boot() {
  applyTheme();
  try {
    const { user } = await api("/api/auth/me");
    state.user = user;
    syncPreferenceStateFromUser();
    applyTheme();
    await refreshData();
  } catch {
    setSessionToken("");
    renderAuth();
  }
}

async function refreshData() {
  try {
    const [{ invoices }, { summary }, { clients }, { suppliers }, backendResponse, gmailResponse] = await Promise.all([
      api("/api/invoices"),
      api("/api/summary"),
      api("/api/clients"),
      api("/api/suppliers"),
      api("/api/backend/status"),
      api("/api/integrations/gmail/status"),
    ]);
    state.invoices = invoices;
    state.summary = summary;
    state.clients = clients;
    state.suppliers = suppliers;
    state.backendStatus = backendResponse.backend;
    state.gmailIntegration = gmailResponse;
    syncPreferenceStateFromUser();
    applyTheme();
    if (await maybeRestoreWorkspaceFromCache()) return;
    writeWorkspaceCache();
    renderApp();
  } catch (error) {
    if (error.message === "Please sign in first." || error.message === "Not signed in.") {
      setSessionToken("");
      state.user = null;
      renderAuth();
      return;
    }
    throw error;
  }
}

async function maybeRestoreWorkspaceFromCache() {
  if (restoringWorkspace || !state.user || !state.backendStatus) return false;
  if (hasWorkspaceData({ invoices: state.invoices, clients: state.clients, suppliers: state.suppliers })) return false;
  const cachedWorkspace = readWorkspaceCache();
  if (!cachedWorkspace || !hasWorkspaceData(cachedWorkspace)) return false;
  restoringWorkspace = true;
  try {
    await api("/api/workspace", {
      method: "POST",
      body: JSON.stringify({
        invoices: cachedWorkspace.invoices || [],
        clients: cachedWorkspace.clients || [],
        suppliers: cachedWorkspace.suppliers || [],
      }),
    });
    toast("Saved workspace restored.");
    await refreshData();
    return true;
  } finally {
    restoringWorkspace = false;
  }
}

function renderAuth() {
  const isSignup = state.authMode === "signup";
  app.innerHTML = `
    <section class="auth-page">
      <div class="auth-brand">
        <div class="brand-row"><img class="brand-logo" src="/finflow-logo.svg" alt="FinFlow logo" /><span>FinFlow</span></div>
        <div class="hero-orbit orbit-one"></div>
        <div class="hero-orbit orbit-two"></div>
        <div>
          <h1>Outstanding money, finally under control.</h1>
          <p>Track dues, record collections, and keep every client name balance visible from one calm finance workspace.</p>
        </div>
        <small>FinFlow payment operations</small>
      </div>
      <div class="auth-panel">
        <form class="auth-card" id="authForm" autocomplete="off">
          <div class="segmented" role="tablist" aria-label="Authentication mode">
            <button type="button" class="${!isSignup ? "active" : ""}" data-auth-mode="login">Login</button>
            <button type="button" class="${isSignup ? "active" : ""}" data-auth-mode="signup">Sign up</button>
          </div>
          <h2>${isSignup ? "Create your workspace" : "Welcome back"}</h2>
          <p>${isSignup ? "Start with a secure account and a clean ledger." : "Open your receivables command center."}</p>
          ${
            isSignup
              ? `
                <div class="field">
                  <label for="name">Full name</label>
                  <input id="name" name="name" autocomplete="name" required />
                </div>
                <div class="field">
                  <label for="businessName">Business name</label>
                  <input id="businessName" name="businessName" autocomplete="organization" required />
                </div>
                <div class="field">
                  <label for="signupEmail">Email ID</label>
                  <input id="signupEmail" name="email" type="email" autocomplete="email" />
                </div>
                <div class="field">
                  <label for="signupMobile">Mobile number</label>
                  <input id="signupMobile" name="mobile" inputmode="tel" autocomplete="tel" />
                </div>`
              : ""
          }
          ${
            !isSignup
              ? `
                <div class="field">
                  <label for="identifier">Email ID or phone number</label>
                  <input id="identifier" name="identifier" autocomplete="off" placeholder="Enter email ID or phone number" required />
                </div>`
              : ""
          }
          <div class="field">
            <label for="password">Password</label>
            <div class="password-field">
              <input id="password" name="password" type="password" autocomplete="off" value="${
                ""
              }" required minlength="8" />
              <button type="button" class="password-toggle" data-password-toggle="password" aria-label="Show password">Show</button>
            </div>
          </div>
          ${
            !isSignup
              ? `<button class="link-btn" id="forgotPasswordBtn" type="button">Forgot password?</button>`
              : ""
          }
          <button class="primary-btn" type="submit">
            <span class="icon">${isSignup ? "+" : ">"}</span>${isSignup ? "Create account" : "Enter FinFlow"}
          </button>
          ${
            !isSignup
              ? `<button class="secondary-btn auth-google-btn" id="googleLoginBtn" type="button"><span class="icon">G</span>Continue with Google</button>`
              : ""
          }
          <div class="public-links">
            <a href="/privacy.html" target="_blank" rel="noopener noreferrer">Privacy Policy</a>
            <a href="/terms.html" target="_blank" rel="noopener noreferrer">Terms</a>
            <a href="/google-verification.html" target="_blank" rel="noopener noreferrer">Google verification guide</a>
          </div>
          <div class="message ${state.authMessageType === "success" ? "success" : ""}" id="authMessage">${escapeHtml(state.authMessage)}</div>
        </form>
      </div>
    </section>
    ${state.authGoogleOpen ? renderGoogleChooser() : ""}
    ${state.authRecoveryOpen ? renderForgotPasswordDialog() : ""}
  `;

  document.querySelectorAll("[data-auth-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      state.authMode = button.dataset.authMode;
      state.authMessage = "";
      state.authMessageType = "error";
      renderAuth();
    });
  });

  document.querySelector("#authForm").addEventListener("submit", handleAuthSubmit);
  clearAuthInputs();
  bindPasswordToggles(app);
  document.querySelectorAll("#authForm input").forEach((input) => {
    input.addEventListener("input", () => {
      state.authMessage = "";
      state.authMessageType = "error";
      const authMessage = document.querySelector("#authMessage");
      if (authMessage) authMessage.textContent = "";
    });
  });
  document.querySelector("#forgotPasswordBtn")?.addEventListener("click", () => {
    state.authRecoveryOpen = true;
    renderAuth();
  });
  document.querySelector("#googleLoginBtn")?.addEventListener("click", openGoogleChooser);
  document.querySelector("#googleChooserClose")?.addEventListener("click", () => {
    state.authGoogleOpen = false;
    renderAuth();
  });
  document.querySelector("#forgotPasswordClose")?.addEventListener("click", () => {
    state.authRecoveryOpen = false;
    renderAuth();
  });
  document.querySelector("#forgotPasswordForm")?.addEventListener("submit", handleForgotPasswordSubmit);
  document.querySelector("#openGoogleAccounts")?.addEventListener("click", () => {
    window.open("https://accounts.google.com/AccountChooser", "_blank", "noopener");
  });
  document.querySelectorAll("[data-google-email]").forEach((button) => {
    button.addEventListener("click", () => handleGoogleLogin(button.dataset.googleEmail));
  });
}

function clearAuthInputs() {
  const identifier = document.querySelector("#identifier");
  const password = document.querySelector("#password");
  if (identifier) identifier.value = "";
  if (password) password.value = "";
  // Some browsers restore credentials after the initial paint, so clear once
  // more on the next tick to keep the login form empty until the user types.
  setTimeout(() => {
    const nextIdentifier = document.querySelector("#identifier");
    const nextPassword = document.querySelector("#password");
    if (nextIdentifier) nextIdentifier.value = "";
    if (nextPassword) nextPassword.value = "";
  }, 0);
}

function renderForgotPasswordDialog() {
  return `
    <div class="drawer-backdrop auth-backdrop" role="dialog" aria-modal="true">
      <div class="drawer auth-chooser">
        <div class="drawer-head">
          <div><h2>Reset password</h2><p>Use your registered email ID or phone number and business name.</p></div>
          <button type="button" class="icon-btn" id="forgotPasswordClose">x</button>
        </div>
        <form id="forgotPasswordForm" class="stack-form">
          <div class="field">
            <label for="recoveryIdentifier">Email ID or phone number</label>
            <input id="recoveryIdentifier" name="identifier" autocomplete="username" required />
          </div>
          <div class="field">
            <label for="recoveryBusinessName">Business name</label>
            <input id="recoveryBusinessName" name="businessName" autocomplete="organization" required />
          </div>
          <div class="field">
            <label for="recoveryPassword">New password</label>
            <div class="password-field">
              <input id="recoveryPassword" name="newPassword" type="password" autocomplete="new-password" required minlength="8" />
              <button type="button" class="password-toggle" data-password-toggle="recoveryPassword" aria-label="Show password">Show</button>
            </div>
          </div>
          <div class="field">
            <label for="recoveryConfirmPassword">Confirm password</label>
            <div class="password-field">
              <input id="recoveryConfirmPassword" name="confirmPassword" type="password" autocomplete="new-password" required minlength="8" />
              <button type="button" class="password-toggle" data-password-toggle="recoveryConfirmPassword" aria-label="Show password">Show</button>
            </div>
          </div>
          <button class="primary-btn" type="submit"><span class="icon">></span>Reset password</button>
          <div class="message" id="forgotPasswordMessage"></div>
        </form>
      </div>
    </div>
  `;
}

function renderGoogleChooser() {
  return `
    <div class="drawer-backdrop auth-backdrop" role="dialog" aria-modal="true">
      <div class="drawer auth-chooser">
        <div class="drawer-head">
          <div><h2>Continue with Google</h2><p>Choose a registered Gmail account to sign in.</p></div>
          <button type="button" class="icon-btn" id="googleChooserClose">x</button>
        </div>
        <div class="google-list">
          ${
            state.googleAccounts.length
              ? state.googleAccounts
                  .map(
                    (account) => `
                      <button class="google-account" type="button" data-google-email="${escapeHtml(account.email)}">
                        <span class="google-avatar">${escapeHtml(account.name?.[0] || account.email[0] || "G")}</span>
                        <span>
                          <strong>${escapeHtml(account.name || account.email)}</strong>
                          <small>${escapeHtml(account.email)}</small>
                        </span>
                      </button>`
                  )
                  .join("")
              : `<div class="empty">No registered Gmail accounts available yet.</div>`
          }
        </div>
        <button class="ghost-btn" id="openGoogleAccounts" type="button">Open Gmail account chooser</button>
      </div>
    </div>
  `;
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const message = document.querySelector("#authMessage");
  const endpoint = state.authMode === "signup" ? "/api/auth/signup" : "/api/auth/login";
  const body = Object.fromEntries(form.entries());
  try {
    state.authMessage = "";
    state.authMessageType = "error";
    message.textContent = "";
    if (state.authMode === "signup") {
      await api(endpoint, { method: "POST", body: JSON.stringify(body) });
      setSessionToken("");
      state.authMode = "login";
      state.authMessage = "Account created successfully. Please log in with your registered email ID or phone number and password.";
      state.authMessageType = "success";
      renderAuth();
      toast("Account created.");
      return;
    }
    const { user } = await api(endpoint, { method: "POST", body: JSON.stringify(body) });
    state.user = user;
    await refreshData();
    toast("Signed in.");
  } catch (error) {
    state.authMessage = error.message;
    state.authMessageType = "error";
    message.textContent = error.message;
  }
}

async function handleForgotPasswordSubmit(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const message = document.querySelector("#forgotPasswordMessage");
  const body = Object.fromEntries(form.entries());
  try {
    message.textContent = "";
    await api("/api/auth/forgot-password", { method: "POST", body: JSON.stringify(body) });
    state.authRecoveryOpen = false;
    state.authMessage = "Password updated. Please sign in with your new password.";
    state.authMessageType = "success";
    renderAuth();
    toast("Password reset complete.");
  } catch (error) {
    message.textContent = error.message;
  }
}

async function openGoogleChooser() {
  try {
    const { accounts } = await api("/api/auth/google/accounts");
    state.googleAccounts = accounts;
    state.authGoogleOpen = true;
    renderAuth();
  } catch (error) {
    document.querySelector("#authMessage").textContent = error.message;
  }
}

async function handleGoogleLogin(email) {
  const message = document.querySelector("#authMessage");
  try {
    message.textContent = "";
    const { user } = await api("/api/auth/google", { method: "POST", body: JSON.stringify({ email }) });
    state.user = user;
    state.authGoogleOpen = false;
    await refreshData();
    toast("Signed in with Google.");
  } catch (error) {
    message.textContent = error.message;
    state.authGoogleOpen = false;
    renderAuth();
    document.querySelector("#authMessage").textContent = error.message;
  }
}

function bindPasswordToggles(scope = document) {
  scope.querySelectorAll("[data-password-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.passwordToggle);
      if (!input) return;
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      button.textContent = isHidden ? "Hide" : "Show";
      button.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
    });
  });
}

function renderApp() {
  const title =
    state.view === "outstanding"
      ? "Outstanding"
      : state.view === "clients"
        ? "Client name details"
        : state.view === "suppliers"
          ? "Factory details"
          : state.view === "payments"
            ? "Payment history"
        : state.view === "settings"
          ? "Workspace settings"
          : "Receivables cockpit";
  app.innerHTML = `
    <section class="app-shell ${state.sidebarCollapsed ? "sidebar-collapsed" : ""}">
      <aside class="sidebar">
        <div>
          <div class="sidebar-head">
            <div class="topbar-brand"><img class="brand-logo" src="/finflow-logo.svg" alt="FinFlow logo" /><span>FinFlow</span></div>
            <button class="icon-btn sidebar-toggle" id="sidebarToggleBtn" type="button" title="${state.sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}" aria-label="${state.sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}">${state.sidebarCollapsed ? ">" : "<"}</button>
          </div>
          <nav class="nav" aria-label="Main navigation">
            ${navButton("dashboard", "Dashboard")}
            ${navButton("invoices", "Invoices")}
            ${navButton("outstanding", "Outstanding")}
            ${navButton("clients", "Client names")}
            ${navButton("suppliers", "Factories")}
            ${navButton("payments", "Payments")}
            ${navButton("settings", "Settings")}
          </nav>
        </div>
        <div class="sidebar-footer">
          <div class="user-pill">
            <strong>${escapeHtml(state.user.name)}</strong>
            <span>${escapeHtml(state.user.businessName)}</span>
          </div>
        </div>
      </aside>
      <div class="main">
        <header class="topbar">
          <div>
            <h1>${title}</h1>
            <p>${escapeHtml(state.user.businessName)} / ${state.summary.openCount} open invoices / ${state.summary.invoiceCount} total invoices</p>
          </div>
          <div class="actions">${renderTopbarActions()}</div>
        </header>
        ${
          state.view === "settings"
            ? renderSettings()
            : state.view === "clients"
              ? renderClients()
              : state.view === "suppliers"
                ? renderSuppliers()
                : state.view === "payments"
                  ? renderPayments()
                : state.view === "outstanding"
                  ? renderOutstanding()
                  : state.view === "invoices"
                    ? renderInvoices()
                    : renderDashboard()
        }
      </div>
    </section>
    ${state.drawer ? renderDrawer() : ""}
    ${state.printReportInvoices ? renderPrintReport() : ""}
    ${state.printClientDetails ? renderClientPrintReport() : ""}
    ${state.printSupplierDetails ? renderSupplierPrintReport() : ""}
    ${state.paymentLetter ? renderPaymentLetterReport() : ""}
  `;
  bindAppEvents();
}

function renderTopbarActions() {
  if (state.view === "settings") return "";
  if (state.view === "clients") {
    return `
      <button class="secondary-btn" id="printClientsBtn"><span class="icon">&#9113;</span>Print clients</button>
      <button class="secondary-btn" id="refreshBtn"><span class="icon">&#8635;</span>Refresh</button>
      <button class="primary-btn" id="newClientBtn"><span class="icon">+</span>New client</button>
    `;
  }
  if (state.view === "suppliers") {
    return `
      <button class="secondary-btn" id="printSuppliersBtn"><span class="icon">&#9113;</span>Print factories</button>
      <button class="secondary-btn" id="refreshBtn"><span class="icon">&#8635;</span>Refresh</button>
      <button class="primary-btn" id="newSupplierBtn"><span class="icon">+</span>New factory</button>
    `;
  }
  if (state.view === "payments") {
    return `
      <button class="secondary-btn" id="refreshBtn"><span class="icon">&#8635;</span>Refresh</button>
    `;
  }
  if (state.view === "outstanding") {
    return `
      <button class="secondary-btn" id="printBtn"><span class="icon">&#9113;</span>Print outstanding</button>
      <button class="secondary-btn" id="refreshBtn"><span class="icon">&#8635;</span>Refresh</button>
      <button class="primary-btn" id="newInvoiceBtn"><span class="icon">+</span>New invoice</button>
    `;
  }
  if (state.view === "invoices") {
    return `
      <button class="secondary-btn" id="refreshBtn"><span class="icon">&#8635;</span>Refresh</button>
      <button class="primary-btn" id="newInvoiceBtn"><span class="icon">+</span>New invoice</button>
    `;
  }
  return `
    <button class="secondary-btn" id="refreshBtn"><span class="icon">&#8635;</span>Refresh</button>
    <button class="primary-btn" id="newInvoiceBtn"><span class="icon">+</span>New invoice</button>
  `;
}

function navButton(view, label) {
  return `<button class="${state.view === view ? "active" : ""}" data-view="${view}" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}"><span class="icon">${navSymbols[view]}</span><span class="nav-label">${label}</span></button>`;
}

function renderDashboard() {
  return `
    <section class="metric-grid">
      ${metricCard("Outstanding", state.summary.outstanding, "Open client name balance", true)}
      ${metricCard("Overdue", state.summary.overdue, "Needs collection action")}
      ${metricCard("Due this week", state.summary.dueSoon, "Expected near-term cash")}
      ${metricCard("Collected", state.summary.collectedThisMonth, "This month")}
    </section>
    <section class="content-grid">
      <div class="panel">
        <div class="panel-head">
          <div><h2>Cashflow trend</h2><p>Billed value against received payments</p></div>
          <div class="legend"><span><i style="background: rgba(200,149,46,.38)"></i>Billed</span><span><i style="background: var(--teal)"></i>Collected</span></div>
        </div>
        ${renderCashflow()}
      </div>
      <div class="panel">
        <div class="panel-head">
          <div><h2>Balance aging</h2><p>Open value by urgency</p></div>
        </div>
        ${renderBuckets()}
      </div>
    </section>
  `;
}

function renderInvoices() {
  const controls = getControls("invoices");
  return `
    <section class="metric-grid">
      ${metricCard("Total invoices", state.summary.invoiceCount, "Created in this workspace", true, false)}
      ${metricCard("Open invoices", state.summary.openCount, "Not fully paid", false, false)}
      ${metricCard("Outstanding", state.summary.outstanding, "Open balance", true)}
      ${metricCard("Collected", state.summary.collectedThisMonth, "This month")}
    </section>
    <section class="panel">
      <div class="panel-head">
        <div><h2>Invoice overview</h2><p>Current invoice totals and collection status</p></div>
      </div>
      ${renderCollectionToolbar("invoices", "Search client, shipped by, factory, or invoice", invoiceFilterOptions(), invoiceSortOptions(), controls)}
      ${renderInvoiceOverviewTable()}
    </section>
  `;
}

function renderPayments() {
  const controls = getControls("payments");
  const payments = getVisiblePayments();
  return `
    <section class="metric-grid">
      ${metricCard("Total payments", payments.length, "Recorded payment entries", false, false)}
      ${metricCard("Collected", payments.reduce((sum, payment) => sum + payment.amount, 0), "Across payment history", true)}
      ${metricCard("Outstanding", state.summary.outstanding, "Current open balance", true)}
      ${metricCard("Open invoices", state.summary.openCount, "Still awaiting completion", false, false)}
    </section>
    <section class="table-panel">
      ${renderCollectionToolbar("payments", "Search client, factory, or invoice", paymentFilterOptions(), paymentSortOptions(), controls, true)}
      ${renderPaymentsTable(payments)}
    </section>
  `;
}

function renderCollectionToolbar(view, placeholder, filterOptions, sortOptions, controls, withDateRange = false) {
  return `
    <div class="table-toolbar ${withDateRange ? "table-toolbar-dates" : "table-toolbar-wide"}" data-controls-view="${view}">
      <label class="search">
        <span class="icon">S</span>
        <input data-control="search" value="${escapeHtml(controls.search)}" placeholder="${escapeHtml(placeholder)}" />
      </label>
      <select data-control="filter" aria-label="${escapeHtml(view)} filter">
        ${filterOptions.map((item) => `<option value="${item.value}" ${controls.filter === item.value ? "selected" : ""}>${item.label}</option>`).join("")}
      </select>
      <select data-control="sort" aria-label="${escapeHtml(view)} sort">
        ${sortOptions.map((item) => `<option value="${item.value}" ${controls.sort === item.value ? "selected" : ""}>${item.label}</option>`).join("")}
      </select>
      ${
        withDateRange
          ? `<input data-control="fromDate" type="date" value="${escapeHtml(controls.fromDate || "")}" aria-label="${escapeHtml(view)} from date" />
             <input data-control="toDate" type="date" value="${escapeHtml(controls.toDate || "")}" aria-label="${escapeHtml(view)} to date" />`
          : ""
      }
    </div>
  `;
}

function invoiceFilterOptions() {
  return [
    { value: "all", label: "All statuses" },
    { value: "overdue", label: "Overdue" },
    { value: "pending", label: "Pending" },
    { value: "partial", label: "Part paid" },
    { value: "paid", label: "Paid" },
  ];
}

function invoiceSortOptions() {
  return [
    { value: "issued-desc", label: "Issued latest" },
    { value: "due-asc", label: "Due soonest" },
    { value: "amount-desc", label: "Amount high-low" },
    { value: "client-asc", label: "Client A-Z" },
  ];
}

function clientFilterOptions() {
  return [
    { value: "all", label: "All clients" },
    { value: "with-mobile", label: "With mobile" },
  ];
}

function clientSortOptions() {
  return [
    { value: "name-asc", label: "Name A-Z" },
    { value: "name-desc", label: "Name Z-A" },
    { value: "recent-desc", label: "Recently added" },
  ];
}

function supplierFilterOptions() {
  return [
    { value: "all", label: "All factories" },
    { value: "with-bank", label: "With bank info" },
    { value: "with-email", label: "With email" },
  ];
}

function supplierSortOptions() {
  return [
    { value: "name-asc", label: "Name A-Z" },
    { value: "name-desc", label: "Name Z-A" },
    { value: "recent-desc", label: "Recently added" },
  ];
}

function paymentFilterOptions() {
  return [
    { value: "all", label: "All methods" },
    { value: "Bank transfer", label: "Bank transfer" },
    { value: "UPI", label: "UPI" },
    { value: "Card", label: "Card" },
    { value: "Cash", label: "Cash" },
    { value: "Cheque", label: "Cheque" },
  ];
}

function paymentSortOptions() {
  return [
    { value: "paid-desc", label: "Paid latest" },
    { value: "paid-asc", label: "Paid earliest" },
    { value: "amount-desc", label: "Amount high-low" },
    { value: "client-asc", label: "Client A-Z" },
  ];
}

function renderInvoiceOverviewTable() {
  const invoices = getVisibleInvoices("invoices");
  return `
    <div class="table-scroll">
      <table>
        <thead>
          <tr><th>Client name</th><th>Factory</th><th>Invoice number</th><th>Consignment amount</th><th></th></tr>
        </thead>
        <tbody>
          ${
            invoices.length
              ? invoices
                  .map(
                    (invoice) => `
                      <tr>
                        <td><strong>${escapeHtml(clientName(invoice))}</strong></td>
                        <td>${escapeHtml(invoice.supplierName || "-")}</td>
                        <td>${escapeHtml(invoice.invoiceNo)}</td>
                        <td>${money.format(invoice.amount)}</td>
                        <td>
                          <div class="row-actions">
                            <button class="secondary-btn js-edit-invoice" data-id="${invoice.id}">Edit</button>
                            <button class="icon-btn js-delete" data-id="${invoice.id}" title="Delete invoice" aria-label="Delete invoice">&#128465;</button>
                          </div>
                        </td>
                      </tr>`
                  )
                  .join("")
              : `<tr><td colspan="5"><div class="empty">No invoices registered yet.</div></td></tr>`
          }
        </tbody>
      </table>
    </div>
  `;
}

function metricCard(label, value, helper, accent = false, currency = true) {
  return `
    <article class="metric-card ${accent ? "accent" : ""}">
      <span>${label}</span>
      <strong>${currency ? money.format(value) : escapeHtml(value)}</strong>
      <small>${helper}</small>
    </article>
  `;
}

function renderCashflow() {
  const max = Math.max(1, ...state.summary.cashflow.flatMap((entry) => [entry.billed, entry.collected]));
  return `
    <div class="cashflow" role="img" aria-label="Cashflow trend">
      ${state.summary.cashflow
        .map(
          (entry) => `
            <div class="bar-group" title="${entry.label}: billed ${money.format(entry.billed)}, collected ${money.format(entry.collected)}">
              <div class="bars">
                <div class="bar billed" style="height:${Math.max(3, (entry.billed / max) * 100)}%"></div>
                <div class="bar collected" style="height:${Math.max(3, (entry.collected / max) * 100)}%"></div>
              </div>
              <div class="bar-label">${entry.label}</div>
            </div>`
        )
        .join("")}
    </div>
  `;
}

function renderBuckets() {
  const total = Math.max(1, state.summary.buckets.reduce((sum, bucket) => sum + bucket.total, 0));
  return `
    <div class="bucket-list">
      ${state.summary.buckets
        .map(
          (bucket) => `
            <div class="bucket">
              <div class="bucket-row"><span>${bucket.name.replace("-", " ")}</span><span>${money.format(bucket.total)}</span></div>
              <div class="track"><div class="fill ${bucket.name}" style="width:${(bucket.total / total) * 100}%"></div></div>
            </div>`
        )
        .join("")}
    </div>
  `;
}

function renderInvoiceTable() {
  const view = state.view === "outstanding" ? "outstanding" : "invoices";
  const invoices = getVisibleInvoices(view);
  const controls = getControls(view);
  return `
    <section class="table-panel">
      ${renderCollectionToolbar(view, "Search client, shipped by, factory, or invoice", invoiceFilterOptions(), invoiceSortOptions(), controls)}
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Client name</th>
              <th>Shipped by</th>
              <th>Factory</th>
            <th>Invoice</th>
              <th>Due</th>
              <th>Status</th>
              <th>Amount</th>
              <th>Balance</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${
              invoices.length
                ? invoices.map(renderInvoiceRow).join("")
                : `<tr><td colspan="9"><div class="empty">No invoices match this view.</div></td></tr>`
            }
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderOutstandingTable(invoices) {
  const groups = invoices.reduce((map, invoice) => {
    const key = clientName(invoice);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(invoice);
    return map;
  }, new Map());

  return `
    <div class="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Client name</th>
            <th>Shipped by</th>
            <th>Factory</th>
            <th>Invoice</th>
            <th>Invoice date</th>
            <th>Due</th>
            <th>Status</th>
            <th>Amount</th>
            <th>Balance</th>
            <th>Total balance</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${
            invoices.length
              ? [...groups.entries()]
                  .map(([name, clientInvoices]) => {
                    const overdueCount = clientInvoices.filter((invoice) => invoice.status === "overdue").length;
                    return (
                    clientInvoices
                      .map((invoice, index) => renderOutstandingRow(invoice, name, clientInvoices.length, index === 0, overdueCount))
                      .join("")
                    );
                  })
                  .join("")
              : `<tr><td colspan="11"><div class="empty">No invoices match this view.</div></td></tr>`
          }
        </tbody>
      </table>
    </div>
  `;
}

function renderOutstandingRow(invoice, groupedClientName, groupSize, showClientCell, overdueCount) {
  const supplier = supplierForInvoice(invoice);
  const supplierDisplay = supplier?.tagName
    ? `<strong>${escapeHtml(supplier.tagName)}</strong><small>${escapeHtml(invoice.supplierName || "-")}</small>`
    : escapeHtml(invoice.supplierName || "-");
  const settlementNote =
    Number(invoice.credit || 0) > 0
      ? `<small>Paid ${money.format(invoice.paid)}</small><small>Debit ${money.format(invoice.debitTotal || 0)}</small><small class="credit-note">CREDIT ${money.format(invoice.credit)}</small>`
      : `<small>Paid ${money.format(invoice.paid)}</small><small>Debit ${money.format(invoice.debitTotal || 0)}</small>`;
  const outstandingCountLabel = `${groupSize} outstanding${groupSize === 1 ? "" : "s"}`;
  const overdueCountLabel = `${overdueCount} overdue`;
  const clientCell = showClientCell
    ? `<td rowspan="${groupSize}">
        <div class="client-group-cell">
          <div class="client-group-head">
            <strong>${escapeHtml(groupedClientName)}</strong>
            <button type="button" class="secondary-btn client-print-btn js-print-client-outstanding" data-client-name="${escapeHtml(groupedClientName)}">
              <span class="icon">&#9113;</span>Print
            </button>
          </div>
          <small class="client-overdue-note">${outstandingCountLabel} / ${overdueCountLabel}</small>
        </div>
      </td>`
    : "";
  const totalBalanceCell = showClientCell ? `<td rowspan="${groupSize}"><strong>${money.format(clientOutstandingTotal(groupedClientName))}</strong></td>` : "";
  return `
    <tr>
      ${clientCell}
      <td>${escapeHtml(invoice.shippedBy || "-")}</td>
      <td>${supplierDisplay}</td>
      <td>${escapeHtml(invoice.invoiceNo)}</td>
      <td>${formatDate(invoice.issueDate)}</td>
      <td>${formatDate(invoice.dueDate)}</td>
      <td><span class="status ${invoice.status}">${statusText(invoice.status)}</span></td>
      <td>${money.format(invoice.amount)}</td>
      <td><strong>${money.format(invoice.balance)}</strong>${settlementNote}</td>
      ${totalBalanceCell}
      <td>
        <div class="row-actions">
          <button class="secondary-btn js-pay" data-id="${invoice.id}" ${invoice.balance <= 0 ? "disabled" : ""}>Pay</button>
          <button class="icon-btn js-delete" data-id="${invoice.id}" title="Delete invoice" aria-label="Delete invoice">&#128465;</button>
        </div>
      </td>
    </tr>
  `;
}

function renderInvoiceRow(invoice) {
  const supplier = supplierForInvoice(invoice);
  const supplierDisplay =
    state.view === "outstanding" && supplier?.tagName
      ? `<strong>${escapeHtml(supplier.tagName)}</strong><small>${escapeHtml(invoice.supplierName || "-")}</small>`
      : escapeHtml(invoice.supplierName || "-");
  return `
    <tr>
      <td><strong>${escapeHtml(clientName(invoice))}</strong><small>${escapeHtml(invoice.note || "No note")}</small></td>
      <td>${escapeHtml(invoice.shippedBy || "-")}</td>
      <td>${supplierDisplay}</td>
      <td>${escapeHtml(invoice.invoiceNo)}<small>Issued ${formatDate(invoice.issueDate)}</small></td>
      <td>${formatDate(invoice.dueDate)}</td>
      <td><span class="status ${invoice.status}">${statusText(invoice.status)}</span></td>
      <td>${money.format(invoice.amount)}</td>
      <td><strong>${money.format(invoice.balance)}</strong><small>Paid ${money.format(invoice.paid)}</small></td>
      <td>
        <div class="row-actions">
          <button class="secondary-btn js-edit-invoice" data-id="${invoice.id}">Edit</button>
          <button class="secondary-btn js-pay" data-id="${invoice.id}" ${invoice.balance <= 0 ? "disabled" : ""}>Pay</button>
          <button class="icon-btn js-delete" data-id="${invoice.id}" title="Delete invoice" aria-label="Delete invoice">&#128465;</button>
        </div>
      </td>
    </tr>
  `;
}

function sortInvoices(invoices, sort) {
  const copy = [...invoices];
  if (sort === "due-asc") return copy.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  if (sort === "amount-desc") return copy.sort((a, b) => b.amount - a.amount);
  if (sort === "client-asc") return copy.sort((a, b) => clientName(a).localeCompare(clientName(b)));
  return copy.sort((a, b) => new Date(b.issueDate) - new Date(a.issueDate));
}

function getVisibleInvoices(view = state.view) {
  const controls = getControls(view);
  const filtered = state.invoices.filter((invoice) => {
    const text = `${clientName(invoice)} ${invoice.shippedBy || ""} ${invoice.supplierName || ""} ${invoice.invoiceNo}`.toLowerCase();
    const matchesSearch = text.includes(controls.search.toLowerCase());
    const matchesFilter = controls.filter === "all" || invoice.status === controls.filter;
    const matchesView = view === "outstanding" ? invoice.balance > 0 || Number(invoice.credit || 0) > 0 : true;
    const issueDate = String(invoice.issueDate || "");
    const matchesFrom = view === "outstanding" ? !controls.fromDate || issueDate >= controls.fromDate : true;
    const matchesTo = view === "outstanding" ? !controls.toDate || issueDate <= controls.toDate : true;
    return matchesSearch && matchesFilter && matchesView && matchesFrom && matchesTo;
  });
  return sortInvoices(filtered, controls.sort);
}

function renderClients() {
  const controls = getControls("clients");
  const clients = getVisibleClients();
  return `
    <section class="table-panel">
      ${renderCollectionToolbar("clients", "Search client details", clientFilterOptions(), clientSortOptions(), controls)}
      <div class="table-scroll">
        <table>
          <thead>
            <tr><th>Client name</th><th>Mobile number</th><th>GSTIN number</th><th>Address</th><th></th></tr>
          </thead>
          <tbody>
            ${
              clients.length
                ? clients
                    .map(
                      (client) => `
                        <tr>
                          <td><strong>${escapeHtml(client.name)}</strong></td>
                          <td>${escapeHtml(client.mobile || "-")}</td>
                          <td>${escapeHtml(client.gstin || "-")}</td>
                          <td>${escapeHtml(client.address || "-")}</td>
                          <td>
                            <div class="row-actions">
                              <button class="secondary-btn js-edit-client" data-id="${client.id}">Edit</button>
                              <button class="icon-btn js-delete-client" data-id="${client.id}" title="Delete client" aria-label="Delete client">&#128465;</button>
                            </div>
                          </td>
                        </tr>`
                    )
                    .join("")
                : `<tr><td colspan="5"><div class="empty">No clients added yet.</div></td></tr>`
            }
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderSuppliers() {
  const controls = getControls("suppliers");
  const suppliers = getVisibleSuppliers();
  return `
    <section class="table-panel">
      ${renderCollectionToolbar("suppliers", "Search factory details", supplierFilterOptions(), supplierSortOptions(), controls)}
      <div class="table-scroll">
        <table>
          <thead>
            <tr><th>Factory name</th><th>Tag name</th><th>Mobile number</th><th>Email ID</th><th>GSTIN number</th><th>Address</th><th>Bank name</th><th>Account number</th><th>IFSC code</th><th></th></tr>
          </thead>
          <tbody>
            ${
              suppliers.length
                ? suppliers
                    .map(
                      (supplier) => `
                        <tr>
                          <td><strong>${escapeHtml(supplier.name)}</strong></td>
                          <td>${escapeHtml(supplier.tagName || "-")}</td>
                          <td>${escapeHtml(supplier.mobile || "-")}</td>
                          <td>${escapeHtml(supplier.email || "-")}</td>
                          <td>${escapeHtml(supplier.gstin || "-")}</td>
                          <td>${escapeHtml(supplier.address || "-")}</td>
                          <td>${escapeHtml(supplier.bankName || "-")}</td>
                          <td>${escapeHtml(supplier.accountNumber || "-")}</td>
                          <td>${escapeHtml(supplier.ifsc || "-")}</td>
                          <td>
                            <div class="row-actions">
                              <button class="secondary-btn js-edit-supplier" data-id="${supplier.id}">Edit</button>
                              <button class="icon-btn js-delete-supplier" data-id="${supplier.id}" title="Delete factory" aria-label="Delete factory">&#128465;</button>
                            </div>
                          </td>
                        </tr>`
                    )
                    .join("")
                : `<tr><td colspan="10"><div class="empty">No factories added yet.</div></td></tr>`
            }
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function sortDirectory(items, sort) {
  const copy = [...items];
  if (sort === "name-desc") return copy.sort((a, b) => b.name.localeCompare(a.name));
  if (sort === "recent-desc") return copy.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  return copy.sort((a, b) => a.name.localeCompare(b.name));
}

function getVisibleClients() {
  const controls = getControls("clients");
  const filtered = state.clients.filter((client) => {
    const text = `${client.name} ${client.mobile || ""} ${client.gstin || ""} ${client.address || ""}`.toLowerCase();
    const matchesSearch = text.includes(controls.search.toLowerCase());
    const matchesFilter =
      controls.filter === "all" ||
      (controls.filter === "with-mobile" && Boolean(client.mobile));
    return matchesSearch && matchesFilter;
  });
  return sortDirectory(filtered, controls.sort);
}

function getVisibleSuppliers() {
  const controls = getControls("suppliers");
  const filtered = state.suppliers.filter((supplier) => {
    const text =
      `${supplier.name} ${supplier.supplier || ""} ${supplier.tagName || ""} ${supplier.mobile || ""} ${supplier.email || ""} ${supplier.gstin || ""} ` +
      `${supplier.address || ""} ${supplier.bankName || ""} ${supplier.accountNumber || ""} ${supplier.ifsc || ""}`.toLowerCase();
    const matchesSearch = text.includes(controls.search.toLowerCase());
    const matchesFilter =
      controls.filter === "all" ||
      (controls.filter === "with-bank" && Boolean(supplier.bankName && supplier.accountNumber && supplier.ifsc)) ||
      (controls.filter === "with-email" && Boolean(supplier.email));
    return matchesSearch && matchesFilter;
  });
  return sortDirectory(filtered, controls.sort);
}

function renderOutstanding() {
  const invoices = getVisibleInvoices("outstanding");
  const controls = getControls("outstanding");
  return `
    <section class="table-panel">
      ${renderCollectionToolbar("outstanding", "Search client, shipped by, factory, or invoice", invoiceFilterOptions(), invoiceSortOptions(), controls, true)}
      ${renderOutstandingTable(invoices)}
    </section>
  `;
}

function getOutstandingClients() {
  return [...new Set(state.invoices.filter((invoice) => invoice.balance > 0).map(clientName))].sort();
}

function getPaymentHistory() {
  return state.invoices.flatMap((invoice) => {
    const payments = [...(invoice.payments || [])].sort((a, b) => new Date(a.paidAt || a.createdAt || 0) - new Date(b.paidAt || b.createdAt || 0));
    let runningPaid = 0;
    let runningDebit = 0;
    return payments.map((payment) => {
      runningPaid += Number(payment.amount || 0);
      runningDebit += Number(payment.debitAmount || 0);
      const settledAfterPayment = runningPaid + runningDebit;
      return {
        id: payment.id,
        invoiceId: invoice.id,
        clientName: invoice.clientName,
        supplierName: invoice.supplierName || "",
        supplier: invoice.supplier || "",
        invoiceNo: invoice.invoiceNo,
        invoiceAmount: Number(invoice.amount || 0),
        method: payment.method || "-",
        reference: payment.reference || "-",
        bankName: payment.bankName || "",
        note: payment.note || "",
        paidAt: payment.paidAt || payment.createdAt,
        createdAt: payment.createdAt,
        amount: Number(payment.amount || 0),
        debitAmount: Number(payment.debitAmount || 0),
        effectiveAmount: Number(payment.amount || 0) + Number(payment.debitAmount || 0),
        totalPaidAfterPayment: runningPaid,
        totalSettledAfterPayment: settledAfterPayment,
        balanceAfterPayment: Math.max(Number(invoice.amount || 0) - settledAfterPayment, 0),
        statusAfterPayment: Math.max(Number(invoice.amount || 0) - settledAfterPayment, 0) <= 0 ? "paid" : settledAfterPayment > 0 ? "partial" : "pending",
      };
    });
  });
}

function sortPayments(payments, sort) {
  const copy = [...payments];
  if (sort === "paid-asc") return copy.sort((a, b) => new Date(a.paidAt) - new Date(b.paidAt));
  if (sort === "amount-desc") return copy.sort((a, b) => b.amount - a.amount);
  if (sort === "client-asc") return copy.sort((a, b) => a.clientName.localeCompare(b.clientName));
  return copy.sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt));
}

function getVisiblePayments() {
  const controls = getControls("payments");
  const filtered = getPaymentHistory().filter((payment) => {
    const text = `${payment.clientName} ${payment.supplier || ""} ${payment.supplierName} ${payment.invoiceNo} ${payment.method} ${payment.reference}`.toLowerCase();
    const matchesSearch = text.includes(controls.search.toLowerCase());
    const matchesFilter = controls.filter === "all" || payment.method === controls.filter;
    const paidAt = String(payment.paidAt || "");
    const matchesFrom = !controls.fromDate || paidAt >= controls.fromDate;
    const matchesTo = !controls.toDate || paidAt <= controls.toDate;
    return matchesSearch && matchesFilter && matchesFrom && matchesTo;
  });
  return sortPayments(filtered, controls.sort);
}

function renderPaymentsTable(payments) {
  const groups = payments.reduce((map, payment) => {
    if (!map.has(payment.clientName)) map.set(payment.clientName, []);
    map.get(payment.clientName).push(payment);
    return map;
  }, new Map());

  return `
    <div class="table-scroll">
      <table>
        <thead>
          <tr><th>Client name</th><th>Factory</th><th>Invoice</th><th>Paid date</th><th>Debit amount</th><th>Method</th><th>Reference</th><th>Amount</th><th>Balance after payment</th><th></th></tr>
        </thead>
        <tbody>
          ${
            payments.length
              ? [...groups.entries()]
                  .map(([name, clientPayments]) =>
                    clientPayments.map((payment, index) => renderPaymentRow(payment, name, clientPayments.length, index === 0)).join("")
                  )
                  .join("")
              : `<tr><td colspan="10"><div class="empty">No payments match this view.</div></td></tr>`
          }
        </tbody>
      </table>
    </div>
  `;
}

function renderPaymentRow(payment, groupedClientName = payment.clientName, groupSize = 1, showClientCell = true) {
  const clientCell = showClientCell ? `<td rowspan="${groupSize}"><strong>${escapeHtml(groupedClientName)}</strong></td>` : "";
  return `
    <tr>
      ${clientCell}
      <td>${escapeHtml(payment.supplierName || "-")}</td>
      <td>${escapeHtml(payment.invoiceNo)}</td>
      <td>${formatDate(payment.paidAt)}</td>
      <td>${payment.debitAmount ? money.format(payment.debitAmount) : "-"}</td>
      <td>${escapeHtml(payment.method)}</td>
      <td>${escapeHtml(payment.reference || "-")}</td>
      <td>${money.format(payment.amount)}</td>
      <td>${money.format(payment.balanceAfterPayment)}</td>
      <td>
        <div class="row-actions">
          <button class="secondary-btn js-payment-letter" data-payment-id="${payment.id}" data-invoice-id="${payment.invoiceId}">Letter</button>
          <button class="secondary-btn js-email-payment-letter" data-payment-id="${payment.id}" data-invoice-id="${payment.invoiceId}">Email</button>
        </div>
      </td>
    </tr>
  `;
}

function renderPrintReport(preview = false) {
  const invoices = state.printReportInvoices || [];
  const selectedColumns =
    (state.printReportColumns || []).length
      ? PRINTABLE_OUTSTANDING_COLUMNS.filter((column) => state.printReportColumns.includes(column.key))
      : PRINTABLE_OUTSTANDING_COLUMNS;
  const totalOutstanding = invoices.reduce((sum, invoice) => sum + invoice.balance, 0);
  const totalPaid = invoices.reduce((sum, invoice) => sum + invoice.paid, 0);
  const totalBilled = invoices.reduce((sum, invoice) => sum + invoice.amount, 0);
  return `
    <section class="print-report ${preview ? "preview-report" : ""}" aria-label="Outstanding print report">
      <header>
        <h1>${escapeHtml(state.printReportTitle || "FinFlow Outstanding Report")}</h1>
        <p>${escapeHtml(state.user.businessName)} / ${formatDate(new Date().toISOString().slice(0, 10))}</p>
      </header>
      <div class="print-summary">
        <div><span>Total billed</span><strong>${money.format(totalBilled)}</strong></div>
        <div><span>Received</span><strong>${money.format(totalPaid)}</strong></div>
        <div><span>Outstanding</span><strong>${money.format(totalOutstanding)}</strong></div>
      </div>
      <table>
        <thead>
          <tr>${selectedColumns.map((column) => `<th>${column.label}</th>`).join("")}</tr>
        </thead>
        <tbody>
          ${invoices
            .map(
              (invoice) => `
                <tr>
                  ${selectedColumns.map((column) => `<td>${column.render(invoice)}</td>`).join("")}
                </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </section>
  `;
}

function renderClientPrintReport(preview = false) {
  const selectedNames = Array.isArray(state.printClientDetails) ? state.printClientDetails : [];
  const clientsToPrint =
    selectedNames.length ? state.clients.filter((client) => selectedNames.includes(client.name)) : state.clients;
  return `
    <section class="print-report ${preview ? "preview-report" : ""}" aria-label="Client details print report">
      <header>
        <h1>FinFlow Client Details</h1>
        <p>${escapeHtml(state.user.businessName)} / ${formatDate(new Date().toISOString().slice(0, 10))}</p>
      </header>
      <table>
        <thead>
          <tr><th>Client name</th><th>Mobile number</th><th>GSTIN number</th><th>Address</th></tr>
        </thead>
        <tbody>
          ${clientsToPrint.map((client) => `<tr><td>${escapeHtml(client.name)}</td><td>${escapeHtml(client.mobile || "-")}</td><td>${escapeHtml(client.gstin || "-")}</td><td>${escapeHtml(client.address || "-")}</td></tr>`).join("")}
        </tbody>
      </table>
    </section>
  `;
}

function renderSupplierPrintReport(preview = false) {
  const selectedNames = Array.isArray(state.printSupplierDetails) ? state.printSupplierDetails : [];
  const suppliersToPrint =
    selectedNames.length ? state.suppliers.filter((supplier) => selectedNames.includes(supplier.name)) : state.suppliers;
  return `
    <section class="print-report ${preview ? "preview-report" : ""}" aria-label="Supplier details print report">
      <header>
        <h1>FinFlow Factory Details</h1>
        <p>${escapeHtml(state.user.businessName)} / ${formatDate(new Date().toISOString().slice(0, 10))}</p>
      </header>
      <table>
        <thead>
          <tr><th>Factory name</th><th>Tag name</th><th>Mobile number</th><th>Email ID</th><th>GSTIN number</th><th>Address</th><th>Bank name</th><th>Account number</th><th>IFSC code</th></tr>
        </thead>
        <tbody>
          ${suppliersToPrint.map((supplier) => `<tr><td>${escapeHtml(supplier.name)}</td><td>${escapeHtml(supplier.tagName || "-")}</td><td>${escapeHtml(supplier.mobile || "-")}</td><td>${escapeHtml(supplier.email || "-")}</td><td>${escapeHtml(supplier.gstin || "-")}</td><td>${escapeHtml(supplier.address || "-")}</td><td>${escapeHtml(supplier.bankName || "-")}</td><td>${escapeHtml(supplier.accountNumber || "-")}</td><td>${escapeHtml(supplier.ifsc || "-")}</td></tr>`).join("")}
        </tbody>
      </table>
    </section>
  `;
}

function renderPaymentLetterReport(preview = false) {
  const letter = state.paymentLetter;
  return `
    <section class="print-report ${preview ? "preview-report" : ""}" aria-label="Outstanding payment letter">
      <div class="preview-actions no-print">
        <button class="secondary-btn" id="emailPaymentLetterBtn" type="button"><span class="icon">&#9993;</span>Email payment letter</button>
        <span class="email-hint">
          Enter the recipient mail address while sending. FinFlow will create a Gmail draft with the payment letter attached as a PDF.
        </span>
      </div>
      <header>
        ${state.user.headerImage ? `<div class="payment-letter-header-image"><img src="${escapeHtml(state.user.headerImage)}" alt="Business letter header" /></div>` : ""}
        <h1 class="payment-letter-title">Payment Letter</h1>
        <p>${escapeHtml(state.user.businessName)} / ${formatDate(letter.paidAt)}</p>
      </header>
      <div class="print-summary">
        <div><span>Factory</span><strong>${escapeHtml(letter.supplierName || "-")}</strong></div>
        <div><span>Client</span><strong>${escapeHtml(letter.clientName)}</strong></div>
        <div><span>Client Bank and Branch</span><strong>${escapeHtml(letter.bankName || "-")}</strong></div>
      </div>
      <table>
        <thead>
          <tr><th>Invoice number</th><th>Invoice date</th><th>Amount</th><th>Payment date</th><th>PAYMENT</th><th>Debit amount</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>${escapeHtml(letter.invoiceNo)}</td>
            <td>${formatDate(letter.issueDate)}</td>
            <td>${money.format(letter.invoiceAmount || 0)}</td>
            <td>${formatDate(letter.paidAt)}</td>
            <td>${money.format(letter.paidAmount)}</td>
            <td>${letter.debitAmount ? money.format(letter.debitAmount) : "-"}</td>
          </tr>
        </tbody>
      </table>
      <div class="payment-letter-balance">BALANCE <strong>${money.format(letter.balanceRemaining)}</strong></div>
      <div class="payment-letter-note"><span>RATE DIFFERENCE</span><strong>${escapeHtml(letter.note || "-")}</strong></div>
      <p class="print-note">This note confirms the payment recorded from the outstanding page and shows the remaining balance due from the client.</p>
    </section>
  `;
}

function renderSettings() {
  return `
    <section class="content-grid">
      <div class="panel">
        <div class="panel-head"><div><h2>User details</h2><p>Manage the account information used for sign in</p></div></div>
        <form id="profileForm">
          <div class="field"><label>Full name</label><input name="name" value="${escapeHtml(state.user.name)}" required /></div>
          <div class="field"><label>Email ID</label><input name="email" type="email" value="${escapeHtml(state.user.email || "")}" /></div>
          <div class="field"><label>Mobile number</label><input name="mobile" inputmode="numeric" value="${escapeHtml(state.user.mobile || "")}" /></div>
          <div class="field"><label>Business name</label><input name="businessName" value="${escapeHtml(state.user.businessName)}" required /></div>
          <div class="inline-actions">
            <button class="primary-btn" type="submit"><span class="icon">S</span>Save details</button>
            <button class="ghost-btn" id="logoutBtn" type="button"><span class="icon">&lt;</span>Sign out</button>
          </div>
          <div class="message" id="profileMessage"></div>
        </form>
      </div>
      <div class="panel">
        <div class="panel-head"><div><h2>Change password</h2><p>Update your login password separately</p></div></div>
        <form id="passwordForm">
          <div class="field"><label>Current password</label><div class="password-field"><input id="currentPassword" name="currentPassword" type="password" autocomplete="current-password" required /><button type="button" class="password-toggle" data-password-toggle="currentPassword" aria-label="Show password">Show</button></div></div>
          <div class="field"><label>New password</label><div class="password-field"><input id="newPassword" name="newPassword" type="password" autocomplete="new-password" required minlength="8" /><button type="button" class="password-toggle" data-password-toggle="newPassword" aria-label="Show password">Show</button></div></div>
          <div class="field"><label>Confirm password</label><div class="password-field"><input id="confirmPassword" name="confirmPassword" type="password" autocomplete="new-password" required minlength="8" /><button type="button" class="password-toggle" data-password-toggle="confirmPassword" aria-label="Show password">Show</button></div></div>
          <button class="primary-btn" type="submit"><span class="icon">S</span>Change password</button>
          <div class="message" id="passwordMessage"></div>
        </form>
      </div>
      <div class="panel">
        <div class="panel-head"><div><h2>Payment letter header</h2><p>Upload the business header shown above the payment letter title</p></div></div>
        <form id="headerForm">
          ${
            state.user.headerImage
              ? `<div class="header-upload-preview"><img src="${escapeHtml(state.user.headerImage)}" alt="Current payment letter header" /></div>`
              : `<div class="empty">No payment letter header uploaded yet.</div>`
          }
          <div class="field"><label>Header image</label><input id="headerImageFile" name="headerImageFile" type="file" accept="image/png,image/jpeg,image/webp" /></div>
          <div class="inline-actions">
            <button class="primary-btn" type="submit"><span class="icon">S</span>Save header</button>
            ${
              state.user.headerImage
                ? `<button class="ghost-btn" id="removeHeaderBtn" type="button">Remove header</button>`
                : ""
            }
          </div>
          <div class="message" id="headerMessage"></div>
        </form>
      </div>
      <div class="panel">
        <div class="panel-head"><div><h2>Theme</h2><p>Choose the workspace look</p></div></div>
        <div class="theme-grid">
          ${renderThemeOption("light", "Light theme")}
          ${renderThemeOption("dark", "Dark theme")}
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><div><h2>Delete account</h2><p>Permanently remove this account and all its saved workspace data</p></div></div>
        <div class="empty">
          This deletes your account, invoices, clients, factories, payments, and saved preferences for this login.
        </div>
        <div class="inline-actions">
          <button class="danger-btn" id="deleteAccountBtn" type="button"><span class="icon">x</span>Delete account</button>
        </div>
        <div class="message" id="deleteAccountMessage"></div>
      </div>
    </section>
  `;
}

function renderThemeOption(value, label) {
  const icon = value === "dark" ? "&#9790;" : "&#9728;";
  return `
    <button class="theme-option ${state.theme === value ? "active" : ""}" data-theme-choice="${value}" type="button">
      <span class="theme-icon ${value}" aria-hidden="true">${icon}</span>
      <span class="theme-copy">
        <strong>${label}</strong>
        <small>${value === "dark" ? "Focused low-glare workspace" : "Bright clean daytime workspace"}</small>
      </span>
    </button>
  `;
}

function renderDrawer() {
  const invoice = state.drawer.invoiceId ? state.invoices.find((item) => item.id === state.drawer.invoiceId) : null;
  const editingClient = state.drawer.clientId ? state.clients.find((item) => item.id === state.drawer.clientId) : null;
  const editingSupplier = state.drawer.supplierId ? state.suppliers.find((item) => item.id === state.drawer.supplierId) : null;
  if (state.drawer.type === "print") {
    const clients = getOutstandingClients();
    const selectedClients = state.drawer.clients?.length ? state.drawer.clients : clients;
    const selectedColumns = state.drawer.columns?.length ? state.drawer.columns : getStoredPrintColumns();
    return `
      <div class="drawer-backdrop" role="dialog" aria-modal="true">
        <form class="drawer" id="printForm">
          <div class="drawer-head">
            <div><h2>Print outstanding</h2><p>Select client names for the report</p></div>
            <button type="button" class="icon-btn js-close">x</button>
          </div>
          <div class="selection-actions">
            <button type="button" class="secondary-btn" id="selectAllPrintClients">Select all</button>
            <button type="button" class="ghost-btn" id="clearPrintClients">Clear</button>
          </div>
          <div class="check-list">
            ${
              clients.length
                ? clients
                    .map(
                      (client) => `
                        <label class="check-row">
                          <input type="checkbox" name="clients" value="${escapeHtml(client)}" ${selectedClients.includes(client) ? "checked" : ""} />
                          <span>${escapeHtml(client)}</span>
                        </label>`
                    )
                    .join("")
                : `<div class="empty">No outstanding client names to print.</div>`
            }
          </div>
          <div class="drawer-head compact">
            <div><h2>Columns</h2><p>Choose which fields appear in the print report</p></div>
          </div>
          <div class="selection-actions">
            <button type="button" class="secondary-btn" id="selectAllPrintColumns">Select all</button>
            <button type="button" class="ghost-btn" id="clearPrintColumns">Clear</button>
          </div>
          <div class="check-list">
            ${PRINTABLE_OUTSTANDING_COLUMNS.map(
              (column) => `
                <label class="check-row">
                  <input type="checkbox" name="columns" value="${column.key}" ${selectedColumns.includes(column.key) ? "checked" : ""} />
                  <span>${column.label}</span>
                </label>`
            ).join("")}
          </div>
          <button class="primary-btn" type="submit" ${clients.length ? "" : "disabled"}><span class="icon">&#9113;</span>Print report</button>
          <div class="message" id="drawerMessage"></div>
        </form>
      </div>
    `;
  }

  if (state.drawer.type === "print-clients") {
    const clients = getVisibleClients();
    const selectedClients = state.drawer.clients?.length ? state.drawer.clients : clients.map((client) => client.name);
    return `
      <div class="drawer-backdrop" role="dialog" aria-modal="true">
        <form class="drawer" id="printClientsForm">
          <div class="drawer-head">
            <div><h2>Print clients</h2><p>Select client details for the report</p></div>
            <button type="button" class="icon-btn js-close">x</button>
          </div>
          <div class="selection-actions">
            <button type="button" class="secondary-btn" id="selectAllClientDirectory">Select all</button>
            <button type="button" class="ghost-btn" id="clearClientDirectory">Clear</button>
          </div>
          <div class="check-list">
            ${
              clients.length
                ? clients
                    .map(
                      (client) => `
                        <label class="check-row">
                          <input type="checkbox" name="clients" value="${escapeHtml(client.name)}" ${selectedClients.includes(client.name) ? "checked" : ""} />
                          <span>${escapeHtml(client.name)}</span>
                        </label>`
                    )
                    .join("")
                : `<div class="empty">No clients available to print.</div>`
            }
          </div>
          <button class="primary-btn" type="submit" ${clients.length ? "" : "disabled"}><span class="icon">&#9113;</span>Print clients</button>
          <div class="message" id="drawerMessage"></div>
        </form>
      </div>
    `;
  }

  if (state.drawer.type === "print-suppliers") {
    const suppliers = getVisibleSuppliers();
    const selectedSuppliers = state.drawer.suppliers?.length ? state.drawer.suppliers : suppliers.map((supplier) => supplier.name);
    return `
      <div class="drawer-backdrop" role="dialog" aria-modal="true">
        <form class="drawer" id="printSuppliersForm">
          <div class="drawer-head">
            <div><h2>Print factories</h2><p>Select factory details for the report</p></div>
            <button type="button" class="icon-btn js-close">x</button>
          </div>
          <div class="selection-actions">
            <button type="button" class="secondary-btn" id="selectAllSupplierDirectory">Select all</button>
            <button type="button" class="ghost-btn" id="clearSupplierDirectory">Clear</button>
          </div>
          <div class="check-list">
            ${
              suppliers.length
                ? suppliers
                    .map(
                      (supplier) => `
                        <label class="check-row">
                          <input type="checkbox" name="suppliers" value="${escapeHtml(supplier.name)}" ${selectedSuppliers.includes(supplier.name) ? "checked" : ""} />
                          <span>${escapeHtml(supplier.name)}</span>
                        </label>`
                    )
                    .join("")
                : `<div class="empty">No factories available to print.</div>`
            }
          </div>
          <button class="primary-btn" type="submit" ${suppliers.length ? "" : "disabled"}><span class="icon">&#9113;</span>Print factories</button>
          <div class="message" id="drawerMessage"></div>
        </form>
      </div>
    `;
  }

  if (state.drawer.type === "client") {
    return `
      <div class="drawer-backdrop" role="dialog" aria-modal="true">
        <form class="drawer" id="clientForm">
          <div class="drawer-head">
            <div><h2>${editingClient ? "Edit client" : "New client"}</h2><p>Save contact details for future invoices</p></div>
            <button type="button" class="icon-btn js-close">x</button>
          </div>
          <div class="field"><label>Client name</label><input name="name" value="${escapeHtml(editingClient?.name || "")}" required /></div>
          <div class="field"><label>Mobile number</label><input name="mobile" inputmode="tel" value="${escapeHtml(editingClient?.mobile || "")}" /></div>
          <div class="field"><label>GSTIN number</label><input name="gstin" maxlength="15" value="${escapeHtml(editingClient?.gstin || "")}" /></div>
          <div class="field"><label>Address</label><textarea name="address">${escapeHtml(editingClient?.address || "")}</textarea></div>
          <button class="primary-btn" type="submit"><span class="icon">${editingClient ? "S" : "+"}</span>${editingClient ? "Save client" : "Add client"}</button>
          <div class="message" id="drawerMessage"></div>
        </form>
      </div>
    `;
  }

  if (state.drawer.type === "supplier") {
    return `
      <div class="drawer-backdrop" role="dialog" aria-modal="true">
        <form class="drawer" id="supplierForm">
          <div class="drawer-head">
            <div><h2>${editingSupplier ? "Edit factory" : "New factory"}</h2><p>Save factory and bank details for invoices</p></div>
            <button type="button" class="icon-btn js-close">x</button>
          </div>
          <div class="field"><label>Factory name</label><input name="name" value="${escapeHtml(editingSupplier?.name || "")}" required /></div>
          <div class="field"><label>Supplier</label><input name="supplier" value="${escapeHtml(editingSupplier?.supplier || "")}" /></div>
          <div class="field"><label>Tag name</label><input name="tagName" value="${escapeHtml(editingSupplier?.tagName || "")}" placeholder="Short name for outstanding" /></div>
          <div class="field"><label>Mobile number</label><input name="mobile" inputmode="tel" value="${escapeHtml(editingSupplier?.mobile || "")}" /></div>
          <div class="field"><label>Email ID</label><input name="email" type="email" value="${escapeHtml(editingSupplier?.email || "")}" /></div>
          <div class="field"><label>GSTIN number</label><input name="gstin" maxlength="15" value="${escapeHtml(editingSupplier?.gstin || "")}" /></div>
          <div class="field"><label>Address</label><textarea name="address">${escapeHtml(editingSupplier?.address || "")}</textarea></div>
          <div class="field"><label>Bank name</label><input name="bankName" value="${escapeHtml(editingSupplier?.bankName || "")}" required /></div>
          <div class="field"><label>Account number</label><input name="accountNumber" value="${escapeHtml(editingSupplier?.accountNumber || "")}" required /></div>
          <div class="field"><label>IFSC code</label><input name="ifsc" value="${escapeHtml(editingSupplier?.ifsc || "")}" required /></div>
          <button class="primary-btn" type="submit"><span class="icon">${editingSupplier ? "S" : "+"}</span>${editingSupplier ? "Save factory" : "Add factory"}</button>
          <div class="message" id="drawerMessage"></div>
        </form>
      </div>
    `;
  }

  if (state.drawer.type === "payment" && invoice) {
    return `
      <div class="drawer-backdrop" role="dialog" aria-modal="true">
        <form class="drawer" id="paymentForm">
          <div class="drawer-head">
            <div><h2>Record payment</h2><p>${escapeHtml(clientName(invoice))} / ${escapeHtml(invoice.invoiceNo)}</p></div>
            <button type="button" class="icon-btn js-close">x</button>
          </div>
          <div class="field"><label>Amount</label><input name="amount" type="number" min="1" value="${Math.max(invoice.balance, 1)}" required /></div>
          <div class="field"><label>Method</label><select name="method"><option>Bank transfer</option><option>UPI</option><option>Card</option><option>Cash</option><option>Cheque</option></select></div>
          <div class="field"><label>Paid date</label><input name="paidAt" type="date" value="${new Date().toISOString().slice(0, 10)}" required /></div>
          <div class="field"><label>Debit amount</label><input name="debitAmount" type="number" min="0" step="0.01" placeholder="Optional debit amount" /></div>
          <div class="field wide"><label>Rate difference note</label><textarea name="note" placeholder="This will appear under RATE DIFFERENCE in the payment letter"></textarea></div>
          <div class="field"><label>Reference</label><input name="reference" placeholder="Transaction reference" /></div>
          <div class="field"><label>Client Bank and Branch</label><input name="bankName" placeholder="Bank and branch used by client" /></div>
          <button class="primary-btn" type="submit"><span class="icon">S</span>Save payment</button>
          <div class="message" id="drawerMessage"></div>
        </form>
      </div>
    `;
  }

  if (state.drawer.type === "payment-letter-email") {
    const gmailReady = Boolean(state.gmailIntegration?.connected);
    return `
      <div class="drawer-backdrop" role="dialog" aria-modal="true">
        <form class="drawer" id="paymentLetterEmailForm">
          <div class="drawer-head">
            <div><h2>Email payment letter</h2><p>Enter the recipient mail address for ${escapeHtml(state.drawer.letter?.clientName || state.paymentLetter?.clientName || "this client")}</p></div>
            <button type="button" class="icon-btn js-close">x</button>
          </div>
          <div class="empty">
            ${
              gmailReady
                ? `Google Mail is connected${state.gmailIntegration.email ? ` as ${escapeHtml(state.gmailIntegration.email)}` : ""}. The payment letter will be attached as a PDF in the Gmail draft.`
                : "Google Mail is not connected yet. Connect it once here, then FinFlow will create a Gmail draft with the payment letter PDF attached."
            }
          </div>
          <div class="field">
            <label>To mail address</label>
            <input name="toEmail" type="email" autocomplete="off" placeholder="client@example.com" value="${escapeHtml(state.drawer.toEmail || "")}" required />
          </div>
          ${
            gmailReady
              ? ""
              : `<button class="secondary-btn" id="connectGoogleMailFromDrawer" type="button"><span class="icon">G</span>Connect Google Mail</button>`
          }
          <button class="primary-btn" type="submit"><span class="icon">&#9993;</span>Open Gmail</button>
          <div class="message" id="drawerMessage"></div>
        </form>
      </div>
    `;
  }

  return `
    <div class="drawer-backdrop" role="dialog" aria-modal="true">
      <form class="drawer" id="invoiceForm">
        <div class="drawer-head">
          <div><h2>${invoice ? "Edit invoice" : "New invoice"}</h2><p>${invoice ? "Update invoice details" : "Add a receivable to the active ledger"}</p></div>
          <button type="button" class="icon-btn js-close">x</button>
        </div>
        <div class="form-grid">
          <div class="field wide">
            <label>Client name</label>
            <input name="clientName" list="clientNameOptions" value="${escapeHtml(invoice?.clientName || "")}" required />
            <datalist id="clientNameOptions">
              ${state.clients.map((client) => `<option value="${escapeHtml(client.name)}"></option>`).join("")}
            </datalist>
          </div>
          <div class="field wide">
            <label>Shipped by</label>
            <input name="shippedBy" value="${escapeHtml(invoice?.shippedBy || invoice?.supplier || "")}" />
          </div>
          <div class="field wide">
            <label>Factory</label>
            <input name="supplierName" list="supplierNameOptions" value="${escapeHtml(invoice?.supplierName || "")}" />
            <datalist id="supplierNameOptions">
              ${state.suppliers.map((supplier) => `<option value="${escapeHtml(supplier.name)}"></option>`).join("")}
            </datalist>
          </div>
          <div class="field"><label>Invoice no.</label><input name="invoiceNo" value="${escapeHtml(invoice?.invoiceNo || "")}" placeholder="INV-1020" /></div>
          <div class="field"><label>Amount</label><input name="amount" type="number" min="1" value="${escapeHtml(invoice?.amount || "")}" required /></div>
          <div class="field"><label>Issue date</label><input name="issueDate" type="date" value="${invoice?.issueDate || new Date().toISOString().slice(0, 10)}" required /></div>
          <div class="field"><label>Due date</label><input name="dueDate" type="date" value="${invoice?.dueDate || ""}" required /></div>
          <div class="field wide"><label>Note</label><textarea name="note" placeholder="Internal collection note">${escapeHtml(invoice?.note || "")}</textarea></div>
        </div>
        <button class="primary-btn" type="submit"><span class="icon">${invoice ? "S" : "+"}</span>${invoice ? "Save invoice" : "Create invoice"}</button>
        <div class="message" id="drawerMessage"></div>
      </form>
    </div>
  `;
}

function bindAppEvents() {
  bindPasswordToggles(app);
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      state.view = button.dataset.view;
      renderApp();
    });
  });

  document.querySelector("#newInvoiceBtn")?.addEventListener("click", () => {
    state.drawer = { type: "invoice" };
    renderApp();
  });

  document.querySelector("#newClientBtn")?.addEventListener("click", () => {
    state.drawer = { type: "client" };
    renderApp();
  });

  document.querySelector("#newSupplierBtn")?.addEventListener("click", () => {
    state.drawer = { type: "supplier" };
    renderApp();
  });

  document.querySelector("#sidebarToggleBtn")?.addEventListener("click", () => {
    void (async () => {
      const nextValue = !state.sidebarCollapsed;
      setSidebarCollapsed(nextValue);
      renderApp();
      try {
        await saveUserPreferences({ sidebarCollapsed: nextValue });
      } catch {
        toast("Could not save sidebar preference.");
      }
    })();
  });

  document.querySelector("#printBtn")?.addEventListener("click", () => {
    state.drawer = { type: "print" };
    renderApp();
  });

  document.querySelector("#printClientsBtn")?.addEventListener("click", () => {
    state.drawer = { type: "print-clients" };
    renderApp();
  });

  document.querySelector("#printSuppliersBtn")?.addEventListener("click", () => {
    state.drawer = { type: "print-suppliers" };
    renderApp();
  });

  document.querySelector("#printOutstandingPanelBtn")?.addEventListener("click", () => {
    state.drawer = { type: "print" };
    renderApp();
  });

  document.querySelector("#refreshBtn")?.addEventListener("click", async () => {
    await refreshData();
    toast("Data refreshed.");
  });

  document.querySelector("#logoutBtn")?.addEventListener("click", async () => {
    await api("/api/auth/logout", { method: "POST", body: "{}" });
    setSessionToken("");
    state.user = null;
    state.invoices = [];
    state.clients = [];
    state.suppliers = [];
    state.summary = null;
    state.googleAccounts = [];
    state.authGoogleOpen = false;
    renderAuth();
  });

  document.querySelectorAll("[data-theme-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      void (async () => {
        state.theme = button.dataset.themeChoice;
        localStorage.setItem("finflow_theme", state.theme);
        applyTheme();
        renderApp();
        try {
          await saveUserPreferences({ theme: state.theme });
          toast("Theme updated.");
        } catch {
          toast("Theme changed locally, but could not be saved.");
        }
      })();
    });
  });

  document.querySelectorAll("[data-controls-view]").forEach((toolbar) => {
    const view = toolbar.dataset.controlsView;
    toolbar.querySelector('[data-control="search"]')?.addEventListener("input", (event) => {
      updateControls(view, { search: event.target.value });
      renderApp();
    });
    toolbar.querySelector('[data-control="filter"]')?.addEventListener("change", (event) => {
      updateControls(view, { filter: event.target.value });
      renderApp();
    });
    toolbar.querySelector('[data-control="sort"]')?.addEventListener("change", (event) => {
      updateControls(view, { sort: event.target.value });
      renderApp();
    });
    toolbar.querySelector('[data-control="fromDate"]')?.addEventListener("change", (event) => {
      updateControls(view, { fromDate: event.target.value });
      renderApp();
    });
    toolbar.querySelector('[data-control="toDate"]')?.addEventListener("change", (event) => {
      updateControls(view, { toDate: event.target.value });
      renderApp();
    });
  });

  document.querySelector(".js-close")?.addEventListener("click", () => {
    state.drawer = null;
    renderApp();
  });

  document.querySelector("#selectAllPrintClients")?.addEventListener("click", () => {
    document.querySelectorAll('#printForm input[name="clients"]').forEach((input) => {
      input.checked = true;
    });
  });

  document.querySelector("#clearPrintClients")?.addEventListener("click", () => {
    document.querySelectorAll('#printForm input[name="clients"]').forEach((input) => {
      input.checked = false;
    });
  });

  document.querySelector("#selectAllPrintColumns")?.addEventListener("click", () => {
    document.querySelectorAll('#printForm input[name="columns"]').forEach((input) => {
      input.checked = true;
    });
  });

  document.querySelector("#clearPrintColumns")?.addEventListener("click", () => {
    document.querySelectorAll('#printForm input[name="columns"]').forEach((input) => {
      input.checked = false;
    });
  });

  document.querySelector("#selectAllClientDirectory")?.addEventListener("click", () => {
    document.querySelectorAll('#printClientsForm input[name="clients"]').forEach((input) => {
      input.checked = true;
    });
  });

  document.querySelector("#clearClientDirectory")?.addEventListener("click", () => {
    document.querySelectorAll('#printClientsForm input[name="clients"]').forEach((input) => {
      input.checked = false;
    });
  });

  document.querySelector("#selectAllSupplierDirectory")?.addEventListener("click", () => {
    document.querySelectorAll('#printSuppliersForm input[name="suppliers"]').forEach((input) => {
      input.checked = true;
    });
  });

  document.querySelector("#clearSupplierDirectory")?.addEventListener("click", () => {
    document.querySelectorAll('#printSuppliersForm input[name="suppliers"]').forEach((input) => {
      input.checked = false;
    });
  });

  document.querySelector("#invoiceForm")?.addEventListener("submit", handleInvoiceSubmit);
  document.querySelector("#clientForm")?.addEventListener("submit", handleClientSubmit);
  document.querySelector("#supplierForm")?.addEventListener("submit", handleSupplierSubmit);
  document.querySelector("#paymentForm")?.addEventListener("submit", handlePaymentSubmit);
  document.querySelector("#printForm")?.addEventListener("submit", handlePrintSubmit);
  document.querySelector("#printClientsForm")?.addEventListener("submit", handleClientPrintSubmit);
  document.querySelector("#printSuppliersForm")?.addEventListener("submit", handleSupplierPrintSubmit);
  document.querySelector("#profileForm")?.addEventListener("submit", handleProfileSubmit);
  document.querySelector("#passwordForm")?.addEventListener("submit", handlePasswordSubmit);
  document.querySelector("#headerForm")?.addEventListener("submit", handleHeaderSubmit);
  document.querySelector("#removeHeaderBtn")?.addEventListener("click", handleHeaderRemove);
  document.querySelector("#deleteAccountBtn")?.addEventListener("click", handleDeleteAccount);
  bindRowEvents();
  bindClientEvents();
  bindSupplierEvents();
}

function bindRowEvents() {
  document.querySelectorAll(".js-edit-invoice").forEach((button) => {
    button.addEventListener("click", () => {
      state.drawer = { type: "invoice", invoiceId: button.dataset.id };
      renderApp();
    });
  });

  document.querySelectorAll(".js-pay").forEach((button) => {
    button.addEventListener("click", () => {
      state.drawer = { type: "payment", invoiceId: button.dataset.id };
      renderApp();
    });
  });

  document.querySelectorAll(".js-delete").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!confirm("Delete this invoice?")) return;
      await api(`/api/invoices/${button.dataset.id}`, { method: "DELETE" });
      await refreshData();
      toast("Invoice deleted.");
    });
  });

  document.querySelectorAll(".js-payment-letter").forEach((button) => {
    button.addEventListener("click", () => {
      const payment = getPaymentHistory()
        .find((entry) => entry.id === button.dataset.paymentId);
      const invoice = state.invoices.find((entry) => entry.id === button.dataset.invoiceId);
      if (!payment || !invoice) return;
      clearPrintState();
      state.paymentLetter = buildPaymentLetterState(payment, invoice);
      runPrintJob();
    });
  });

  document.querySelectorAll(".js-email-payment-letter").forEach((button) => {
    button.addEventListener("click", async () => {
      const payment = getPaymentHistory().find((entry) => entry.id === button.dataset.paymentId);
      const invoice = state.invoices.find((entry) => entry.id === button.dataset.invoiceId);
      if (!payment || !invoice) return;
      const letter = buildPaymentLetterState(payment, invoice);
      clearPrintState();
      state.paymentLetter = letter;
      state.drawer = { type: "payment-letter-email", letter, toEmail: "" };
      renderApp();
    });
  });

  document.querySelector("#emailPaymentLetterBtn")?.addEventListener("click", () => {
    state.drawer = { type: "payment-letter-email", letter: state.paymentLetter, toEmail: "" };
    renderApp();
  });

  document.querySelector("#paymentLetterEmailForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const message = document.querySelector("#drawerMessage");
    const toEmail = String(form.get("toEmail") || "").trim();
    const letter = state.drawer?.letter || state.paymentLetter;
    try {
      if (!letter) throw new Error("Payment letter is not available.");
      message.textContent = "";
      if (!state.gmailIntegration?.connected) {
        throw new Error("Connect Google Mail once to create a Gmail draft with the payment letter PDF attached.");
      }
      const draft = await openPaymentLetterDraft(letter, toEmail);
      state.drawer = null;
      renderApp();
      toast(`Opened Gmail draft for ${draft.toEmail} with the payment letter PDF attached.`);
    } catch (error) {
      message.textContent = error.message;
    }
  });

  document.querySelector("#connectGoogleMailFromDrawer")?.addEventListener("click", async () => {
    const message = document.querySelector("#drawerMessage");
    try {
      if (message) message.textContent = "";
      await connectGoogleMail();
      if (message) {
        message.textContent = "Complete Google Mail connection in the popup, then open the Gmail draft here.";
      }
    } catch (error) {
      if (message) message.textContent = error.message;
    }
  });

  document.querySelectorAll(".js-print-client-outstanding").forEach((button) => {
    button.addEventListener("click", () => {
      state.drawer = {
        type: "print",
        clients: [button.dataset.clientName],
        columns: getStoredPrintColumns(),
      };
      renderApp();
    });
  });
}

function bindClientEvents() {
  document.querySelectorAll(".js-edit-client").forEach((button) => {
    button.addEventListener("click", () => {
      state.drawer = { type: "client", clientId: button.dataset.id };
      renderApp();
    });
  });

  document.querySelectorAll(".js-delete-client").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!confirm("Delete this client? Existing invoices will keep their client name text.")) return;
      await api(`/api/clients/${button.dataset.id}`, { method: "DELETE" });
      await refreshData();
      toast("Client deleted.");
    });
  });
}

function bindSupplierEvents() {
  document.querySelectorAll(".js-edit-supplier").forEach((button) => {
    button.addEventListener("click", () => {
      state.drawer = { type: "supplier", supplierId: button.dataset.id };
      renderApp();
    });
  });

  document.querySelectorAll(".js-delete-supplier").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!confirm("Delete this factory? Existing invoices will keep their factory name text.")) return;
      await api(`/api/suppliers/${button.dataset.id}`, { method: "DELETE" });
      await refreshData();
      toast("Factory deleted.");
    });
  });
}

async function handleInvoiceSubmit(event) {
  event.preventDefault();
  const message = document.querySelector("#drawerMessage");
  try {
    const body = Object.fromEntries(new FormData(event.currentTarget).entries());
    const isEditing = Boolean(state.drawer?.invoiceId);
    await api(isEditing ? `/api/invoices/${state.drawer.invoiceId}` : "/api/invoices", {
      method: isEditing ? "PATCH" : "POST",
      body: JSON.stringify(body),
    });
    state.drawer = null;
    await refreshData();
    toast(isEditing ? "Invoice updated." : "Invoice created.");
  } catch (error) {
    message.textContent = error.message;
  }
}

async function handleClientSubmit(event) {
  event.preventDefault();
  const message = document.querySelector("#drawerMessage");
  try {
    const body = Object.fromEntries(new FormData(event.currentTarget).entries());
    const isEditing = Boolean(state.drawer?.clientId);
    await api(isEditing ? `/api/clients/${state.drawer.clientId}` : "/api/clients", {
      method: isEditing ? "PATCH" : "POST",
      body: JSON.stringify(body),
    });
    state.drawer = null;
    state.view = "clients";
    await refreshData();
    toast(isEditing ? "Client updated." : "Client added.");
  } catch (error) {
    message.textContent = error.message;
  }
}

async function handleSupplierSubmit(event) {
  event.preventDefault();
  const message = document.querySelector("#drawerMessage");
  try {
    const body = Object.fromEntries(new FormData(event.currentTarget).entries());
    const isEditing = Boolean(state.drawer?.supplierId);
    await api(isEditing ? `/api/suppliers/${state.drawer.supplierId}` : "/api/suppliers", {
      method: isEditing ? "PATCH" : "POST",
      body: JSON.stringify(body),
    });
    state.drawer = null;
    state.view = "suppliers";
    await refreshData();
    toast(isEditing ? "Factory updated." : "Factory added.");
  } catch (error) {
    message.textContent = error.message;
  }
}

async function handlePasswordSubmit(event) {
  event.preventDefault();
  const message = document.querySelector("#passwordMessage");
  try {
    const body = Object.fromEntries(new FormData(event.currentTarget).entries());
    await api("/api/auth/password", { method: "POST", body: JSON.stringify(body) });
    event.currentTarget.reset();
    message.textContent = "";
    toast("Password changed.");
  } catch (error) {
    message.textContent = error.message;
  }
}

async function handleProfileSubmit(event) {
  event.preventDefault();
  const message = document.querySelector("#profileMessage");
  try {
    const body = Object.fromEntries(new FormData(event.currentTarget).entries());
    const { user } = await api("/api/auth/profile", { method: "POST", body: JSON.stringify(body) });
    state.user = user;
    syncPreferenceStateFromUser();
    if (message) message.textContent = "";
    renderApp();
    toast("User details updated.");
  } catch (error) {
    if (message) message.textContent = error.message;
  }
}

async function handleHeaderSubmit(event) {
  event.preventDefault();
  const message = document.querySelector("#headerMessage");
  const fileInput = document.querySelector("#headerImageFile");
  try {
    message.textContent = "";
    const file = fileInput?.files?.[0];
    if (!file) {
      message.textContent = "Choose a header image first.";
      return;
    }
    const headerImage = await readFileAsDataUrl(file);
    const { user } = await api("/api/auth/header", {
      method: "POST",
      body: JSON.stringify({ headerImage }),
    });
    state.user = user;
    syncPreferenceStateFromUser();
    renderApp();
    toast("Payment letter header updated.");
  } catch (error) {
    message.textContent = error.message;
  }
}

async function handleHeaderRemove() {
  const message = document.querySelector("#headerMessage");
  try {
    if (message) message.textContent = "";
    const { user } = await api("/api/auth/header", {
      method: "POST",
      body: JSON.stringify({ removeHeader: true }),
    });
    state.user = user;
    syncPreferenceStateFromUser();
    renderApp();
    toast("Payment letter header removed.");
  } catch (error) {
    if (message) message.textContent = error.message;
  }
}

async function handleDeleteAccount() {
  const message = document.querySelector("#deleteAccountMessage");
  const confirmed = window.confirm("Delete this account permanently? This will remove all invoices, clients, factories, payments, and account details for this login.");
  if (!confirmed) return;
  try {
    if (message) message.textContent = "";
    const workspaceCacheKey = getWorkspaceCacheKey();
    await api("/api/auth/account", { method: "DELETE" });
    if (workspaceCacheKey) localStorage.removeItem(workspaceCacheKey);
    setSessionToken("");
    state.user = null;
    state.invoices = [];
    state.clients = [];
    state.suppliers = [];
    state.summary = null;
    state.googleAccounts = [];
    state.authGoogleOpen = false;
    state.authRecoveryOpen = false;
    state.drawer = null;
    toast("Account deleted.");
    renderAuth();
  } catch (error) {
    if (message) message.textContent = error.message;
  }
}

async function handlePaymentSubmit(event) {
  event.preventDefault();
  const message = document.querySelector("#drawerMessage");
  try {
    const body = Object.fromEntries(new FormData(event.currentTarget).entries());
    const paymentAmount = Number(body.amount);
    const paidAt = body.paidAt || new Date().toISOString().slice(0, 10);
    const debitAmount = Number(body.debitAmount || 0);
    const { invoice } = await api(`/api/invoices/${state.drawer.invoiceId}/payments`, { method: "POST", body: JSON.stringify(body) });
    clearPrintState();
    state.paymentLetter = {
      clientName: invoice.clientName,
      supplierName: invoice.supplierName,
      invoiceNo: invoice.invoiceNo,
      issueDate: invoice.issueDate,
      invoiceAmount: invoice.amount,
      paidAmount: paymentAmount,
      totalPaid: invoice.paid,
      balanceRemaining: invoice.balance,
      status: invoice.status,
      paidAt,
      bankName: body.bankName || "",
      debitAmount,
      note: body.note || "",
    };
    state.drawer = null;
    await refreshData();
    toast("Payment recorded.");
    runPrintJob();
  } catch (error) {
    message.textContent = error.message;
  }
}

function handlePrintSubmit(event) {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const selectedClients = formData.getAll("clients");
  const selectedColumns = formData.getAll("columns");
  const invoices = state.invoices
    .filter((invoice) => invoice.balance > 0 && selectedClients.includes(clientName(invoice)))
    .sort((a, b) => clientName(a).localeCompare(clientName(b)) || new Date(a.dueDate) - new Date(b.dueDate));
  if (!invoices.length) {
    document.querySelector("#drawerMessage").textContent = "Select at least one client name with outstanding balance.";
    return;
  }
  if (!selectedColumns.length) {
    document.querySelector("#drawerMessage").textContent = "Select at least one column for the print report.";
    return;
  }
  clearPrintState();
  state.printReportInvoices = invoices;
  state.printReportColumns = selectedColumns;
  storePrintColumns(selectedColumns);
  void saveUserPreferences({ printColumns: selectedColumns }).catch(() => {
    toast("Print column choices were saved locally only.");
  });
  state.printReportTitle =
    selectedClients.length === 1 ? `${selectedClients[0]} Outstanding Report` : "FinFlow Outstanding Report";
  state.drawer = null;
  runPrintJob();
}

function handleClientPrintSubmit(event) {
  event.preventDefault();
  const selectedClients = new FormData(event.currentTarget).getAll("clients");
  if (!selectedClients.length) {
    document.querySelector("#drawerMessage").textContent = "Select at least one client to print.";
    return;
  }
  clearPrintState();
  state.printClientDetails = selectedClients;
  state.drawer = null;
  runPrintJob();
}

function handleSupplierPrintSubmit(event) {
  event.preventDefault();
  const selectedSuppliers = new FormData(event.currentTarget).getAll("suppliers");
  if (!selectedSuppliers.length) {
    document.querySelector("#drawerMessage").textContent = "Select at least one factory to print.";
    return;
  }
  clearPrintState();
  state.printSupplierDetails = selectedSuppliers;
  state.drawer = null;
  runPrintJob();
}

window.addEventListener("afterprint", () => {
  if (!state.printReportInvoices && !state.printClientDetails && !state.printSupplierDetails && !state.paymentLetter) return;
  clearPrintState();
  renderApp();
});

window.addEventListener("message", async (event) => {
  if (event.data?.type !== "finflow:gmail-connected") return;
  try {
    await refreshData();
    toast("Gmail connected.");
  } catch {
    toast("Gmail connected. Refresh FinFlow if the status does not update.");
  }
});

boot();
