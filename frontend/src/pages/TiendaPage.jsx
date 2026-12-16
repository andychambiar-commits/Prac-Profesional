import { useState, useEffect, useCallback } from "react";
import {
  Search,
  SlidersHorizontal,
  FileCode2,
  Package,
  Layers,
  ShoppingCart,
  Plus,
  Pencil,
  Power,
  Eye,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import api, { resolverMediaUrl } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import ProductoDetalleModal from "../components/ProductoDetalleModal";
import ProductoModalAdmin from "../components/ProductoModalAdmin";

export default function TiendaPage() {
  const { esAdmin } = useAuth();
  const { agregarItem } = useCart();

  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [notificacion, setNotificacion] = useState("");

  // Filtros
  const [tipo, setTipo] = useState(""); // "", "FISICO", "DIGITAL"
  const [categoria, setCategoria] = useState("");
  const [buscar, setBuscar] = useState("");
  const [modoAdmin, setModoAdmin] = useState(false);

  // Modales
  const [productoSeleccionado, setProductoSeleccionado] = useState(null);
  const [modalAdminAbierto, setModalAdminAbierto] = useState(false);
  const [productoEditar, setProductoEditar] = useState(null);

  const cargarCategorias = useCallback(async () => {
    try {
      const { data } = await api.get("/productos/categorias");
      setCategorias(data);
    } catch {
      // Silencioso si no hay categorías todavía
    }
  }, []);

  const cargarProductos = useCallback(async () => {
    setCargando(true);
    setError("");
    try {
      if (esAdmin && modoAdmin) {
        const { data } = await api.get("/productos/admin");
        const filtrados = data.filter((p) => {
          const okTipo = !tipo || p.tipo === tipo;
          const okCat =
            !categoria ||
            p.categoria.toLowerCase() === categoria.toLowerCase();
          const okBuscar =
            !buscar.trim() ||
            p.titulo.toLowerCase().includes(buscar.toLowerCase()) ||
            p.descripcion.toLowerCase().includes(buscar.toLowerCase());
          return okTipo && okCat && okBuscar;
        });
        setProductos(filtrados);
      } else {
        const params = {};
        if (tipo) params.tipo = tipo;
        if (categoria) params.categoria = categoria;
        if (buscar.trim()) params.buscar = buscar.trim();

        const { data } = await api.get("/productos", { params });
        setProductos(data);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo cargar el catálogo."
      );
    } finally {
      setCargando(false);
    }
  }, [esAdmin, modoAdmin, tipo, categoria, buscar]);

  useEffect(() => {
    cargarCategorias();
  }, [cargarCategorias]);

  useEffect(() => {
    const timer = setTimeout(() => {
      cargarProductos();
    }, 200);
    return () => clearTimeout(timer);
  }, [cargarProductos]);

  const mostrarAviso = (mensaje) => {
    setNotificacion(mensaje);
    setTimeout(() => setNotificacion(""), 2600);
  };

  const handleAgregarAlCarrito = (producto, opciones = {}) => {
    agregarItem(producto, opciones);
    mostrarAviso(`"${producto.titulo}" agregado al carrito.`);
  };

  const handleToggleActivo = async (producto) => {
    try {
      if (producto.activo) {
        await api.delete(`/productos/${producto.id}`);
        mostrarAviso(`"${producto.titulo}" desactivado del catálogo.`);
      } else {
        await api.patch(`/productos/${producto.id}`, { activo: true });
        mostrarAviso(`"${producto.titulo}" reactivado correctamente.`);
      }
      cargarProductos();
      cargarCategorias();
    } catch (err) {
      setError(err.response?.data?.message || "No se pudo cambiar el estado.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-ink">
            Catálogo y Tienda Dual
          </h1>
          <p className="text-sm text-muted">
            Adquiere modelos digitales listos para laminar o figuras físicas
            impresas bajo demanda.
          </p>
        </div>

        {esAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setModoAdmin((v) => !v)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                modoAdmin
                  ? "bg-accent/15 border-accent text-accent"
                  : "bg-secondary border-surface-border text-muted hover:text-ink"
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{modoAdmin ? "Gestionando todos" : "Gestionar catálogo"}</span>
            </button>
            <button
              onClick={() => {
                setProductoEditar(null);
                setModalAdminAbierto(true);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-dominant font-semibold text-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo producto</span>
            </button>
          </div>
        )}
      </div>

      {/* Notificación flotante */}
      {notificacion && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-secondary border border-accent/50 text-ink text-sm">
          <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
          <span>{notificacion}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Barra de filtros (Superficie secundaria 30%) */}
      <div className="rounded-xl bg-secondary border border-surface-border p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        {/* Tabs de tipo */}
        <div className="flex items-center gap-1.5 bg-dominant p-1 rounded-lg border border-surface-border">
          {[
            { valor: "", etiqueta: "Todos", icon: Layers },
            { valor: "FISICO", etiqueta: "Físicos", icon: Package },
            { valor: "DIGITAL", etiqueta: "Digitales .STL", icon: FileCode2 },
          ].map(({ valor, etiqueta, icon: Icon }) => {
            const activo = tipo === valor;
            return (
              <button
                key={etiqueta}
                onClick={() => setTipo(valor)}
                className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activo
                    ? "bg-accent text-dominant"
                    : "text-muted hover:text-ink"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{etiqueta}</span>
              </button>
            );
          })}
        </div>

        {/* Buscador y categoría */}
        <div className="flex flex-col sm:flex-row gap-3 flex-1 lg:max-w-xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              placeholder="Buscar figura, prototipo o archivo..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
            />
          </div>

          <select
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            className="px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
          >
            <option value="">Todas las categorías</option>
            {categorias.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Grid de productos */}
      {cargando ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-80 rounded-xl bg-secondary border border-surface-border animate-pulse"
            />
          ))}
        </div>
      ) : productos.length === 0 ? (
        <div className="rounded-2xl bg-secondary border border-surface-border p-12 text-center space-y-3">
          <Layers className="w-10 h-10 text-muted mx-auto" />
          <h2 className="text-lg font-semibold text-ink">
            No se encontraron productos
          </h2>
          <p className="text-sm text-muted">
            Prueba cambiando los filtros o agrega un nuevo producto al catálogo.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {productos.map((prod) => {
            const esDigital = prod.tipo === "DIGITAL";
            const imgSrc = resolverMediaUrl(prod.imagenUrl);

            return (
              <article
                key={prod.id}
                className={`rounded-xl bg-secondary border border-surface-border overflow-hidden flex flex-col justify-between transition-colors hover:border-accent/50 ${
                  !prod.activo ? "opacity-60" : ""
                }`}
              >
                <div>
                  {/* Imagen / Placeholder */}
                  <div
                    onClick={() => setProductoSeleccionado(prod)}
                    className="relative h-48 bg-dominant border-b border-surface-border flex items-center justify-center overflow-hidden cursor-pointer group"
                  >
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={prod.titulo}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-muted">
                        {esDigital ? (
                          <FileCode2 className="w-10 h-10" />
                        ) : (
                          <Package className="w-10 h-10" />
                        )}
                        <span className="text-xs">Vista previa 3D</span>
                      </div>
                    )}

                    {/* Badge tipo */}
                    <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-dominant/90 border border-surface-border text-[11px] font-semibold uppercase tracking-wider text-ink">
                      {esDigital ? (
                        <FileCode2 className="w-3 h-3 text-accent" />
                      ) : (
                        <Package className="w-3 h-3 text-accent" />
                      )}
                      {esDigital ? "Digital" : "Físico"}
                    </span>

                    {!prod.activo && (
                      <span className="absolute top-3 right-3 px-2 py-1 rounded-md bg-dominant/90 border border-red-500/40 text-[11px] font-semibold text-red-400">
                        Inactivo
                      </span>
                    )}
                  </div>

                  {/* Cuerpo */}
                  <div className="p-5 space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>{prod.categoria}</span>
                      {!esDigital && (
                        <span>
                          {prod.stockFisico > 0
                            ? `Stock: ${prod.stockFisico}`
                            : "Bajo demanda"}
                        </span>
                      )}
                    </div>
                    <h2 className="text-base font-semibold text-ink line-clamp-1">
                      {prod.titulo}
                    </h2>
                    <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                      {prod.descripcion}
                    </p>
                  </div>
                </div>

                {/* Pie de tarjeta */}
                <div className="px-5 pb-5 pt-2 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-bold text-ink">
                      Bs. {Number(prod.precioBase).toFixed(2)}
                    </span>
                    <button
                      onClick={() => setProductoSeleccionado(prod)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-accent cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Detalle</span>
                    </button>
                  </div>

                  {esAdmin && modoAdmin ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => {
                          setProductoEditar(prod);
                          setModalAdminAbierto(true);
                        }}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-dominant border border-surface-border text-ink hover:border-accent text-xs font-medium cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Editar</span>
                      </button>
                      <button
                        onClick={() => handleToggleActivo(prod)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-dominant border border-surface-border text-muted hover:text-accent text-xs font-medium cursor-pointer"
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>{prod.activo ? "Desactivar" : "Reactivar"}</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() =>
                        esDigital
                          ? handleAgregarAlCarrito(prod)
                          : setProductoSeleccionado(prod)
                      }
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-dominant font-semibold text-xs transition-colors cursor-pointer"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      <span>
                        {esDigital ? "Agregar STL" : "Personalizar y agregar"}
                      </span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal detalle / personalización */}
      <ProductoDetalleModal
        producto={productoSeleccionado}
        onClose={() => setProductoSeleccionado(null)}
        onAgregar={handleAgregarAlCarrito}
      />

      {/* Modal Admin crear/editar */}
      <ProductoModalAdmin
        abierto={modalAdminAbierto}
        productoEditar={productoEditar}
        onClose={() => setModalAdminAbierto(false)}
        onGuardado={() => {
          cargarProductos();
          cargarCategorias();
          mostrarAviso("Catálogo actualizado correctamente.");
        }}
      />
    </div>
  );
}