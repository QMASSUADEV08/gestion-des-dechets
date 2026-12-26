
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000",
  // Évite qu'une requête (notamment la connexion si MySQL ne répond pas)
  // laisse l'interface bloquée indéfiniment.
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("abidjan_session");
      window.dispatchEvent(new Event("abidjan:session-expired"));
    }
    return Promise.reject(error);
  },
);

export default api;
