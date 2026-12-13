import axios from "axios";

const baseURL = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(/\/+$/, "");

export const api = axios.create({
  baseURL,
  withCredentials: true,
});

let csrfToken = null;

async function ensureCsrfToken(forceRefresh = false) {
  if (csrfToken && !forceRefresh) return csrfToken;
  const { data } = await axios.get(`${baseURL}/auth/csrf/`, { withCredentials: true });
  csrfToken = data.csrfToken;
  return csrfToken;
}

api.interceptors.request.use(async (config) => {
  const method = (config.method || "get").toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    config.headers["X-CSRFToken"] = await ensureCsrfToken();
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    const url = response.config?.url || "";
    if (/\/auth\/(login|register|logout)\/?$/.test(url)) {
      csrfToken = null; // Django rotates the CSRF secret when session auth state changes
    }
    return response;
  },
  async (error) => {
    const original = error.config;
    const detail = error.response?.data?.detail || "";
    if (
      error.response?.status === 403 &&
      /csrf/i.test(detail) &&
      original &&
      !original._csrfRetried
    ) {
      original._csrfRetried = true;
      original.headers["X-CSRFToken"] = await ensureCsrfToken(true);
      return api(original);
    }
    return Promise.reject(error);
  }
);

/** Turn a DRF error response into one readable sentence. */
export function errorMessage(err, fallback = "Something went wrong. Please try again.") {
  const data = err?.response?.data;
  if (!data || typeof data !== "object") return fallback;
  if (data.detail) return data.detail;
  const first = Object.values(data).flat()[0];
  return typeof first === "string" ? first : fallback;
}

/** Turn a DRF error response into { field: "message" } (lists are joined into one sentence). */
export function fieldErrors(err) {
  const data = err?.response?.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) return {};
  const out = {};
  for (const [key, value] of Object.entries(data)) {
    out[key] = Array.isArray(value) ? value.join(" ") : String(value);
  }
  return out;
}

/* ---- Menu ---- */
export const getMenuItems = (params) => api.get("/menu/items/", { params }).then((r) => r.data);
export const getCategories = () => api.get("/menu/categories/").then((r) => r.data);

/* ---- Auth ---- */
export const fetchCsrf = () => api.get("/auth/csrf/");
export const getMe = () => api.get("/auth/me/").then((r) => r.data.user);
export const registerUser = (data) => api.post("/auth/register/", data).then((r) => r.data.user);
export const loginUser = (data) => api.post("/auth/login/", data).then((r) => r.data.user);
export const logoutUser = () => api.post("/auth/logout/");

/* ---- Delivery and orders ---- */
const asList = (data) => (Array.isArray(data) ? data : data.results ?? []);

export const getResidences = () => api.get("/delivery/residences/").then((r) => asList(r.data));
export const createOrder = (payload) => api.post("/orders/", payload).then((r) => r.data);
export const getOrders = () => api.get("/orders/").then((r) => asList(r.data));
export const getOrder = (reference) => api.get(`/orders/${reference}/`).then((r) => r.data);
export const getDeliveryArea = () => api.get("/delivery/area/").then((r) => r.data);

/* ---- Payments ---- */
export const initiatePayment = (payload) => api.post("/payments/initiate/", payload).then((r) => r.data);
export const getPaymentStatus = (id) => api.get(`/payments/${id}/status/`).then((r) => r.data);

/* ---- Staff ---- */
export const getStaffDashboard = () => api.get("/staff/dashboard/").then((r) => r.data);
export const getStaffOrders = (params) => api.get("/staff/orders/", { params }).then((r) => r.data);
export const getStaffOrder = (reference) => api.get(`/staff/orders/${reference}/`).then((r) => r.data);
export const changeOrderStatus = (reference, status) =>
  api.post(`/staff/orders/${reference}/transition/`, { status }).then((r) => r.data);
export const markCashReceived = (reference) =>
  api.post(`/staff/orders/${reference}/mark-paid/`).then((r) => r.data);

export const getRiders = () => api.get("/staff/riders/").then((r) => r.data);
export const assignRider = (reference, rider) =>
  api.post(`/staff/orders/${reference}/assign-rider/`, { rider }).then((r) => r.data);
export const changeDeliveryStatus = (reference, status) =>
  api.post(`/staff/orders/${reference}/delivery-status/`, { status }).then((r) => r.data);