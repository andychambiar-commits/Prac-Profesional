import { createContext, useContext, useState, useEffect, useRef } from "react";
import { useAuth } from "./AuthContext";

const CartContext = createContext(null);
const STORAGE_KEY = "forge3d_cart_v1";

export const CartProvider = ({ children }) => {
  const { usuario, esAdmin } = useAuth();
  const prevUserIdRef = useRef(null);

  const [items, setItems] = useState(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEY);
      return guardado ? JSON.parse(guardado) : [];
    } catch {
      return [];
    }
  });

  const [cotizacionActiva, setCotizacionActiva] = useState(null);

  // Limpia el carrito al cerrar sesión, cambiar de usuario o ingresar como Admin
  useEffect(() => {
    const actualId = usuario?.id || null;
    if (
      esAdmin ||
      (prevUserIdRef.current !== null && prevUserIdRef.current !== actualId)
    ) {
      setItems([]);
      setCotizacionActiva(null);
      localStorage.removeItem(STORAGE_KEY);
    }
    prevUserIdRef.current = actualId;
  }, [usuario?.id, esAdmin]);

  useEffect(() => {
    if (!esAdmin) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    }
  }, [items, esAdmin]);

  const agregarItem = (producto, opciones = {}) => {
    if (esAdmin) return;
    const colorElegido =
      producto.tipo === "FISICO" ? opciones.colorElegido || "Estándar" : null;
    const acabado =
      producto.tipo === "FISICO" ? opciones.acabado || "CRUDO" : null;
    const cantidadNueva =
      producto.tipo === "DIGITAL" ? 1 : Math.max(1, Number(opciones.cantidad || 1));

    const key =
      producto.tipo === "DIGITAL"
        ? `DIGITAL-${producto.id}`
        : `FISICO-${producto.id}-${colorElegido}-${acabado}`;

    setItems((prev) => {
      const existe = prev.find((i) => i.key === key);
      if (existe) {
        if (producto.tipo === "DIGITAL") return prev;
        return prev.map((i) =>
          i.key === key ? { ...i, cantidad: i.cantidad + cantidadNueva } : i
        );
      }

      return [
        ...prev,
        {
          key,
          productoId: producto.id,
          titulo: producto.titulo,
          tipo: producto.tipo,
          precioBase: Number(producto.precioBase),
          imagenUrl: producto.imagenUrl,
          cantidad: cantidadNueva,
          colorElegido,
          acabado,
        },
      ];
    });
  };

  const actualizarCantidad = (key, cantidad) => {
    if (cantidad <= 0) {
      eliminarItem(key);
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.key === key ? { ...i, cantidad } : i))
    );
  };

  const eliminarItem = (key) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  };

  const limpiarCarrito = () => {
    setItems([]);
    setCotizacionActiva(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  const totalItems =
    items.reduce((acc, item) => acc + item.cantidad, 0) +
    (cotizacionActiva ? 1 : 0);

  const subtotal =
    items.reduce((acc, item) => acc + item.precioBase * item.cantidad, 0) +
    Number(cotizacionActiva?.precioFinal || 0);

  return (
    <CartContext.Provider
      value={{
        items,
        cotizacionActiva,
        setCotizacionActiva,
        agregarItem,
        actualizarCantidad,
        eliminarItem,
        limpiarCarrito,
        totalItems,
        subtotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);