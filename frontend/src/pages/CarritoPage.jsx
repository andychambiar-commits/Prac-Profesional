import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  FileCode2,
  Package,
  Calculator,
  Truck,
  Store,
  Download,
  QrCode,
  CreditCard,
  Landmark,
  Upload,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  LogIn,
  MapPin,
  Receipt,
} from "lucide-react";
import api, { resolverMediaUrl } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

const METODOS_PAGO = [
  { id: "QR", etiqueta: "Pago QR", icon: QrCode },
  { id: "TRANSFERENCIA", etiqueta: "Transferencia", icon: Landmark },
  { id: "TARJETA", etiqueta: "Tarjeta", icon: CreditCard },
];

export default function CarritoPage() {
  const { usuario } = useAuth();
  const {
    items,
    cotizacionActiva,
    setCotizacionActiva,
    actualizarCantidad,
    eliminarItem,
    limpiarCarrito,
    subtotal,
  } = useCart();
  const navigate = useNavigate();

  const tieneFisicos =
    items.some((i) => i.tipo === "FISICO") || Boolean(cotizacionActiva);
  const carritoVacio = items.length === 0 && !cotizacionActiva;

  // Estado del checkout
  const [tipoEntrega, setTipoEntrega] = useState(
    tieneFisicos ? "RETIRO" : "DESCARGA"
  );
  const [direccionEnvio, setDireccionEnvio] = useState("");
  const [metodoPago, setMetodoPago] = useState("QR");
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");

  // Estado post-creación de pedido (Paso 2: Comprobante)
  const [pedidoCreado, setPedidoCreado] = useState(null);
  const [archivoComprobante, setArchivoComprobante] = useState(null);
  const [subiendoComprobante, setSubiendoComprobante] = useState(false);
  const [comprobanteEnviado, setComprobanteEnviado] = useState(false);

  // Regla de negocio: si hay componentes físicos no se permite DESCARGA
  useEffect(() => {
    if (tieneFisicos && tipoEntrega === "DESCARGA") {
      setTipoEntrega("RETIRO");
    } else if (!tieneFisicos && tipoEntrega !== "DESCARGA") {
      setTipoEntrega("DESCARGA");
    }
  }, [tieneFisicos, tipoEntrega]);

  const handleCrearPedido = async (e) => {
    e.preventDefault();
    setError("");

    if (!usuario) {
      navigate("/login");
      return;
    }

    if (tipoEntrega === "ENVIO" && !direccionEnvio.trim()) {
      setError("Debes ingresar una dirección para el envío a domicilio.");
      return;
    }

    setProcesando(true);
    try {
      const payload = {
        items: items.map((i) => ({
          productoId: i.productoId,
          cantidad: i.cantidad,
          colorElegido: i.colorElegido,
          acabado: i.acabado,
        })),
        tipoEntrega,
        metodoPago,
      };

      if (cotizacionActiva) {
        payload.cotizacionId = cotizacionActiva.id;
      }
      if (tipoEntrega === "ENVIO") {
        payload.direccionEnvio = direccionEnvio.trim();
      }

      const { data } = await api.post("/pedidos", payload);
      setPedidoCreado(data);
      limpiarCarrito();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo registrar el pedido."
      );
    } finally {
      setProcesando(false);
    }
  };

  const handleSubirComprobante = async (e) => {
    e.preventDefault();
    setError("");

    if (!archivoComprobante) {
      setError("Selecciona la imagen o PDF de tu comprobante de pago.");
      return;
    }

    setSubiendoComprobante(true);
    try {
      const formData = new FormData();
      formData.append("comprobante", archivoComprobante);

      await api.post(
        `/pagos/${pedidoCreado.pedido.id}/comprobante`,
        formData
      );
      setComprobanteEnviado(true);
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo subir el comprobante."
      );
    } finally {
      setSubiendoComprobante(false);
    }
  };

  // ==================================================
  // VISTA POST-CHECKOUT: INSTRUCCIONES Y COMPROBANTE
  // ==================================================
  if (pedidoCreado) {
    const { pedido, instruccionesPago } = pedidoCreado;

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="rounded-2xl bg-secondary border border-surface-border p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-accent/15 border border-accent/40 flex items-center justify-center text-accent shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-xl font-bold text-ink">
                Pedido #{pedido.id} registrado
              </h1>
              <p className="text-sm text-muted">
                Realiza el pago con la referencia indicada y adjunta tu
                comprobante para habilitar descargas o iniciar impresión.
              </p>
            </div>
          </div>

          {/* Datos de pago */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 rounded-xl bg-dominant border border-surface-border">
            <div className="space-y-2 text-sm">
              <p className="text-xs uppercase tracking-wider text-muted">
                Detalles de pago
              </p>
              <div className="flex justify-between">
                <span className="text-muted">Referencia:</span>
                <span className="font-mono font-semibold text-ink">
                  {instruccionesPago?.referencia}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Método:</span>
                <span className="font-semibold text-ink">
                  {instruccionesPago?.metodo}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-surface-border">
                <span className="text-muted">Total a pagar:</span>
                <span className="text-lg font-bold text-accent">
                  Bs. {Number(instruccionesPago?.montoBs || pedido.total).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-secondary border border-surface-border text-center space-y-2">
              <QrCode className="w-16 h-16 text-ink" />
              <p className="text-[11px] text-muted">
                Escanea con tu banca móvil o transfiere usando la referencia
              </p>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {comprobanteEnviado ? (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>
                Comprobante enviado correctamente. El estudio verificará tu pago
                en breve.
              </span>
            </div>
          ) : (
            <form onSubmit={handleSubirComprobante} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted">
                  Adjuntar comprobante (.jpg, .png, .webp, .pdf)
                </label>
                <label className="flex items-center gap-3 p-4 rounded-xl bg-dominant border border-dashed border-surface-border hover:border-accent transition-colors cursor-pointer">
                  <Upload className="w-5 h-5 text-accent shrink-0" />
                  <div className="text-xs">
                    <p className="font-semibold text-ink">
                      {archivoComprobante
                        ? archivoComprobante.name
                        : "Seleccionar captura o recibo de pago"}
                    </p>
                    <p className="text-muted">Tamaño máximo: 10 MB</p>
                  </div>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                    onChange={(e) =>
                      setArchivoComprobante(e.target.files?.[0] || null)
                    }
                    className="hidden"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={subiendoComprobante || !archivoComprobante}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-50 text-dominant font-semibold text-sm cursor-pointer"
              >
                <Receipt className="w-4 h-4" />
                <span>
                  {subiendoComprobante
                    ? "Subiendo comprobante..."
                    : "Enviar comprobante de pago"}
                </span>
              </button>
            </form>
          )}

          <div className="flex flex-wrap justify-between gap-3 pt-2 border-t border-surface-border">
            <Link
              to="/tienda"
              className="px-4 py-2 rounded-lg bg-dominant border border-surface-border text-muted hover:text-ink text-sm"
            >
              Volver al catálogo
            </Link>
            <Link
              to="/mis-pedidos"
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-dominant font-semibold text-sm"
            >
              <span>Ver estado en Mis Pedidos</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ==================================================
  // VISTA PRINCIPAL DEL CARRITO HÍBRIDO
  // ==================================================
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-ink">
          Carrito Híbrido
        </h1>
        <p className="text-sm text-muted">
          Combina diseños digitales descargables, figuras físicas y
          cotizaciones aprobadas en un solo pedido.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {carritoVacio ? (
        <div className="rounded-2xl bg-secondary border border-surface-border p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-dominant border border-surface-border mx-auto flex items-center justify-center text-muted">
            <ShoppingCart className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-ink">
              Tu carrito está vacío
            </h2>
            <p className="text-sm text-muted">
              Explora la Tienda Dual o aprueba una cotización 3D para iniciar
              un pedido.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/tienda"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-dominant font-semibold text-sm"
            >
              <Store className="w-4 h-4" />
              <span>Ir al Catálogo</span>
            </Link>
            <Link
              to="/cotizar"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-dominant border border-surface-border text-ink hover:border-accent text-sm font-medium"
            >
              <Calculator className="w-4 h-4 text-accent" />
              <span>Cotizar 3D</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Lista de artículos (7 columnas) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Cotización Aprobada adjunta */}
            {cotizacionActiva && (
              <div className="rounded-xl bg-secondary border border-accent/40 p-5 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-lg bg-dominant border border-surface-border flex items-center justify-center text-accent shrink-0">
                    <Calculator className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                        Cotización Aprobada #{cotizacionActiva.id}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-dominant border border-surface-border text-[11px] text-muted">
                        {cotizacionActiva.tipo === "IMPRESION"
                          ? "Impresión 3D"
                          : "Diseño a Medida"}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-ink">
                      {cotizacionActiva.descripcion ||
                        "Servicio de manufactura 3D personalizado"}
                    </p>
                    {cotizacionActiva.material && (
                      <p className="text-xs text-muted">
                        Material: {cotizacionActiva.material.nombre} (
                        {cotizacionActiva.material.color})
                      </p>
                    )}
                    <p className="text-base font-bold text-ink pt-1">
                      Bs. {Number(cotizacionActiva.precioFinal).toFixed(2)}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setCotizacionActiva(null)}
                  className="p-2 rounded-lg text-muted hover:text-red-400 hover:bg-dominant cursor-pointer"
                  title="Quitar cotización"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Productos del catálogo */}
            {items.map((item) => {
              const esDigital = item.tipo === "DIGITAL";
              const imgSrc = resolverMediaUrl(item.imagenUrl);

              return (
                <div
                  key={item.key}
                  className="rounded-xl bg-secondary border border-surface-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-lg bg-dominant border border-surface-border overflow-hidden flex items-center justify-center shrink-0">
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={item.titulo}
                          className="w-full h-full object-cover"
                        />
                      ) : esDigital ? (
                        <FileCode2 className="w-6 h-6 text-accent" />
                      ) : (
                        <Package className="w-6 h-6 text-accent" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-accent">
                        {esDigital ? (
                          <FileCode2 className="w-3 h-3" />
                        ) : (
                          <Package className="w-3 h-3" />
                        )}
                        {esDigital ? "Archivo Digital" : "Producto Físico"}
                      </span>
                      <h3 className="text-sm font-bold text-ink">
                        {item.titulo}
                      </h3>
                      {!esDigital && (
                        <p className="text-xs text-muted">
                          Color: {item.colorElegido} · Acabado: {item.acabado}
                        </p>
                      )}
                      <p className="text-xs text-muted">
                        Unitario: Bs. {Number(item.precioBase).toFixed(2)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 pt-3 sm:pt-0 border-t sm:border-t-0 border-surface-border">
                    {!esDigital ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() =>
                            actualizarCantidad(item.key, item.cantidad - 1)
                          }
                          className="p-1.5 rounded-lg bg-dominant border border-surface-border text-ink hover:border-accent cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-sm font-semibold text-ink">
                          {item.cantidad}
                        </span>
                        <button
                          onClick={() =>
                            actualizarCantidad(item.key, item.cantidad + 1)
                          }
                          className="p-1.5 rounded-lg bg-dominant border border-surface-border text-ink hover:border-accent cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted px-2 py-1 rounded bg-dominant border border-surface-border">
                        Licencia x1
                      </span>
                    )}

                    <span className="text-sm font-bold text-ink min-w-20 text-right">
                      Bs. {(item.precioBase * item.cantidad).toFixed(2)}
                    </span>

                    <button
                      onClick={() => eliminarItem(item.key)}
                      className="p-2 rounded-lg text-muted hover:text-red-400 hover:bg-dominant cursor-pointer"
                      title="Eliminar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Resumen y Checkout (5 columnas) */}
          <form
            onSubmit={handleCrearPedido}
            className="lg:col-span-5 rounded-2xl bg-secondary border border-surface-border p-6 space-y-5"
          >
            <h2 className="text-lg font-bold text-ink border-b border-surface-border pb-3">
              Confirmación de pedido
            </h2>

            {/* Modalidad de entrega */}
            <div className="space-y-2">
              <label className="text-xs font-medium uppercase tracking-wider text-muted">
                Modalidad de entrega
              </label>

              {!tieneFisicos ? (
                <div className="p-3.5 rounded-xl bg-dominant border border-accent/40 flex items-center gap-3">
                  <Download className="w-5 h-5 text-accent shrink-0" />
                  <div className="text-xs">
                    <p className="font-semibold text-ink">
                      Descarga Digital Directa
                    </p>
                    <p className="text-muted">
                      Tu pedido contiene solo archivos 3D. Se habilitarán en tu
                      Biblioteca Digital al confirmar el pago.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "RETIRO", etiqueta: "Retiro en taller", icon: Store },
                    { id: "ENVIO", etiqueta: "Envío a domicilio", icon: Truck },
                  ].map(({ id, etiqueta, icon: Icon }) => {
                    const activo = tipoEntrega === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTipoEntrega(id)}
                        className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          activo
                            ? "bg-accent/15 border-accent text-accent"
                            : "bg-dominant border-surface-border text-muted hover:text-ink"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{etiqueta}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Dirección si es ENVIO */}
            {tipoEntrega === "ENVIO" && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-accent" />
                  <span>Dirección de entrega</span>
                </label>
                <textarea
                  required
                  rows={2}
                  value={direccionEnvio}
                  onChange={(e) => setDireccionEnvio(e.target.value)}
                  placeholder="Zona, calle, número de puerta y referencia..."
                  className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent resize-none"
                />
              </div>
            )}

            {/* Método de pago */}
            <div className="space-y-2">
              <label className="text-xs font-medium uppercase tracking-wider text-muted">
                Método de pago
              </label>
              <div className="grid grid-cols-3 gap-2">
                {METODOS_PAGO.map(({ id, etiqueta, icon: Icon }) => {
                  const activo = metodoPago === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setMetodoPago(id)}
                      className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                        activo
                          ? "bg-accent/15 border-accent text-accent"
                          : "bg-dominant border-surface-border text-muted hover:text-ink"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{etiqueta}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Totales */}
            <div className="p-4 rounded-xl bg-dominant border border-surface-border space-y-2">
              <div className="flex justify-between text-xs text-muted">
                <span>Artículos en catálogo</span>
                <span>{items.reduce((a, b) => a + b.cantidad, 0)}</span>
              </div>
              {cotizacionActiva && (
                <div className="flex justify-between text-xs text-muted">
                  <span>Cotización #{cotizacionActiva.id}</span>
                  <span>
                    Bs. {Number(cotizacionActiva.precioFinal).toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2 border-t border-surface-border">
                <span className="text-sm font-semibold text-ink">Total</span>
                <span className="text-2xl font-bold text-accent">
                  Bs. {subtotal.toFixed(2)}
                </span>
              </div>
            </div>

            {usuario ? (
              <button
                type="submit"
                disabled={procesando}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-50 text-dominant font-semibold text-sm transition-colors cursor-pointer"
              >
                <span>
                  {procesando ? "Generando pedido..." : "Confirmar pedido"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <Link
                to="/login"
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-accent hover:bg-accent-hover text-dominant font-semibold text-sm transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Inicia sesión para finalizar</span>
              </Link>
            )}
          </form>
        </div>
      )}
    </div>
  );
}