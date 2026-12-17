import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  LayoutDashboard,
  Printer,
  Layers,
  Package,
  Users,
  DollarSign,
  Clock,
  AlertTriangle,
  Play,
  CheckCircle2,
  Plus,
  RefreshCw,
  Activity,
  Wrench,
  Scale,
  AlertCircle,
  Shield,
  Cpu,
  ArrowUpRight,
  Radio,
} from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import IniciarOrdenModal from "../components/IniciarOrdenModal";

const ESTILO_IMPRESORA = {
  DISPONIBLE: "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
  IMPRIMIENDO: "bg-accent/15 border-accent/40 text-accent",
  MANTENIMIENTO: "bg-red-500/15 border-red-500/40 text-red-400",
};

const ESTILO_ORDEN = {
  EN_COLA: "bg-dominant border-surface-border text-muted",
  IMPRIMIENDO: "bg-accent/15 border-accent/40 text-accent",
  POSTPROCESO: "bg-sky-500/15 border-sky-500/40 text-sky-400",
  TERMINADO: "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
};

export default function AdminPage() {
  const { usuario: adminActual } = useAuth();
  const [tab, setTab] = useState("dashboard");

  const [dashboard, setDashboard] = useState(null);
  const [ordenes, setOrdenes] = useState([]);
  const [filtroOrden, setFiltroOrden] = useState("");
  const [impresoras, setImpresoras] = useState([]);
  const [materiales, setMateriales] = useState([]);
  const [usuarios, setUsuarios] = useState([]);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [notificacion, setNotificacion] = useState("");

  const [ordenIniciar, setOrdenIniciar] = useState(null);

  const [formImp, setFormImp] = useState({
    nombre: "",
    modelo: "",
    tecnologia: "FDM",
    endpointApi: "",
  });

  const [formMat, setFormMat] = useState({
    nombre: "",
    tecnologia: "FDM",
    color: "",
    costoPorGramo: "",
    stockGramos: "1000",
  });

  const [recargaInput, setRecargaInput] = useState({});

  const mostrarAviso = (msg) => {
    setNotificacion(msg);
    setTimeout(() => setNotificacion(""), 3500);
  };

  const cargarTodo = useCallback(async () => {
    setCargando(true);
    setError("");
    try {
      const [dashRes, ordRes, impRes, matRes, usrRes] = await Promise.all([
        api.get("/taller/dashboard"),
        api.get("/taller/ordenes", {
          params: filtroOrden ? { estado: filtroOrden } : {},
        }),
        api.get("/taller/impresoras"),
        api.get("/materiales"),
        api.get("/usuarios"),
      ]);
      setDashboard(dashRes.data);
      setOrdenes(ordRes.data);
      setImpresoras(impRes.data);
      setMateriales(matRes.data);
      setUsuarios(usrRes.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "No se pudieron cargar los datos del taller."
      );
    } finally {
      setCargando(false);
    }
  }, [filtroOrden]);

  useEffect(() => {
    cargarTodo();
  }, [cargarTodo]);

  // Actualización en vivo cada 3 segundos mientras haya impresiones activas
  const hayOrdenImprimiendo = ordenes.some((o) => o.estado === "IMPRIMIENDO");

  useEffect(() => {
    if (!hayOrdenImprimiendo) return;
    const intervalo = setInterval(async () => {
      try {
        const [dashRes, ordRes, impRes] = await Promise.all([
          api.get("/taller/dashboard"),
          api.get("/taller/ordenes", {
            params: filtroOrden ? { estado: filtroOrden } : {},
          }),
          api.get("/taller/impresoras"),
        ]);
        setDashboard(dashRes.data);
        setOrdenes(ordRes.data);
        setImpresoras(impRes.data);
      } catch {
        // Silencioso en actualización de fondo
      }
    }, 3000);
    return () => clearInterval(intervalo);
  }, [hayOrdenImprimiendo, filtroOrden]);

  const handleActivarSimulacion = async (ordenId) => {
    setError("");
    try {
      const { data } = await api.post(`/taller/ordenes/${ordenId}/simular`, {
        duracionSegundos: 30,
      });
      mostrarAviso(data.message);
      cargarTodo();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo activar la simulación."
      );
    }
  };

  const handleFinalizarOrden = async (ordenId) => {
    setError("");
    try {
      const { data } = await api.patch(`/taller/ordenes/${ordenId}/finalizar`);
      mostrarAviso(data.message);
      cargarTodo();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo finalizar la orden."
      );
    }
  };

  const handleCrearImpresora = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/taller/impresoras", formImp);
      setFormImp({ nombre: "", modelo: "", tecnologia: "FDM", endpointApi: "" });
      mostrarAviso("Impresora registrada en la granja.");
      cargarTodo();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo registrar la impresora."
      );
    }
  };

  const handleCambiarEstadoImpresora = async (imp, nuevoEstado) => {
    setError("");
    try {
      await api.patch(`/taller/impresoras/${imp.id}`, { estado: nuevoEstado });
      mostrarAviso(`${imp.nombre} pasó a estado ${nuevoEstado}.`);
      cargarTodo();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo actualizar la impresora."
      );
    }
  };

  const handleCrearMaterial = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/materiales", {
        ...formMat,
        costoPorGramo: Number(formMat.costoPorGramo),
        stockGramos: Number(formMat.stockGramos || 0),
      });
      setFormMat({
        nombre: "",
        tecnologia: "FDM",
        color: "",
        costoPorGramo: "",
        stockGramos: "1000",
      });
      mostrarAviso("Material agregado al inventario.");
      cargarTodo();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo crear el material."
      );
    }
  };

  const handleRecargarMaterial = async (materialId) => {
    const gramos = Number(recargaInput[materialId] || 1000);
    if (Number.isNaN(gramos) || gramos <= 0) {
      setError("Ingresa una cantidad de gramos mayor a 0.");
      return;
    }
    setError("");
    try {
      const { data } = await api.patch(`/materiales/${materialId}/recargar`, {
        gramos,
      });
      mostrarAviso(data.message);
      setRecargaInput((prev) => ({ ...prev, [materialId]: "" }));
      cargarTodo();
    } catch (err) {
      setError(err.response?.data?.message || "No se pudo recargar el stock.");
    }
  };

  const handleCambiarRol = async (usuarioId, nuevoRol) => {
    setError("");
    try {
      await api.patch(`/usuarios/${usuarioId}/rol`, { rol: nuevoRol });
      mostrarAviso("Rol de usuario actualizado.");
      cargarTodo();
    } catch (err) {
      setError(err.response?.data?.message || "No se pudo actualizar el rol.");
    }
  };

  const pestanas = [
    { id: "dashboard", etiqueta: "Resumen KPI", icon: LayoutDashboard },
    { id: "ordenes", etiqueta: "Cola y Producción", icon: Activity },
    { id: "impresoras", etiqueta: "Impresoras", icon: Printer },
    { id: "materiales", etiqueta: "Inventario", icon: Layers },
    { id: "usuarios", etiqueta: "Usuarios", icon: Users },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-ink">
            Panel de Taller y Control
          </h1>
          <p className="text-sm text-muted">
            Monitorea ventas, gestiona la granja de impresoras, controla
            inventario de filamento/resina y supervisa órdenes en vivo.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {hayOrdenImprimiendo && (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-accent/15 border border-accent/40 text-accent text-xs font-semibold">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>Telemetría activa</span>
            </span>
          )}
          <button
            onClick={cargarTodo}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-secondary border border-surface-border text-xs font-semibold text-muted hover:text-ink cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sincronizar taller</span>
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

      {/* Pestañas */}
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

      {/* TAB 1: DASHBOARD KPI */}
      {tab === "dashboard" && (
        <div className="space-y-6">
          {cargando || !dashboard ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 rounded-xl bg-secondary border border-surface-border animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl bg-secondary border border-surface-border p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>Ventas del mes</span>
                    <DollarSign className="w-4 h-4 text-accent" />
                  </div>
                  <p className="text-2xl font-bold text-ink">
                    Bs. {Number(dashboard.ventasMesBs).toFixed(2)}
                  </p>
                  <p className="text-xs text-muted">
                    {dashboard.pedidosPagadosMes} pedidos pagados
                  </p>
                </div>

                <div className="rounded-xl bg-secondary border border-surface-border p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>Pedidos activos</span>
                    <Package className="w-4 h-4 text-accent" />
                  </div>
                  <p className="text-2xl font-bold text-ink">
                    {dashboard.pedidosActivos}
                  </p>
                  <Link
                    to="/mis-pedidos"
                    className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
                  >
                    <span>Validar pagos y entregas</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="rounded-xl bg-secondary border border-surface-border p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>Cotizaciones pendientes</span>
                    <Clock className="w-4 h-4 text-accent" />
                  </div>
                  <p className="text-2xl font-bold text-ink">
                    {dashboard.cotizacionesPendientes}
                  </p>
                  <Link
                    to="/cotizar"
                    className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
                  >
                    <span>Ir a bandeja de diseño</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="rounded-xl bg-secondary border border-surface-border p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>Impresoras disponibles</span>
                    <Printer className="w-4 h-4 text-accent" />
                  </div>
                  <p className="text-2xl font-bold text-ink">
                    {dashboard.taller.impresorasDisponibles} /{" "}
                    {dashboard.taller.totalImpresoras}
                  </p>
                  <p className="text-xs text-muted">
                    {dashboard.taller.ordenesImprimiendo} imprimiendo ·{" "}
                    {dashboard.taller.ordenesEnCola} en cola
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 rounded-2xl bg-secondary border border-surface-border p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-ink flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-accent" />
                      <span>Estado de la granja</span>
                    </h2>
                    <button
                      onClick={() => setTab("impresoras")}
                      className="text-xs text-accent hover:underline cursor-pointer"
                    >
                      Administrar
                    </button>
                  </div>

                  {dashboard.taller.impresoras.length === 0 ? (
                    <p className="text-xs text-muted py-6 text-center">
                      Aún no tienes impresoras registradas.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {dashboard.taller.impresoras.map((imp) => (
                        <div
                          key={imp.id}
                          className="p-3.5 rounded-xl bg-dominant border border-surface-border flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="text-sm font-semibold text-ink">
                              {imp.nombre}
                            </p>
                            <p className="text-xs text-muted">
                              {imp.modelo} · {imp.tecnologia}
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-semibold uppercase ${
                              ESTILO_IMPRESORA[imp.estado]
                            }`}
                          >
                            {imp.estado}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 rounded-2xl bg-secondary border border-surface-border p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-ink flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-accent" />
                      <span>Alertas de material bajo (&le; 200 g)</span>
                    </h2>
                    <button
                      onClick={() => setTab("materiales")}
                      className="text-xs text-accent hover:underline cursor-pointer"
                    >
                      Recargar
                    </button>
                  </div>

                  {dashboard.alertasMaterialBajo.length === 0 ? (
                    <div className="p-4 rounded-xl bg-dominant border border-surface-border text-xs text-muted flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        Todos los filamentos y resinas tienen stock saludable.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {dashboard.alertasMaterialBajo.map((mat) => (
                        <div
                          key={mat.id}
                          className="p-3 rounded-xl bg-dominant border border-red-500/30 flex items-center justify-between text-xs"
                        >
                          <div>
                            <p className="font-semibold text-ink">
                              {mat.nombre}
                            </p>
                            <p className="text-muted">Color: {mat.color}</p>
                          </div>
                          <span className="font-bold text-red-400">
                            {Number(mat.stockGramos).toFixed(1)} g
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: COLA Y ÓRDENES DE PRODUCCIÓN */}
      {tab === "ordenes" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {["", "EN_COLA", "IMPRIMIENDO", "POSTPROCESO", "TERMINADO"].map(
              (est) => (
                <button
                  key={est || "TODAS"}
                  onClick={() => setFiltroOrden(est)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    filtroOrden === est
                      ? "bg-accent text-dominant border-accent"
                      : "bg-secondary border-surface-border text-muted hover:text-ink"
                  }`}
                >
                  {est || "Todas las órdenes"}
                </button>
              )
            )}
          </div>

          {ordenes.length === 0 ? (
            <div className="rounded-2xl bg-secondary border border-surface-border p-12 text-center text-sm text-muted">
              No hay órdenes de impresión con ese filtro.
            </div>
          ) : (
            <div className="space-y-4">
              {ordenes.map((orden) => {
                const pct = Math.min(
                  100,
                  Math.max(0, Number(orden.progresoPct || 0))
                );

                return (
                  <article
                    key={orden.id}
                    className="rounded-2xl bg-secondary border border-surface-border p-5 space-y-4"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-bold text-ink">
                            Orden #{orden.id}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-dominant border border-surface-border text-[11px] font-mono text-muted">
                            Ref: F3D-{String(orden.pedidoId).padStart(4, "0")}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold uppercase ${
                              ESTILO_ORDEN[orden.estado]
                            }`}
                          >
                            {orden.estado}
                          </span>
                        </div>

                        <p className="text-xs text-muted">
                          Cliente:{" "}
                          <strong className="text-ink">
                            {orden.pedido?.usuario?.nombre || "—"}
                          </strong>
                          {orden.pedido?.cotizacion?.descripcion
                            ? ` · ${orden.pedido.cotizacion.descripcion}`
                            : orden.pedido?.detalles?.length > 0
                            ? ` · ${orden.pedido.detalles
                                .map((d) => d.producto?.titulo)
                                .join(", ")}`
                            : ""}
                        </p>

                        <div className="flex flex-wrap gap-4 text-xs text-muted">
                          <span>
                            Impresora:{" "}
                            <strong className="text-ink">
                              {orden.impresora
                                ? `${orden.impresora.nombre} (${orden.impresora.modelo})`
                                : "Sin asignar"}
                            </strong>
                          </span>
                          <span>
                            Material:{" "}
                            <strong className="text-ink">
                              {orden.material
                                ? `${orden.material.nombre} (${orden.material.color})`
                                : "Sin asignar"}
                            </strong>
                          </span>
                        </div>
                      </div>

                      {/* Acciones según estado */}
                      <div className="flex flex-wrap items-center gap-2">
                        {orden.estado === "EN_COLA" && (
                          <button
                            onClick={() => setOrdenIniciar(orden)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-dominant font-semibold text-xs cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Asignar e iniciar</span>
                          </button>
                        )}

                        {orden.estado === "IMPRIMIENDO" &&
                          (orden.simulacionActiva ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-accent/15 border border-accent/40 text-accent text-xs font-semibold">
                              <Radio className="w-3.5 h-3.5 animate-pulse" />
                              <span>Telemetría en vivo...</span>
                            </span>
                          ) : (
                            <button
                              onClick={() => handleActivarSimulacion(orden.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-dominant text-xs font-semibold cursor-pointer"
                            >
                              <Radio className="w-3.5 h-3.5" />
                              <span>Simular en vivo (30s)</span>
                            </button>
                          ))}

                        {(orden.estado === "POSTPROCESO" ||
                          orden.estado === "IMPRIMIENDO") && (
                          <button
                            onClick={() => handleFinalizarOrden(orden.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25 text-xs font-semibold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Finalizar y marcar LISTO</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {orden.estado !== "EN_COLA" && (
                      <div className="space-y-1.5 pt-2 border-t border-surface-border">
                        <div className="w-full h-2.5 rounded-full bg-dominant overflow-hidden">
                          <div
                            className="h-full bg-accent transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-xs text-muted">
                          <span>
                            Capa {orden.capaActual} / {orden.totalCapas}
                            {orden.archivoGcode
                              ? ` · Archivo: ${orden.archivoGcode}`
                              : ""}
                          </span>
                          <span className="font-bold text-ink">
                            {pct.toFixed(0)}%
                          </span>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: GRANJA DE IMPRESORAS */}
      {tab === "impresoras" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {impresoras.length === 0 ? (
              <div className="sm:col-span-2 rounded-2xl bg-secondary border border-surface-border p-10 text-center text-sm text-muted">
                Registra tu primera impresora 3D en el formulario de la derecha.
              </div>
            ) : (
              impresoras.map((imp) => {
                const ordenActiva = imp.ordenesImpresion?.[0];
                return (
                  <div
                    key={imp.id}
                    className="rounded-xl bg-secondary border border-surface-border p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-ink">
                            {imp.nombre}
                          </h3>
                          <p className="text-xs text-muted">
                            {imp.modelo} · {imp.tecnologia}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-semibold uppercase ${
                            ESTILO_IMPRESORA[imp.estado]
                          }`}
                        >
                          {imp.estado}
                        </span>
                      </div>

                      {imp.endpointApi && (
                        <p className="text-[11px] font-mono text-muted truncate">
                          API: {imp.endpointApi}
                        </p>
                      )}

                      {ordenActiva && (
                        <div className="p-3 rounded-lg bg-dominant border border-accent/30 space-y-1 text-xs">
                          <p className="font-semibold text-ink">
                            Orden #{ordenActiva.id} —{" "}
                            {Number(ordenActiva.progresoPct).toFixed(0)}%
                          </p>
                          <p className="text-muted">
                            Capa {ordenActiva.capaActual} /{" "}
                            {ordenActiva.totalCapas}
                          </p>
                        </div>
                      )}
                    </div>

                    {imp.estado !== "IMPRIMIENDO" && (
                      <button
                        onClick={() =>
                          handleCambiarEstadoImpresora(
                            imp,
                            imp.estado === "MANTENIMIENTO"
                              ? "DISPONIBLE"
                              : "MANTENIMIENTO"
                          )
                        }
                        className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-dominant border border-surface-border text-xs font-semibold text-muted hover:text-ink hover:border-accent cursor-pointer"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        <span>
                          {imp.estado === "MANTENIMIENTO"
                            ? "Marcar DISPONIBLE"
                            : "Enviar a MANTENIMIENTO"}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleCrearImpresora}
            className="lg:col-span-5 rounded-2xl bg-secondary border border-surface-border p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-ink flex items-center gap-2 border-b border-surface-border pb-3">
              <Plus className="w-4 h-4 text-accent" />
              <span>Registrar nueva impresora</span>
            </h2>

            <div className="space-y-1.5">
              <label className="text-xs uppercase text-muted">
                Nombre identificador
              </label>
              <input
                required
                value={formImp.nombre}
                onChange={(e) =>
                  setFormImp({ ...formImp, nombre: e.target.value })
                }
                placeholder="Ej. Impresora 02"
                className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs uppercase text-muted">Modelo</label>
              <input
                required
                value={formImp.modelo}
                onChange={(e) =>
                  setFormImp({ ...formImp, modelo: e.target.value })
                }
                placeholder="Ej. Elegoo Saturn 4 Ultra"
                className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs uppercase text-muted">Tecnología</label>
              <select
                value={formImp.tecnologia}
                onChange={(e) =>
                  setFormImp({ ...formImp, tecnologia: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
              >
                <option value="FDM">Filamento (FDM)</option>
                <option value="RESINA">Resina (SLA / MSLA)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs uppercase text-muted">
                Endpoint OctoPrint / Moonraker (opcional)
              </label>
              <input
                value={formImp.endpointApi}
                onChange={(e) =>
                  setFormImp({ ...formImp, endpointApi: e.target.value })
                }
                placeholder="http://192.168.1.51:7125"
                className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
              />
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-dominant font-semibold text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar impresora</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: INVENTARIO DE MATERIALES */}
      {tab === "materiales" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            {materiales.length === 0 ? (
              <div className="rounded-2xl bg-secondary border border-surface-border p-10 text-center text-sm text-muted">
                Aún no hay materiales en inventario.
              </div>
            ) : (
              materiales.map((mat) => {
                const stock = Number(mat.stockGramos);
                const esBajo = stock <= 200;

                return (
                  <div
                    key={mat.id}
                    className={`rounded-xl bg-secondary border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      esBajo ? "border-red-500/40" : "border-surface-border"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-ink">
                          {mat.nombre} — {mat.color}
                        </h3>
                        <span className="px-2 py-0.5 rounded bg-dominant border border-surface-border text-[10px] font-semibold text-muted uppercase">
                          {mat.tecnologia}
                        </span>
                        {esBajo && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/15 text-red-400 text-[10px] font-semibold">
                            <AlertTriangle className="w-3 h-3" />
                            Stock bajo
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted flex items-center gap-3">
                        <span>
                          Costo: Bs. {Number(mat.costoPorGramo).toFixed(2)}/g
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-ink">
                          <Scale className="w-3.5 h-3.5 text-accent" />
                          {stock.toFixed(1)} g disponibles
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        placeholder="1000 g"
                        value={recargaInput[mat.id] ?? ""}
                        onChange={(e) =>
                          setRecargaInput((prev) => ({
                            ...prev,
                            [mat.id]: e.target.value,
                          }))
                        }
                        className="w-24 px-2.5 py-1.5 rounded-lg bg-dominant border border-surface-border text-ink text-xs focus:outline-none focus:border-accent"
                      />
                      <button
                        onClick={() => handleRecargarMaterial(mat.id)}
                        className="px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-dominant font-semibold text-xs cursor-pointer shrink-0"
                      >
                        + Recargar
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleCrearMaterial}
            className="lg:col-span-5 rounded-2xl bg-secondary border border-surface-border p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-ink flex items-center gap-2 border-b border-surface-border pb-3">
              <Plus className="w-4 h-4 text-accent" />
              <span>Registrar filamento o resina</span>
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs uppercase text-muted">Nombre</label>
                <input
                  required
                  value={formMat.nombre}
                  onChange={(e) =>
                    setFormMat({ ...formMat, nombre: e.target.value })
                  }
                  placeholder="Ej. PETG / Resina 8K"
                  className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs uppercase text-muted">
                  Tecnología
                </label>
                <select
                  value={formMat.tecnologia}
                  onChange={(e) =>
                    setFormMat({ ...formMat, tecnologia: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                >
                  <option value="FDM">FDM</option>
                  <option value="RESINA">RESINA</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs uppercase text-muted">Color</label>
              <input
                required
                value={formMat.color}
                onChange={(e) =>
                  setFormMat({ ...formMat, color: e.target.value })
                }
                placeholder="Ej. Gris Mate"
                className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs uppercase text-muted">
                  Costo por gramo (Bs.)
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={formMat.costoPorGramo}
                  onChange={(e) =>
                    setFormMat({ ...formMat, costoPorGramo: e.target.value })
                  }
                  placeholder="0.30"
                  className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs uppercase text-muted">
                  Stock inicial (g)
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  value={formMat.stockGramos}
                  onChange={(e) =>
                    setFormMat({ ...formMat, stockGramos: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-dominant font-semibold text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Guardar material</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: USUARIOS Y ROLES */}
      {tab === "usuarios" && (
        <div className="rounded-2xl bg-secondary border border-surface-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-dominant border-b border-surface-border text-xs uppercase text-muted">
                <tr>
                  <th className="px-5 py-3.5">Usuario</th>
                  <th className="px-5 py-3.5">Correo</th>
                  <th className="px-5 py-3.5">Teléfono</th>
                  <th className="px-5 py-3.5">Rol</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {usuarios.map((u) => {
                  const esMismoAdmin = u.id === adminActual?.id;
                  return (
                    <tr key={u.id} className="hover:bg-dominant/40">
                      <td className="px-5 py-3.5 font-semibold text-ink">
                        {u.nombre}
                        {esMismoAdmin && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-accent/15 text-accent text-[10px] font-semibold">
                            Tú
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-muted">{u.email}</td>
                      <td className="px-5 py-3.5 text-muted">
                        {u.telefono || "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="inline-flex items-center gap-2">
                          <Shield className="w-3.5 h-3.5 text-accent" />
                          <select
                            value={u.rol}
                            disabled={esMismoAdmin}
                            onChange={(e) =>
                              handleCambiarRol(u.id, e.target.value)
                            }
                            className="px-2.5 py-1 rounded-lg bg-dominant border border-surface-border text-ink text-xs font-semibold focus:outline-none focus:border-accent cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <option value="CLIENTE">CLIENTE</option>
                            <option value="ADMIN_DISENADOR">
                              ADMIN_DISENADOR
                            </option>
                          </select>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <IniciarOrdenModal
        orden={ordenIniciar}
        impresoras={impresoras}
        materiales={materiales}
        onClose={() => setOrdenIniciar(null)}
        onIniciada={(msg) => {
          mostrarAviso(msg);
          cargarTodo();
        }}
      />
    </div>
  );
}