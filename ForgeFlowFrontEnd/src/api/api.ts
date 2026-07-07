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

// Attach the current access token to every outgoing request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("authToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auto-refresh the access token on 401, then retry the original request.
// Multiple concurrent 401s are queued and all resolved once the refresh completes.
let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

function onRefreshed(token: string) {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as typeof error.config & { _isRetry?: boolean };

    if (error.response?.status !== 401 || originalRequest._isRetry) {
      return Promise.reject(error);
    }

    const refreshToken = localStorage.getItem("refreshToken");
    if (!refreshToken) {
      return Promise.reject(error);
    }

    originalRequest._isRetry = true;

    // If a refresh is already in flight, queue this request until it resolves.
    if (isRefreshing) {
      return new Promise((resolve) => {
        refreshSubscribers.push((newToken: string) => {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          resolve(api(originalRequest));
        });
      });
    }

    isRefreshing = true;

    try {
      const { data } = await axios.post<{ access: string }>(
        `${apiBaseURL}/auth/refresh/`,
        { refresh: refreshToken }
      );
      const newToken = data.access;
      localStorage.setItem("authToken", newToken);
      onRefreshed(newToken);

      originalRequest.headers.Authorization = `Bearer ${newToken}`;
      return api(originalRequest);
    } catch {
      // Refresh itself failed — clear tokens so the app can re-prompt login.
      localStorage.removeItem("authToken");
      localStorage.removeItem("refreshToken");
      return Promise.reject(error);
    } finally {
      isRefreshing = false;
    }
  }
);

export default api;
