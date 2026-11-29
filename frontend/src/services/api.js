import axios from "axios";

export const api = axios.create({
  baseURL: "/api/v1",
  withCredentials: true,
});

export const getMenuItems = (params) =>
  api.get("/menu/items/", { params }).then((r) => r.data);

export const getCategories = () =>
  api.get("/menu/categories/").then((r) => r.data);