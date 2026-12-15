import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import io from "socket.io-client";
import { useApp } from "../context/AppProvider";
import { API_URL } from "../config";

// Keeps the navbar's unread count live on every page except /messages,
// where the chat view itself handles incoming messages.
export default function NotificationListener() {
  const { user, setNotification } = useApp();
  const { pathname } = useLocation();
  const active = Boolean(user) && pathname !== "/messages";

  useEffect(() => {
    if (!active) return undefined;
    const socket = io(API_URL, { auth: { token: user.token } });
    socket.emit("setup");
    const onMessage = (m) =>
      setNotification((prev) => (prev.some((n) => n._id === m._id) ? prev : [m, ...prev]));
    socket.on("message recieved", onMessage);
    return () => {
      socket.off("message recieved", onMessage);
      socket.disconnect();
    };
  }, [active, user, setNotification]);

  return null;
}
