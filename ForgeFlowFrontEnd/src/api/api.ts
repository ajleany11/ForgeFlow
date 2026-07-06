import axios from "axios";
import { DEFAULT_API_BASE_URL, resolveApiBaseUrl } from "./apiBaseUrl";

const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL;
const apiBaseURL = resolveApiBaseUrl(rawApiBaseUrl);

if (!rawApiBaseUrl) {
  console.warn(
    `VITE_API_BASE_URL is not defined. Falling back to ${DEFAULT_API_BASE_URL}`
  );
}

const api = axios.create({
  baseURL: apiBaseURL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("authToken");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;
