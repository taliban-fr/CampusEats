import { BrowserRouter, Routes, Route } from "react-router-dom";
import AuthProvider from "./context/AuthProvider";
import CartProvider from "./context/CartProvider";
import RequireAuth from "./routes/RequireAuth";
import PublicLayout from "./layouts/PublicLayout";
import Home from "./pages/public/Home";
import Menu from "./pages/public/Menu";
import About from "./pages/public/About";
import Contact from "./pages/public/Contact";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import Cart from "./pages/customer/Cart";
import ComingSoon, { NotFound } from "./pages/public/ComingSoon";
import Checkout from "./pages/customer/Checkout";
import OrderDetail from "./pages/customer/OrderDetail";
import MyOrders from "./pages/customer/MyOrders";
import StaffLayout from "./layouts/StaffLayout";
import StaffDashboard from "./pages/staff/Dashboard";
import StaffOrders from "./pages/staff/Orders";
import StaffOrderDetail from "./pages/staff/OrderDetail";
import StaffDeliveries from "./pages/staff/Deliveries";
import StaffMenu from "./pages/staff/Menu";
import StaffMenuItemForm from "./pages/staff/MenuItemForm";
import StaffInventory from "./pages/staff/Inventory";

const MANAGER_ROLES = ["manager", "admin"];

const STAFF_ROLES = ["staff", "manager", "admin"];

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/menu" element={<Menu />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/cart" element={<Cart />} />

              <Route element={<RequireAuth />}>
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/orders/:reference" element={<OrderDetail />} />
                <Route path="/account" element={<ComingSoon title="My account" />} />
                <Route path="/account/orders" element={<MyOrders />} />
              </Route>

              <Route path="*" element={<NotFound />} />
            </Route>
              <Route element={<RequireAuth roles={STAFF_ROLES} />}>
              <Route element={<StaffLayout />}>
                <Route path="/staff" element={<StaffDashboard />} />
                <Route path="/staff/orders" element={<StaffOrders />} />
                <Route path="/staff/orders/:reference" element={<StaffOrderDetail />} />
                <Route path="/staff/deliveries" element={<StaffDeliveries />} />
                <Route element={<RequireAuth roles={MANAGER_ROLES} />}>
                  <Route path="/staff/menu" element={<StaffMenu />} />
                  <Route path="/staff/menu/items/new" element={<StaffMenuItemForm />} />
                  <Route path="/staff/menu/items/:id" element={<StaffMenuItemForm />} />
                  <Route path="/staff/inventory" element={<StaffInventory />} />
                </Route>
              </Route>
            </Route>
          </Routes>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}