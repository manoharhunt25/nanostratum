import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, readStoredUser, storeUser } from "../lib/api";

const AppContext = createContext(null);
const CART_KEY = "cart";

const readCart = () => {
  try {
    const c = JSON.parse(localStorage.getItem(CART_KEY));
    return Array.isArray(c) ? c : [];
  } catch {
    return [];
  }
};

export default function AppProvider({ children }) {
  const [user, setUserState] = useState(readStoredUser);
  const [cart, setCart] = useState(readCart);
  const [ownedIds, setOwnedIds] = useState([]);
  // Titles taken out of the cart after login, with the reason, for the cart page to show
  const [cartNotice, setCartNotice] = useState([]);

  // Messaging state, shared with the chat components
  const [selectedChat, setSelectedChat] = useState();
  const [chats, setChats] = useState([]);
  const [notification, setNotification] = useState([]);

  const setUser = useCallback((u) => {
    storeUser(u);
    setUserState(u);
  }, []);

  const logout = useCallback(() => {
    storeUser(null);
    setUserState(null);
    setSelectedChat(undefined);
    setChats([]);
    setNotification([]);
    setOwnedIds([]);
    setCartNotice([]);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore: cart just won't survive a reload
    }
  }, [cart]);

  const refreshOwned = useCallback(async () => {
    if (!user) return setOwnedIds([]);
    try {
      const { data } = await api.get("/api/orders/owned");
      setOwnedIds(data);
    } catch {
      setOwnedIds([]);
    }
  }, [user]);

  useEffect(() => {
    refreshOwned();
  }, [refreshOwned]);

  // A cart filled while logged out can hold the user's own designs or ones they
  // already bought. Take those out once we know who the user is.
  useEffect(() => {
    if (!user) return;
    const removed = [];
    for (const i of cart) {
      if (i.architectId && i.architectId === user._id) removed.push({ id: i._id, title: i.title, reason: "it's your own design" });
      else if (ownedIds.includes(i._id)) removed.push({ id: i._id, title: i.title, reason: "you already own it" });
    }
    if (!removed.length) return;
    const ids = removed.map((r) => r.id);
    setCart((c) => c.filter((i) => !ids.includes(i._id)));
    setCartNotice((n) => [...n, ...removed]);
  }, [user, ownedIds, cart]);
  const dismissCartNotice = useCallback(() => setCartNotice([]), []);

  // Cart items: { _id, title, price, image, architectId, architectName, customization }
  const addToCart = useCallback((design) => {
    setCart((c) =>
      c.some((i) => i._id === design._id)
        ? c
        : [
            ...c,
            {
              _id: design._id,
              title: design.title,
              price: design.price,
              image: design.images && design.images[0],
              architectId: design.architect && (design.architect._id || design.architect),
              architectName: design.architect && (design.architect.company || design.architect.name),
              customization: "",
            },
          ]
    );
  }, []);
  const removeFromCart = useCallback((id) => setCart((c) => c.filter((i) => i._id !== id)), []);
  const setCustomization = useCallback(
    (id, text) => setCart((c) => c.map((i) => (i._id === id ? { ...i, customization: text } : i))),
    []
  );
  const clearCart = useCallback(() => setCart([]), []);

  const value = useMemo(
    () => ({
      user,
      setUser,
      logout,
      cart,
      addToCart,
      removeFromCart,
      setCustomization,
      clearCart,
      cartNotice,
      dismissCartNotice,
      ownedIds,
      refreshOwned,
      selectedChat,
      setSelectedChat,
      chats,
      setChats,
      notification,
      setNotification,
    }),
    [user, setUser, logout, cart, addToCart, removeFromCart, setCustomization, clearCart, cartNotice, dismissCartNotice, ownedIds, refreshOwned, selectedChat, chats, notification]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
