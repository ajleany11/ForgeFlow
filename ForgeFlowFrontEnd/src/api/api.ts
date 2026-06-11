import axios from "axios";

const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL;
const defaultApiBaseUrl = "http://localhost:8000/api";

let apiBaseURL = defaultApiBaseUrl;

if (typeof rawApiBaseUrl === "string" && rawApiBaseUrl.length > 0) {
  try {
    apiBaseURL = new URL(rawApiBaseUrl).toString();
  } catch (error) {
    console.warn(
      `Invalid VITE_API_BASE_URL value "${rawApiBaseUrl}". Falling back to ${defaultApiBaseUrl}`
    );
  }
} else {
  console.warn(
    `VITE_API_BASE_URL is not defined. Falling back to ${defaultApiBaseUrl}`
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