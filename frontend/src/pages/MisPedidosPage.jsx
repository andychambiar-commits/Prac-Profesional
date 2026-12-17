import { useState, useEffect, useCallback } from "react";
import {
  Package,
  Download,
  ShieldCheck,
  Clock,
  Printer,
  CheckCircle2,
  XCircle,
  Upload,
  AlertCircle,
  FileCode2,
  Layers,
  MapPin,
  Receipt,
  RefreshCw,
  User,
  Check,
  Radio,
} from "lucide-react";
import api, { resolverMediaUrl } from "../api/client";
import { useAuth } from "../context/AuthContext";

const PASOS_PEDIDO = [
  { id: "RECIBIDO", etiqueta: "Recibido" },
  { id: "EN_PRODUCCION", etiqueta: "En producción" },
  { id: "LISTO", etiqueta: "Listo" },
  { id: "ENTREGADO", etiqueta: "Entregado" },
];

const ESTILO_PAGO = {
  PENDIENTE: "bg-dominant border-surface-border text-muted",
  PAGADO: "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
  FALLIDO: "bg-red-500/15 border-red-500/40 text-red-400",
};

const ESTILO_ORDEN = {
  EN_COLA: "bg-dominant border-surface-border text-muted",
  IMPRIMIENDO: "bg-accent/15 border-accent/40 text-accent",
  POSTPROCESO: "bg-sky-500/15 border-sky-500/40 text-sky-400",
  TERMINADO: "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
};

const formatearFecha = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("es-BO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function MisPedidosPage() {
  const { esAdmin } = useAuth();

  const [tab, setTab] = useState(esAdmin ? "admin" : "pedidos");
  const [misPedidos, setMisPedidos] = useState([]);
  const [biblioteca, setBiblioteca] = useState([]);
  const [todosPedidos, setTodosPedidos] = useState([]);
  const [filtroPagoAdmin, setFiltroPagoAdmin] = useState("");

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [notificacion, setNotificacion] = useState("");
  const [subiendoId, setSubiendoId] = useState(null);
  const [descargandoKey, setDescargandoKey] = useState(null);

  useEffect(() => {
    if (esAdmin) {
      setTab("admin");
    }
  }, [esAdmin]);

  const mostrarAviso = (msg) => {
    setNotificacion(msg);
    setTimeout(() => setNotificacion(""), 3200);
  };

  const cargarMisPedidos = useCallback(async () => {
    if (esAdmin) return;
    setCargando(true);
    setError("");
    try {
      const { data } = await api.get("/pedidos/mios");
      setMisPedidos(data);
    } catch {
      setError("No se pudieron cargar tus pedidos.");
    } finally {
      setCargando(false);
    }
  }, [esAdmin]);

  const cargarBiblioteca = useCallback(async () => {
    if (esAdmin) return;
    setCargando(true);
    setError("");
    try {
      const { data } = await api.get("/pedidos/biblioteca");
      setBiblioteca(data);
    } catch {
      setError("No se pudo cargar tu biblioteca digital.");
    } finally {
      setCargando(false);
    }
  }, [esAdmin]);

  const cargarTodosAdmin = useCallback(async () => {
    if (!esAdmin) return;
    setCargando(true);
    setError("");
    try {
      const params = {};
      if (filtroPagoAdmin) params.estadoPago = filtroPagoAdmin;
      const { data } = await api.get("/pedidos", { params });
      setTodosPedidos(data);
    } catch {
      setError("No se pudo cargar la lista general de pedidos.");
    } finally {
      setCargando(false);
    }
  }, [esAdmin, filtroPagoAdmin]);

  useEffect(() => {
    if (tab === "pedidos" && !esAdmin) cargarMisPedidos();
    if (tab === "biblioteca" && !esAdmin) cargarBiblioteca();
    if (tab === "admin" && esAdmin) cargarTodosAdmin();
  }, [tab, esAdmin, cargarMisPedidos, cargarBiblioteca, cargarTodosAdmin]);

  // Actualización automática en tiempo real cada 3 segundos mientras haya impresión activa
  const hayImpresionEnVivo =
    !esAdmin &&
    tab === "pedidos" &&
    misPedidos.some(
      (p) =>
        p.estadoGeneral === "EN_PRODUCCION" ||
        p.ordenesImpresion?.some((o) => o.estado === "IMPRIMIENDO")
    );

  useEffect(() => {
    if (!hayImpresionEnVivo) return;
    const intervalo = setInterval(async () => {
      try {
        const { data } = await api.get("/pedidos/mios");
        setMisPedidos(data);
      } catch {
        // Reintenta en el siguiente ciclo
      }
    }, 3000);
    return () => clearInterval(intervalo);
  }, [hayImpresionEnVivo]);

  const handleSubirComprobanteInline = async (pedidoId, file) => {
    if (!file) return;
    setError("");
    setSubiendoId(pedidoId);
    try {
      const formData = new FormData();
      formData.append("comprobante", file);
      await api.post(`/pagos/${pedidoId}/comprobante`, formData);
      mostrarAviso("Comprobante enviado correctamente.");
      cargarMisPedidos();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo subir el comprobante."
      );
    } finally {
      setSubiendoId(null);
    }
  };

  const handleDescargarDigital = async (item) => {
    const key = `${item.pedidoId}-${item.producto.id}`;
    setDescargandoKey(key);
    setError("");
    try {
      const response = await api.get(
        `/pedidos/${item.pedidoId}/descargar/${item.producto.id}`,
        { responseType: "blob" }
      );

      const contentType = response.headers["content-type"] || "";
      if (contentType.includes("application/json")) {
        const texto = await response.data.text();
        const json = JSON.parse(texto);
        if (json.urlDescarga) {
          window.open(json.urlDescarga, "_blank", "noopener,noreferrer");
        }
        return;
      }

      const url = window.URL.createObjectURL(response.data);
      const a = document.createElement("a");
      a.href = url;
      const nombreSeguro = item.producto.titulo
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 40);
      a.download = `${nombreSeguro}.stl`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      mostrarAviso(`Descargando "${item.producto.titulo}".`);
    } catch (err) {
      if (err.response?.data instanceof Blob) {
        try {
          const texto = await err.response.data.text();
          const json = JSON.parse(texto);
          setError(json.message || "Error al descargar el archivo.");
        } catch {
          setError("El archivo digital no está disponible en el servidor.");
        }
      } else {
        setError(
          err.response?.data?.message || "No se pudo descargar el archivo."
        );
      }
    } finally {
      setDescargandoKey(null);
    }
  };

  const handleConfirmarPago = async (pedidoId, aprobar) => {
    setError("");
    try {
      const { data } = await api.post("/pagos/confirmar", {
        pedidoId,
        aprobar,
      });
      mostrarAviso(data.message);
      cargarTodosAdmin();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo actualizar el pago."
      );
    }
  };

  const handleCambiarEstadoPedido = async (pedidoId, estadoGeneral) => {
    setError("");
    try {
      await api.patch(`/pedidos/${pedidoId}/estado`, { estadoGeneral });
      mostrarAviso(`Pedido actualizado a ${estadoGeneral}.`);
      cargarTodosAdmin();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo actualizar el estado."
      );
    }
  };

  const pestanas = esAdmin
    ? [{ id: "admin", etiqueta: "Validar Pagos y Pedidos", icon: ShieldCheck }]
    : [
        { id: "pedidos", etiqueta: "Mis Pedidos", icon: Package },
        { id: "biblioteca", etiqueta: "Biblioteca Digital", icon: Download },
      ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-ink">
            {esAdmin ? "Gestión de Pedidos y Pagos" : "Pedidos y Biblioteca Digital"}
          </h1>
          <p className="text-sm text-muted">
            {esAdmin
              ? "Verifica comprobantes de clientes para habilitar descargas, enviar piezas a producción y gestionar entregas."
              : "Sigue en tiempo real tus impresiones 3D, gestiona comprobantes y descarga tus archivos digitales comprados."}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {hayImpresionEnVivo && (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-accent/15 border border-accent/40 text-accent text-xs font-semibold">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>En vivo</span>
            </span>
          )}
          <button
            onClick={() => {
              if (tab === "pedidos" && !esAdmin) cargarMisPedidos();
              if (tab === "biblioteca" && !esAdmin) cargarBiblioteca();
              if (tab === "admin" && esAdmin) cargarTodosAdmin();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-secondary border border-surface-border text-xs font-semibold text-muted hover:text-ink cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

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

      <div className="flex flex-wrap gap-2 p-1.5 rounded-xl bg-secondary border border-surface-border">
        {pestanas.map(({ id, etiqueta, icon: Icon }) => {
          const activa = tab === id;
          return (
            <button
              key={id}
              onClick={() => {
                setTab(id);
                setError("");
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                activa
                  ? "bg-accent text-dominant"
                  : "text-muted hover:text-ink hover:bg-dominant/50"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{etiqueta}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MIS PEDIDOS (SOLO CLIENTE) */}
      {!esAdmin && tab === "pedidos" && (
        <div className="space-y-5">
          {cargando ? (
            <div className="h-44 rounded-2xl bg-secondary border border-surface-border animate-pulse" />
          ) : misPedidos.length === 0 ? (
            <div className="rounded-2xl bg-secondary border border-surface-border p-12 text-center space-y-2">
              <Package className="w-10 h-10 text-muted mx-auto" />
              <h2 className="text-base font-semibold text-ink">
                Todavía no tienes pedidos
              </h2>
              <p className="text-xs text-muted">
                Cuando confirmes un carrito o una cotización aprobada, verás su
                avance aquí.
              </p>
            </div>
          ) : (
            misPedidos.map((pedido, idx) => {
              const numeroCliente = misPedidos.length - idx;
              const pasoActual = PASOS_PEDIDO.findIndex(
                (p) => p.id === pedido.estadoGeneral
              );

              return (
                <article
                  key={pedido.id}
                  className="rounded-2xl bg-secondary border border-surface-border p-6 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-border pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-ink">
                          Pedido #{numeroCliente}
                        </h2>
                        <span className="px-2 py-0.5 rounded bg-dominant border border-surface-border text-[11px] font-mono text-muted">
                          Ref: F3D-{String(pedido.id).padStart(4, "0")}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold uppercase ${
                            ESTILO_PAGO[pedido.estadoPago]
                          }`}
                        >
                          Pago: {pedido.estadoPago}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-md bg-dominant border border-surface-border text-[11px] font-semibold text-muted uppercase">
                          {pedido.tipoEntrega}
                        </span>
                      </div>
                      <p className="text-xs text-muted flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{formatearFecha(pedido.createdAt)}</span>
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-[11px] uppercase text-muted">Total</p>
                      <p className="text-xl font-bold text-accent">
                        Bs. {Number(pedido.total).toFixed(2)}
                      </p>
                    </div>
                  </div>

                  {/* Stepper de estado general */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {PASOS_PEDIDO.map((paso, i) => {
                      const completado = i <= pasoActual;
                      return (
                        <div
                          key={paso.id}
                          className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-semibold ${
                            completado
                              ? "bg-accent/15 border-accent/40 text-accent"
                              : "bg-dominant border-surface-border text-muted"
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] shrink-0 ${
                              completado
                                ? "bg-accent text-dominant"
                                : "bg-secondary text-muted"
                            }`}
                          >
                            {completado ? (
                              <Check className="w-3 h-3 stroke-[3]" />
                            ) : (
                              i + 1
                            )}
                          </div>
                          <span>{paso.etiqueta}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Artículos y cotización */}
                  <div className="space-y-2">
                    {pedido.detalles?.map((det) => (
                      <div
                        key={det.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-dominant border border-surface-border text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          {det.producto?.tipo === "DIGITAL" ? (
                            <FileCode2 className="w-4 h-4 text-accent shrink-0" />
                          ) : (
                            <Package className="w-4 h-4 text-accent shrink-0" />
                          )}
                          <div>
                            <p className="font-semibold text-ink">
                              {det.producto?.titulo} × {det.cantidad}
                            </p>
                            {det.producto?.tipo === "FISICO" && (
                              <p className="text-muted">
                                Color: {det.colorElegido || "Estándar"} ·
                                Acabado: {det.acabado || "CRUDO"}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="font-semibold text-ink">
                          Bs.{" "}
                          {(
                            Number(det.precioUnitario) * det.cantidad
                          ).toFixed(2)}
                        </span>
                      </div>
                    ))}

                    {pedido.cotizacion && (
                      <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-dominant border border-surface-border text-xs">
                        <div className="flex items-center gap-2.5">
                          <Layers className="w-4 h-4 text-accent shrink-0" />
                          <div>
                            <p className="font-semibold text-ink">
                              Cotización personalizada (
                              {pedido.cotizacion.tipo === "IMPRESION"
                                ? "Impresión 3D"
                                : "Diseño a Medida"}
                              )
                            </p>
                            {pedido.cotizacion.descripcion && (
                              <p className="text-muted">
                                {pedido.cotizacion.descripcion}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="font-semibold text-ink">
                          Bs.{" "}
                          {Number(pedido.cotizacion.precioFinal || 0).toFixed(
                            2
                          )}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Órdenes de impresión en vivo */}
                  {pedido.ordenesImpresion?.length > 0 && (
                    <div className="space-y-2.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
                        <Printer className="w-3.5 h-3.5 text-accent" />
                        <span>Seguimiento de impresión en taller</span>
                      </p>

                      {pedido.ordenesImpresion.map((orden, ordenIdx) => {
                        const pct = Math.min(
                          100,
                          Math.max(0, Number(orden.progresoPct || 0))
                        );
                        return (
                          <div
                            key={orden.id}
                            className="p-4 rounded-xl bg-dominant border border-surface-border space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-ink">
                                  Pieza #{ordenIdx + 1}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded border text-[10px] font-semibold uppercase ${
                                    ESTILO_ORDEN[orden.estado]
                                  }`}
                                >
                                  {orden.estado}
                                </span>
                              </div>
                              <span className="text-muted">
                                {orden.impresora
                                  ? `${orden.impresora.nombre} (${orden.impresora.modelo})`
                                  : "Esperando asignación de impresora"}
                              </span>
                            </div>

                            <div className="space-y-1">
                              <div className="w-full h-2 rounded-full bg-secondary overflow-hidden">
                                <div
                                  className="h-full bg-accent transition-all duration-500"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <div className="flex justify-between text-[11px] text-muted">
                                <span>
                                  {orden.totalCapas > 0
                                    ? `Capa ${orden.capaActual} / ${orden.totalCapas}`
                                    : "Preparando laminado"}
                                  {orden.material
                                    ? ` · ${orden.material.nombre} (${orden.material.color})`
                                    : ""}
                                </span>
                                <span className="font-semibold text-ink">
                                  {pct.toFixed(0)}%
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {pedido.estadoPago === "PENDIENTE" && (
                    <div className="p-4 rounded-xl bg-dominant border border-accent/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs space-y-0.5">
                        <p className="font-semibold text-ink flex items-center gap-1.5">
                          <Receipt className="w-4 h-4 text-accent" />
                          <span>
                            {pedido.pago?.comprobanteUrl
                              ? "Comprobante recibido (pendiente de verificación)"
                              : "Falta adjuntar comprobante de pago"}
                          </span>
                        </p>
                        <p className="text-muted">
                          Referencia: FORGE3D-PED-{pedido.id} · Método:{" "}
                          {pedido.pago?.metodo}
                        </p>
                      </div>

                      <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-dominant font-semibold text-xs cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {subiendoId === pedido.id
                            ? "Subiendo..."
                            : pedido.pago?.comprobanteUrl
                            ? "Reemplazar comprobante"
                            : "Subir comprobante"}
                        </span>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,.pdf"
                          disabled={subiendoId === pedido.id}
                          onChange={(e) =>
                            handleSubirComprobanteInline(
                              pedido.id,
                              e.target.files?.[0]
                            )
                          }
                          className="hidden"
                        />
                      </label>
                    </div>
                  )}

                  {pedido.direccionEnvio && (
                    <p className="text-xs text-muted flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-accent" />
                      <span>Envío a: {pedido.direccionEnvio}</span>
                    </p>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: BIBLIOTECA DIGITAL (SOLO CLIENTE) */}
      {!esAdmin && tab === "biblioteca" && (
        <div>
          {cargando ? (
            <div className="h-44 rounded-2xl bg-secondary border border-surface-border animate-pulse" />
          ) : biblioteca.length === 0 ? (
            <div className="rounded-2xl bg-secondary border border-surface-border p-12 text-center space-y-2">
              <FileCode2 className="w-10 h-10 text-muted mx-auto" />
              <h2 className="text-base font-semibold text-ink">
                Tu biblioteca digital está vacía
              </h2>
              <p className="text-xs text-muted">
                Los archivos .STL que adquieras aparecerán aquí apenas se
                verifique el pago del pedido.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {biblioteca.map((item) => {
                const key = `${item.pedidoId}-${item.producto.id}`;
                const imgSrc = resolverMediaUrl(item.producto.imagenUrl);

                return (
                  <article
                    key={key}
                    className="rounded-xl bg-secondary border border-surface-border overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="h-40 bg-dominant border-b border-surface-border flex items-center justify-center overflow-hidden">
                        {imgSrc ? (
                          <img
                            src={imgSrc}
                            alt={item.producto.titulo}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <FileCode2 className="w-10 h-10 text-accent" />
                        )}
                      </div>

                      <div className="p-5 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-muted">
                          <span>{item.producto.categoria}</span>
                          <span className="font-mono">
                            Ref: F3D-{String(item.pedidoId).padStart(4, "0")}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-ink">
                          {item.producto.titulo}
                        </h3>
                        <p className="text-xs text-muted line-clamp-2">
                          {item.producto.descripcion}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 pb-5">
                      <button
                        onClick={() => handleDescargarDigital(item)}
                        disabled={descargandoKey === key}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-50 text-dominant font-semibold text-xs cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>
                          {descargandoKey === key
                            ? "Preparando archivo..."
                            : "Descargar archivo .STL"}
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: VALIDAR PAGOS Y PEDIDOS (SOLO ADMIN-DISEÑADOR) */}
      {esAdmin && tab === "admin" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {["", "PENDIENTE", "PAGADO", "FALLIDO"].map((est) => (
              <button
                key={est || "TODOS"}
                onClick={() => setFiltroPagoAdmin(est)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  filtroPagoAdmin === est
                    ? "bg-accent text-dominant border-accent"
                    : "bg-secondary border-surface-border text-muted hover:text-ink"
                }`}
              >
                {est || "Todos los pagos"}
              </button>
            ))}
          </div>

          {cargando ? (
            <div className="h-44 rounded-2xl bg-secondary border border-surface-border animate-pulse" />
          ) : todosPedidos.length === 0 ? (
            <div className="rounded-2xl bg-secondary border border-surface-border p-12 text-center text-sm text-muted">
              No hay pedidos con ese estado de pago.
            </div>
          ) : (
            <div className="space-y-3">
              {todosPedidos.map((ped) => (
                <div
                  key={ped.id}
                  className="rounded-xl bg-secondary border border-surface-border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-ink font-mono">
                        F3D-{String(ped.id).padStart(4, "0")}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-semibold uppercase ${
                          ESTILO_PAGO[ped.estadoPago]
                        }`}
                      >
                        {ped.estadoPago}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-dominant border border-surface-border text-[11px] font-semibold text-ink uppercase">
                        {ped.estadoGeneral}
                      </span>
                      <span className="text-xs text-muted">
                        · {ped.tipoEntrega}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-4 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-accent" />
                        {ped.usuario?.nombre} ({ped.usuario?.email})
                      </span>
                      <span>
                        Método: {ped.pago?.metodo || "—"} · Total:{" "}
                        <strong className="text-ink">
                          Bs. {Number(ped.total).toFixed(2)}
                        </strong>
                      </span>
                    </div>

                    {ped.pago?.comprobanteUrl && (
                      <p className="text-xs text-muted flex items-center gap-1.5">
                        <Receipt className="w-3.5 h-3.5 text-accent" />
                        <span>Comprobante: {ped.pago.comprobanteUrl}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-surface-border">
                    {ped.estadoPago === "PENDIENTE" && (
                      <>
                        <button
                          onClick={() => handleConfirmarPago(ped.id, false)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-dominant border border-surface-border text-muted hover:text-red-400 text-xs font-semibold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Rechazar</span>
                        </button>
                        <button
                          onClick={() => handleConfirmarPago(ped.id, true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-dominant text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Verificar pago</span>
                        </button>
                      </>
                    )}

                    {ped.estadoPago === "PAGADO" && (
                      <select
                        value={ped.estadoGeneral}
                        onChange={(e) =>
                          handleCambiarEstadoPedido(ped.id, e.target.value)
                        }
                        className="px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-xs font-semibold focus:outline-none focus:border-accent cursor-pointer"
                      >
                        {PASOS_PEDIDO.map((p) => (
                          <option key={p.id} value={p.id}>
                            Estado: {p.etiqueta}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}