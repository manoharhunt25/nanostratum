import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Layout from "./layout/Layout";
import { useApp } from "./context/AppProvider";
import Home from "./pages/Home";
import Designs from "./pages/Designs";
import DesignDetail from "./pages/DesignDetail";
import BuildPlanner from "./pages/BuildPlanner";
import Cart from "./pages/Cart";
import Orders from "./pages/Orders";
import Providers from "./pages/Providers";
import Dashboard from "./pages/Dashboard";
import DesignForm from "./pages/DesignForm";
import Messages from "./pages/Messages";
import Profile from "./pages/Profile";
import { Login, Register } from "./pages/Auth";
import NotFound from "./pages/NotFound";

// Sends signed-out visitors to /login, then back here after they sign in
function RequireAuth({ children, role }) {
  const { user } = useApp();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="designs" element={<Designs />} />
        <Route path="designs/:id" element={<DesignDetail />} />
        <Route path="designs/:id/plan" element={<BuildPlanner />} />
        <Route path="providers" element={<Providers />} />
        <Route path="cart" element={<Cart />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="orders" element={<RequireAuth><Orders /></RequireAuth>} />
        <Route path="profile" element={<RequireAuth><Profile /></RequireAuth>} />
        <Route path="dashboard" element={<RequireAuth role="architect"><Dashboard /></RequireAuth>} />
        <Route path="dashboard/designs/new" element={<RequireAuth role="architect"><DesignForm /></RequireAuth>} />
        <Route path="dashboard/designs/:id/edit" element={<RequireAuth role="architect"><DesignForm /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Route>
      {/* Messaging uses the full height of the window */}
      <Route element={<Layout fullHeight />}>
        <Route path="messages" element={<RequireAuth><Messages /></RequireAuth>} />
      </Route>
    </Routes>
  );
}
