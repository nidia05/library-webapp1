import axios from "axios";

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || "http://localhost:5000/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const setAuthToken = (token) => {
  if (token) {
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    try {
      localStorage.setItem("token", token);
    } catch (e) {
      // ignore localStorage errors
    }
  } else {
    delete api.defaults.headers.common["Authorization"];
    try {
      localStorage.removeItem("token");
    } catch (e) {
      // ignore localStorage errors
    }
  }
};

// initialize from localStorage if present
try {
  const saved = localStorage.getItem("token");
  if (saved) {
    api.defaults.headers.common["Authorization"] = `Bearer ${saved}`;
  }
} catch (e) {
  // ignore
}

export default api;
