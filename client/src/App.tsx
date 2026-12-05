import { Route, Routes } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import Home from '@/pages/Home';
import Collection from '@/pages/Collection';
import Search from '@/pages/Search';
import ProductPage from '@/pages/Product';
import Wishlist from '@/pages/Wishlist';
import Checkout from '@/pages/Checkout';
import Confirmation from '@/pages/Confirmation';
import TrackOrder from '@/pages/TrackOrder';
import { Login, Register } from '@/pages/AuthPages';
import Account from '@/pages/account/Account';
import { NotFound, PolicyPage, TheHouse } from '@/pages/Static';
import { AdminGuard } from '@/pages/admin/AdminLayout';
import Dashboard from '@/pages/admin/Dashboard';
import Products from '@/pages/admin/Products';
import ProductForm from '@/pages/admin/ProductForm';
import Categories from '@/pages/admin/Categories';
import HomeEditor from '@/pages/admin/HomeEditor';
import MediaLibrary from '@/pages/admin/MediaLibrary';
import { OrderDetail, OrdersList } from '@/pages/admin/Orders';
import { CustomerDetail, CustomersList } from '@/pages/admin/Customers';
import SettingsPage from '@/pages/admin/Settings';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="collections/:slug" element={<Collection />} />
        <Route path="search" element={<Search />} />
        <Route path="product/:slug" element={<ProductPage />} />
        <Route path="wishlist" element={<Wishlist />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="order-confirmation/:orderNumber" element={<Confirmation />} />
        <Route path="track-order" element={<TrackOrder />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="account/*" element={<Account />} />
        <Route path="the-house" element={<TheHouse />} />
        <Route path="pages/:key" element={<PolicyPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="admin" element={<AdminGuard />}>
        <Route index element={<Dashboard />} />
        <Route path="products" element={<Products />} />
        <Route path="products/:id" element={<ProductForm />} />
        <Route path="categories" element={<Categories />} />
        <Route path="homepage" element={<HomeEditor />} />
        <Route path="media" element={<MediaLibrary />} />
        <Route path="orders" element={<OrdersList />} />
        <Route path="orders/:id" element={<OrderDetail />} />
        <Route path="customers" element={<CustomersList />} />
        <Route path="customers/:id" element={<CustomerDetail />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  );
}
