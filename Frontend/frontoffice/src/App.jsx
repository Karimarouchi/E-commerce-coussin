import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ToastContainer, Slide } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import { AppearanceProvider } from './context/AppearanceContext'
import { CartProvider } from './context/CartContext'
import { PageContentProvider } from './context/PageContentContext'
import { WishlistProvider } from './context/WishlistContext'
import Favorites from './pages/Favorites'
import { ToastClose, ToastIcon } from './components/ui/Toasts'
import Layout from './components/layout/Layout'
import ScrollToTop from './components/ScrollToTop'
import Home from './pages/Home'
import Cart from './pages/Cart'
import Profile from './pages/Profile'
import Products from './pages/Products'
import ProductDetail from './pages/ProductDetail'
import Login from './pages/Login'
import Signup from './pages/Signup'

export default function App() {
  return (
    <AppearanceProvider>
      <CartProvider>
      <PageContentProvider>
      <WishlistProvider>
      <BrowserRouter>
        <ScrollToTop />
        <ToastContainer
          position="bottom-right"
          autoClose={3200}
          transition={Slide}
          icon={ToastIcon}
          closeButton={ToastClose}
          newestOnTop
          limit={3}
          draggable
          pauseOnFocusLoss={false}
          className="maloo-toasts"
        />
        <Routes>
          {/* Auth pages — no header/footer */}
          <Route path="/login" element={<Login />} />
          <Route path="/inscription" element={<Signup />} />

          {/* Main layout with header/footer — Home is the default entry page */}
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="/" element={<Home />} />
            <Route path="/accueil" element={<Navigate to="/" replace />} />
            <Route path="/home" element={<Navigate to="/" replace />} />
            <Route path="/panier" element={<Cart />} />
            <Route path="/favoris" element={<Favorites />} />
            <Route path="/profil" element={<Profile />} />
            <Route path="/produits" element={<Products />} />
            <Route path="/produits/:categorySlug" element={<Products />} />
            <Route path="/produits/:categorySlug/:subCategorySlug" element={<Products />} />
            <Route path="/collection/:collectionSlug" element={<Products />} />
            <Route path="/produit/:slug" element={<ProductDetail />} />
            {/* Unknown URLs → Home (prod entry) */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
      </WishlistProvider>
      </PageContentProvider>
      </CartProvider>
    </AppearanceProvider>
  )
}
