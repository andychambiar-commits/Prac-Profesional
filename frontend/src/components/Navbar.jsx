import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Box,
  Store,
  Calculator,
  Package,
  LayoutDashboard,
  ShoppingCart,
  LogIn,
  LogOut,
  User,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

const linkClass = ({ isActive }) =>
  `flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
    isActive
      ? "bg-accent/15 text-accent border border-accent/30"
      : "text-muted hover:text-ink hover:bg-dominant/60"
  }`;

export default function Navbar() {
  const { usuario, esAdmin, logout } = useAuth();
  const { totalItems } = useCart();
  const navigate = useNavigate();
  const [menuAbierto, setMenuAbierto] = useState(false);

  const cerrarMenu = () => setMenuAbierto(false);

  const handleLogout = () => {
    logout();
    cerrarMenu();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-50 bg-secondary/95 backdrop-blur border-b border-surface-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Logo */}
        <Link to="/" onClick={cerrarMenu} className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-accent flex items-center justify-center text-dominant">
            <Box className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div className="leading-tight">
            <span className="font-bold text-ink tracking-tight block">
              Forge3D
            </span>
            <span className="text-[11px] uppercase tracking-widest text-muted block">
              Studio
            </span>
          </div>
        </Link>

        {/* Navegación Desktop */}
        <nav className="hidden md:flex items-center gap-1">
          <NavLink to="/tienda" className={linkClass}>
            <Store className="w-4 h-4" />
            <span>Catálogo</span>
          </NavLink>
          <NavLink to="/cotizar" className={linkClass}>
            <Calculator className="w-4 h-4" />
            <span>{esAdmin ? "Cotizaciones" : "Cotizar 3D"}</span>
          </NavLink>
          {usuario && (
            <NavLink to="/mis-pedidos" className={linkClass}>
              <Package className="w-4 h-4" />
              <span>{esAdmin ? "Pedidos y Pagos" : "Mis Pedidos"}</span>
            </NavLink>
          )}
          {esAdmin && (
            <NavLink to="/admin" className={linkClass}>
              <LayoutDashboard className="w-4 h-4" />
              <span>Panel Taller</span>
            </NavLink>
          )}
        </nav>

        {/* Acciones: Carrito (solo cliente/invitado), Cuenta y Botón Móvil */}
        <div className="flex items-center gap-2">
          {!esAdmin && (
            <Link
              to="/carrito"
              onClick={cerrarMenu}
              className="relative p-2 rounded-lg text-muted hover:text-ink hover:bg-dominant/60 transition-colors"
              title="Carrito híbrido"
            >
              <ShoppingCart className="w-5 h-5" />
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-accent text-dominant text-[11px] font-bold flex items-center justify-center">
                  {totalItems}
                </span>
              )}
            </Link>
          )}

          {/* Bloque cuenta en Desktop */}
          <div className="hidden md:flex items-center gap-2">
            {usuario ? (
              <div className="flex items-center gap-2 pl-2 border-l border-surface-border">
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-dominant border border-surface-border">
                  <User className="w-4 h-4 text-accent" />
                  <div className="text-xs leading-tight">
                    <p className="font-medium text-ink">{usuario.nombre}</p>
                    <p className="text-[10px] text-muted uppercase">
                      {esAdmin ? "Admin-Diseñador" : "Cliente"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 rounded-lg text-muted hover:text-ink hover:bg-dominant transition-colors cursor-pointer"
                  title="Cerrar sesión"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-dominant font-semibold text-sm transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Ingresar</span>
              </Link>
            )}
          </div>

          {/* Botón hamburguesa solo en celular */}
          <button
            type="button"
            onClick={() => setMenuAbierto((prev) => !prev)}
            className="md:hidden p-2 rounded-lg bg-dominant border border-surface-border text-ink hover:border-accent transition-colors cursor-pointer"
            aria-label={menuAbierto ? "Cerrar menú" : "Abrir menú"}
          >
            {menuAbierto ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Menú desplegable móvil */}
      {menuAbierto && (
        <div className="md:hidden bg-secondary border-t border-surface-border px-4 py-4 space-y-3">
          <nav className="flex flex-col gap-1.5">
            <NavLink to="/tienda" onClick={cerrarMenu} className={linkClass}>
              <Store className="w-4 h-4" />
              <span>Catálogo</span>
            </NavLink>
            <NavLink to="/cotizar" onClick={cerrarMenu} className={linkClass}>
              <Calculator className="w-4 h-4" />
              <span>{esAdmin ? "Cotizaciones" : "Cotizar 3D"}</span>
            </NavLink>
            {usuario && (
              <NavLink
                to="/mis-pedidos"
                onClick={cerrarMenu}
                className={linkClass}
              >
                <Package className="w-4 h-4" />
                <span>{esAdmin ? "Pedidos y Pagos" : "Mis Pedidos"}</span>
              </NavLink>
            )}
            {esAdmin && (
              <NavLink to="/admin" onClick={cerrarMenu} className={linkClass}>
                <LayoutDashboard className="w-4 h-4" />
                <span>Panel Taller</span>
              </NavLink>
            )}
          </nav>

          <div className="pt-3 border-t border-surface-border">
            {usuario ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-dominant border border-surface-border flex items-center justify-center text-accent">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="text-xs leading-tight">
                    <p className="font-semibold text-ink">{usuario.nombre}</p>
                    <p className="text-[10px] text-muted uppercase">
                      {esAdmin ? "Admin-Diseñador" : "Cliente"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-dominant border border-surface-border text-xs font-semibold text-muted hover:text-ink cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Salir</span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                onClick={cerrarMenu}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-dominant font-semibold text-sm"
              >
                <LogIn className="w-4 h-4" />
                <span>Ingresar</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}