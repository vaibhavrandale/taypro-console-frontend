import { io } from "socket.io-client";

// 🔧 Use the correct backend URL
const backendURL =
  window.location.hostname === "localhost"
    ? "http://localhost:5500" // local dev
    : "https://console.taypro.in"; // production (force HTTPS)

const socket = io(backendURL, {
  path: "/socket.io", // must match Nginx/backend
  transports: ["websocket"],
  upgrade: false,
  autoConnect: true,
  secure: true, // ensure WSS
});

const siteRoomCount = new Map();

export function joinSiteRoom(siteId) {
  if (!siteId) return;
  const next = (siteRoomCount.get(siteId) || 0) + 1;
  siteRoomCount.set(siteId, next);
  if (next === 1) socket.emit("join_site_id_room", siteId);
}

export function leaveSiteRoom(siteId) {
  if (!siteId) return;
  const next = (siteRoomCount.get(siteId) || 1) - 1;
  if (next <= 0) {
    siteRoomCount.delete(siteId);
    socket.emit("leave_site_id_room", siteId);
    return;
  }
  siteRoomCount.set(siteId, next);
}

export default socket;
