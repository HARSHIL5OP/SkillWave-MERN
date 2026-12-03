import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export const resolveBackendAssetUrl = (url) => {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('/static/')) {
    return `${API_ORIGIN}${url}`;
  }
  return url;
};

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

// Request interceptor to attach JWT token
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle authorization errors
axiosInstance.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response && error.response.status === 401) {
      // If 401 Unauthorized, clear stale token if not already on login page
      if (window.location.pathname !== '/login' && window.location.pathname !== '/home') {
        localStorage.removeItem('token');
        localStorage.removeItem('userData');
      }
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
