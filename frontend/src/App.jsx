import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import Navbar from "./components/Navbar";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import TiendaPage from "./pages/TiendaPage";
import CotizarPage from "./pages/CotizarPage";
import CarritoPage from "./pages/CarritoPage";
import MisPedidosPage from "./pages/MisPedidosPage";
import AdminPage from "./pages/AdminPage";

function PantallaCarga() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-muted">
      <Loader2 className="w-6 h-6 text-accent animate-spin" />
      <span className="text-xs">Verificando sesión...</span>
    </div>
  );
}

function RutaProtegida({ children, soloAdmin = false }) {
  const { usuario, cargando, esAdmin } = useAuth();
  if (cargando) return <PantallaCarga />;
  if (!usuario) return <Navigate to="/login" replace />;
  if (soloAdmin && !esAdmin) return <Navigate to="/" replace />;
  return children;
}

function RutaSoloCliente({ children }) {
  const { cargando, esAdmin } = useAuth();
  if (cargando) return <PantallaCarga />;
  if (esAdmin) return <Navigate to="/admin" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <div className="min-h-screen flex flex-col bg-dominant text-ink">
            <Navbar />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/registro" element={<RegisterPage />} />
                <Route path="/tienda" element={<TiendaPage />} />
                <Route path="/cotizar" element={<CotizarPage />} />
                <Route
                  path="/carrito"
                  element={
                    <RutaSoloCliente>
                      <CarritoPage />
                    </RutaSoloCliente>
                  }
                />
                <Route
                  path="/mis-pedidos"
                  element={
                    <RutaProtegida>
                      <MisPedidosPage />
                    </RutaProtegida>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <RutaProtegida soloAdmin>
                      <AdminPage />
                    </RutaProtegida>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
          </div>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}