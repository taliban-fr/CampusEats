import axios from "axios";

export const api = axios.create({
  baseURL: "/api/v1",
  withCredentials: true,
  xsrfCookieName: "csrftoken",     // Django's cookie name
  xsrfHeaderName: "X-CSRFToken",   // Django's header name
});

/** Turn a DRF error response into one readable sentence. */
export function errorMessage(err, fallback = "Something went wrong. Please try again.") {
  const data = err?.response?.data;
  if (!data || typeof data !== "object") return fallback;
  if (data.detail) return data.detail;
  const first = Object.values(data).flat()[0];
  return typeof first === "string" ? first : fallback;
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