import axios from "axios";

export const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

export const resolverMediaUrl = (ruta) => {
  if (!ruta) return null;
  if (ruta.startsWith("http://") || ruta.startsWith("https://")) return ruta;
  return `${API_ORIGIN}${ruta.startsWith("/") ? "" : "/"}${ruta}`;
};

const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("forge3d_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;