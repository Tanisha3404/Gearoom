import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { AdminRoute, ProtectedRoute } from './routes/ProtectedRoute.jsx';
import StoreLayout from './layouts/StoreLayout.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import AdminProductForm from './pages/admin/ProductForm.jsx';
import AdminOrderDetail from './pages/admin/OrderDetail.jsx';
import { CartProvider } from './context/CartContext.jsx';
import OrderDetail from './pages/store/OrderDetail.jsx';
import { WishlistProvider } from './context/WishlistContext.jsx';
import { GarageProvider } from './context/GarageContext.jsx';

// store
import Home from './pages/store/Home.jsx';
import Products from './pages/store/Products.jsx';
import ProductDetail from './pages/store/ProductDetail.jsx';
import Cart from './pages/store/Cart.jsx';
import Checkout from './pages/store/Checkout.jsx';
import OrderSuccess from './pages/store/OrderSuccess.jsx';
import Orders from './pages/store/Orders.jsx';
import Account from './pages/store/Account.jsx';
import Garage from './pages/store/Garage.jsx';
import Wishlist from './pages/store/Wishlist.jsx';
import About from './pages/store/About.jsx';
import Contact from './pages/store/Contact.jsx';
// auth
import Login from './pages/auth/Login.jsx';
import Register from './pages/auth/Register.jsx';
import ForgotPassword from './pages/auth/ForgotPassword.jsx';
import ResetPassword from './pages/auth/ResetPassword.jsx';
// admin
import Dashboard from './pages/admin/Dashboard.jsx';
import AdminProducts from './pages/admin/Products.jsx';
import AdminCategories from './pages/admin/Categories.jsx';
import AdminVehicles from './pages/admin/Vehicles.jsx';
import AdminOrders from './pages/admin/Orders.jsx';
import AdminCustomers from './pages/admin/Customers.jsx';
import AdminCoupons from './pages/admin/Coupons.jsx';
import AdminReviews from './pages/admin/Reviews.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <AuthProvider>
      <GarageProvider>
        <WishlistProvider>
      <CartProvider>
      <Routes>
        {/* Storefront (customers + visitors) */}
        <Route element={<StoreLayout />}>
          <Route index element={<Home />} />
          <Route path="products" element={<Products />} />
          <Route path="products/:slug" element={<ProductDetail />} />
          <Route path="cart" element={<Cart />} />
          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password/:token" element={<ResetPassword />} />

          {/* needs login */}
          <Route element={<ProtectedRoute />}>
            <Route path="checkout" element={<Checkout />} />
            <Route path="order-success/:id" element={<OrderSuccess />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:id" element={<OrderDetail />} />
            <Route path="account" element={<Account />} />
            <Route path="garage" element={<Garage />} />
            <Route path="wishlist" element={<Wishlist />} />
          </Route>
        </Route>

        {/* Admin panel - separate layout, admin role only */}
        <Route path="admin" element={<AdminRoute />}>
          <Route element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="products" element={<AdminProducts />} />
            <Route path="products/new" element={<AdminProductForm />} />
            <Route path="products/:id" element={<AdminProductForm />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="vehicles" element={<AdminVehicles />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="orders/:id" element={<AdminOrderDetail />} />
            <Route path="customers" element={<AdminCustomers />} />
            <Route path="coupons" element={<AdminCoupons />} />
            <Route path="reviews" element={<AdminReviews />} />
          </Route>
        </Route>

        <Route path="home" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </CartProvider>
      </WishlistProvider>
      </GarageProvider>
    </AuthProvider>
  );
}
