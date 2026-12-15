// Base URL of the backend (REST API, Socket.IO and design images).
// Set VITE_API_URL in client/.env to point at another server; it is read at
// build time, so restart `npm run dev` or rebuild after changing it.
export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/+$/, "");

// Turns a server path such as /uploads/images/x.png into a full URL
export const assetUrl = (p) => (!p ? "" : /^https?:\/\//.test(p) ? p : `${API_URL}${p}`);
