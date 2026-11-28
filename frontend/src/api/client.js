import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export const TOKEN_STORAGE_KEY = 'ems_tokens';

export function getStoredTokens() {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredTokens(tokens) {
  if (!tokens) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } else {
    localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
  }
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  const tokens = getStoredTokens();
  if (tokens?.accessToken) {
    config.headers.Authorization = `Bearer ${tokens.accessToken}`;
  }
  return config;
});

let refreshPromise = null;

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      status !== 401 ||
      originalRequest?._retry ||
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/refresh') ||
      originalRequest?.url?.includes('/auth/accept-invite')
    ) {
      return Promise.reject(error);
    }

    const tokens = getStoredTokens();
    if (!tokens?.refreshToken) {
      setStoredTokens(null);
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = axios
          .post(`${API_BASE_URL}/auth/refresh`, { refreshToken: tokens.refreshToken })
          .then((res) => {
            const nextTokens = {
              accessToken: res.data.accessToken,
              refreshToken: res.data.refreshToken,
            };
            setStoredTokens(nextTokens);
            return nextTokens;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const nextTokens = await refreshPromise;
      originalRequest.headers.Authorization = `Bearer ${nextTokens.accessToken}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      setStoredTokens(null);
      window.dispatchEvent(new Event('ems:session-expired'));
      return Promise.reject(refreshError);
    }
  }
);

export default apiClient;
