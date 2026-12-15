import axios from "axios";
import { API_URL } from "../config";

const STORAGE_KEY = "userInfo";

export const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
  } catch {
    return null;
  }
};

export const storeUser = (user) => {
  try {
    if (user) localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private windows can block storage; the session then lasts until reload
  }
};

// One axios instance for the whole app. Adds the login token when there is one.
export const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const user = readStoredUser();
  if (user && user.token) config.headers.Authorization = `Bearer ${user.token}`;
  return config;
});

// Best human-readable message from a failed request
export const errorMessage = (error) =>
  (error && error.response && error.response.data && error.response.data.message) ||
  (typeof (error && error.response && error.response.data) === "string" && error.response.data) ||
  (error && error.message) ||
  "Something went wrong";
