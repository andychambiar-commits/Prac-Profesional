import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Calculator,
  PenTool,
  ClipboardList,
  Inbox,
  Upload,
  FileCode2,
  Layers,
  Clock,
  Scale,
  CheckCircle2,
  XCircle,
  ShoppingCart,
  AlertCircle,
  Send,
  LogIn,
  User,
  Mail,
  Phone,
  Sliders,
} from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import PresupuestarModal from "../components/PresupuestarModal";

const formatearMinutos = (min) => {
  if (!min) return "—";
  const horas = Math.floor(min / 60);
  const resto = min % 60;
  if (horas === 0) return `${resto} min`;
  return `${horas}h ${resto}m`;
};

const ESTILOS_ESTADO = {
  PENDIENTE: "bg-dominant border-surface-border text-muted",
  COTIZADO: "bg-accent/15 border-accent/40 text-accent",
  APROBADO: "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
  RECHAZADO: "bg-red-500/15 border-red-500/40 text-red-400",
};

const ALTURAS_CAPA = [
  { valor: "0.05", etiqueta: "0.05 mm (Ultra detalle — Resina)" },
  { valor: "0.12", etiqueta: "0.12 mm (Detalle fino)" },
  { valor: "0.16", etiqueta: "0.16 mm (Calidad media-alta)" },
  { valor: "0.2", etiqueta: "0.20 mm (Estándar recomendado)" },
  { valor: "0.28", etiqueta: "0.28 mm (Prototipo rápido)" },
];

export default function CotizarPage() {
  const { usuario, esAdmin } = useAuth();
  const { setCotizacionActiva } = useCart();
  const navigate = useNavigate();

  const [tab, setTab] = useState("impresion"); // impresion | diseno | mias | admin
  const [materiales, setMateriales] = useState([]);
  const [misCotizaciones, setMisCotizaciones] = useState([]);
  const [todasCotizaciones, setTodasCotizaciones] = useState([]);
  const [filtroEstadoAdmin, setFiltroEstadoAdmin] = useState("");

  const [error, setError] = useState("");
  const [notificacion, setNotificacion] = useState("");

  // Formulario Impresión Automática
  const [filtroTec, setFiltroTec] = useState("");
  const [formImp, setFormImp] = useState({
    materialId: "",
    alturaCapaMm: "0.2",
    rellenoPct: 20,
    descripcion: "",
  });
  const [archivoImp, setArchivoImp] = useState(null);
  const [calculando, setCalculando] = useState(false);
  const [resultadoImp, setResultadoImp] = useState(null);

  // Formulario Diseño a Medida
  const [formDiseno, setFormDiseno] = useState({
    descripcion: "",
    materialId: "",
  });
  const [archivoDiseno, setArchivoDiseno] = useState(null);
  const [enviandoDiseno, setEnviandoDiseno] = useState(false);

  // Modal Admin presupuestar
  const [cotizacionPresupuestar, setCotizacionPresupuestar] = useState(null);

  const mostrarAviso = (msg) => {
    setNotificacion(msg);
    setTimeout(() => setNotificacion(""), 3200);
  };

  const cargarMateriales = useCallback(async () => {
    try {
      const { data } = await api.get("/materiales");
      setMateriales(data);
      if (data.length > 0 && !formImp.materialId) {
        setFormImp((prev) => ({ ...prev, materialId: String(data[0].id) }));
      }
    } catch {
      setError("No se pudieron cargar los materiales disponibles.");
    }
  }, [formImp.materialId]);

  const cargarMisCotizaciones = useCallback(async () => {
    if (!usuario) return;
    try {
      const { data } = await api.get("/cotizaciones/mias");
      setMisCotizaciones(data);
    } catch {
      setError("No se pudo cargar tu historial de cotizaciones.");
    }
  }, [usuario]);

  const cargarTodasAdmin = useCallback(async () => {
    if (!esAdmin) return;
    try {
      const params = {};
      if (filtroEstadoAdmin) params.estado = filtroEstadoAdmin;
      const { data } = await api.get("/cotizaciones", { params });
      setTodasCotizaciones(data);
    } catch {
      setError("No se pudo cargar la bandeja de cotizaciones.");
    }
  }, [esAdmin, filtroEstadoAdmin]);

  useEffect(() => {
    cargarMateriales();
  }, [cargarMateriales]);

  useEffect(() => {
    if (tab === "mias") cargarMisCotizaciones();
    if (tab === "admin") cargarTodasAdmin();
  }, [tab, cargarMisCotizaciones, cargarTodasAdmin]);

  const materialesFiltrados = filtroTec
    ? materiales.filter((m) => m.tecnologia === filtroTec)
    : materiales;

  // Enviar cotización automática
  const handleCotizarImpresion = async (e) => {
    e.preventDefault();
    setError("");
    if (!usuario) {
      setError("Inicia sesión para generar y guardar tu cotización.");
      return;
    }

    setCalculando(true);
    try {
      const formData = new FormData();
      formData.append("materialId", formImp.materialId);
      formData.append("alturaCapaMm", formImp.alturaCapaMm);
      formData.append("rellenoPct", String(formImp.rellenoPct));
      if (formImp.descripcion.trim()) {
        formData.append("descripcion", formImp.descripcion.trim());
      }
      if (archivoImp) {
        formData.append("archivo", archivoImp);
      }

      const { data } = await api.post("/cotizaciones/impresion", formData);
      setResultadoImp(data.cotizacion);
      mostrarAviso("Presupuesto calculado y guardado correctamente.");
      cargarMisCotizaciones();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo calcular la cotización."
      );
    } finally {
      setCalculando(false);
    }
  };

  // Enviar solicitud de diseño a medida
  const handleSolicitarDiseno = async (e) => {
    e.preventDefault();
    setError("");
    if (!usuario) {
      setError("Inicia sesión para enviar una solicitud de diseño.");
      return;
    }

    setEnviandoDiseno(true);
    try {
      const formData = new FormData();
      formData.append("descripcion", formDiseno.descripcion.trim());
      if (formDiseno.materialId) {
        formData.append("materialId", formDiseno.materialId);
      }
      if (archivoDiseno) {
        formData.append("archivo", archivoDiseno);
      }

      await api.post("/cotizaciones/diseno", formData);
      setFormDiseno({ descripcion: "", materialId: "" });
      setArchivoDiseno(null);
      mostrarAviso(
        "Solicitud enviada. Queda pendiente de presupuesto por el diseñador."
      );
      setTab("mias");
      cargarMisCotizaciones();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo enviar la solicitud."
      );
    } finally {
      setEnviandoDiseno(false);
    }
  };

  // Aprobar o rechazar cotización (Cliente)
  const handleResponder = async (cotizacionId, estado) => {
    setError("");
    try {
      const { data } = await api.patch(
        `/cotizaciones/${cotizacionId}/responder`,
        { estado }
      );
      mostrarAviso(`Cotización #${cotizacionId} marcada como ${estado}.`);

      if (resultadoImp?.id === cotizacionId) {
        setResultadoImp(data.cotizacion);
      }
      cargarMisCotizaciones();
      if (esAdmin) cargarTodasAdmin();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo actualizar la cotización."
      );
    }
  };

  // Enviar cotización aprobada al carrito híbrido
  const handleLlevarAlCarrito = (cot) => {
    setCotizacionActiva(cot);
    navigate("/carrito");
  };

  const pestanas = [
    { id: "impresion", etiqueta: "Cotizar Impresión 3D", icon: Calculator },
    { id: "diseno", etiqueta: "Diseño a Medida", icon: PenTool },
    ...(usuario
      ? [{ id: "mias", etiqueta: "Mis Cotizaciones", icon: ClipboardList }]
      : []),
    ...(esAdmin
      ? [{ id: "admin", etiqueta: "Bandeja Admin", icon: Inbox }]
      : []),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Encabezado */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-ink">
          Cotización y Diseño 3D
        </h1>
        <p className="text-sm text-muted">
          Calcula el costo instantáneo de tus archivos STL/GCODE o solicita un
          modelado personalizado.
        </p>
      </div>

      {/* Aviso si no inició sesión */}
      {!usuario && (
        <div className="rounded-xl bg-secondary border border-accent/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-ink">
            <AlertCircle className="w-5 h-5 text-accent shrink-0" />
            <span>
              Puedes explorar los materiales, pero necesitas iniciar sesión para
              generar y aprobar cotizaciones.
            </span>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-dominant font-semibold text-xs shrink-0"
          >
            <LogIn className="w-4 h-4" />
            <span>Iniciar sesión</span>
          </Link>
        </div>
      )}

      {/* Notificaciones */}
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

      {/* Selector de pestañas (Superficie secundaria 30%) */}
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

      {/* ==================================================
          TAB 1: COTIZADOR AUTOMÁTICO DE IMPRESIÓN
         ================================================== */}
      {tab === "impresion" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Formulario */}
          <form
            onSubmit={handleCotizarImpresion}
            className="lg:col-span-7 rounded-2xl bg-secondary border border-surface-border p-6 space-y-5"
          >
            <div className="flex items-center gap-2 border-b border-surface-border pb-3">
              <Sliders className="w-4 h-4 text-accent" />
              <h2 className="text-base font-bold text-ink">
                Parámetros de manufactura
              </h2>
            </div>

            {/* Zona de archivo 3D */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase tracking-wider text-muted">
                Archivo 3D (.stl, .gcode, .3mf, .obj)
              </label>
              <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-xl bg-dominant border border-dashed border-surface-border hover:border-accent transition-colors cursor-pointer text-center">
                <Upload className="w-6 h-6 text-accent" />
                {archivoImp ? (
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-ink">
                      {archivoImp.name}
                    </p>
                    <p className="text-xs text-muted">
                      {(archivoImp.size / 1024 / 1024).toFixed(2)} MB — Haz clic
                      para cambiar
                    </p>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-ink">
                      Seleccionar archivo STL o GCODE
                    </p>
                    <p className="text-xs text-muted">
                      El servidor analizará el volumen geométrico o los
                      metadatos del laminador (opcional para estimación rápida)
                    </p>
                  </div>
                )}
                <input
                  type="file"
                  accept=".stl,.gcode,.3mf,.obj"
                  onChange={(e) => setArchivoImp(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            {/* Tecnología y Material */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted">
                  Tecnología
                </label>
                <select
                  value={filtroTec}
                  onChange={(e) => {
                    const tec = e.target.value;
                    setFiltroTec(tec);
                    const compatibles = tec
                      ? materiales.filter((m) => m.tecnologia === tec)
                      : materiales;
                    if (compatibles.length > 0) {
                      setFormImp((prev) => ({
                        ...prev,
                        materialId: String(compatibles[0].id),
                      }));
                    }
                  }}
                  className="w-full px-3 py-2.5 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                >
                  <option value="">Todas</option>
                  <option value="FDM">Filamento (FDM)</option>
                  <option value="RESINA">Resina (SLA/MSLA)</option>
                </select>
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted">
                  Material disponible
                </label>
                <select
                  required
                  value={formImp.materialId}
                  onChange={(e) =>
                    setFormImp({ ...formImp, materialId: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                >
                  {materialesFiltrados.length === 0 ? (
                    <option value="">No hay materiales registrados</option>
                  ) : (
                    materialesFiltrados.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nombre} — {m.color} ({m.tecnologia}) · Bs.{" "}
                        {Number(m.costoPorGramo).toFixed(2)}/g
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Altura de capa y Relleno */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted">
                  Altura de capa
                </label>
                <select
                  value={formImp.alturaCapaMm}
                  onChange={(e) =>
                    setFormImp({ ...formImp, alturaCapaMm: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                >
                  {ALTURAS_CAPA.map((c) => (
                    <option key={c.valor} value={c.valor}>
                      {c.etiqueta}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted">
                  <label>Relleno interno (Infill)</label>
                  <span className="text-accent font-bold">
                    {formImp.rellenoPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={formImp.rellenoPct}
                  onChange={(e) =>
                    setFormImp({
                      ...formImp,
                      rellenoPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-accent cursor-pointer mt-2"
                />
                <div className="flex justify-between text-[11px] text-muted">
                  <span>10% (Decorativo)</span>
                  <span>50% (Funcional)</span>
                  <span>100% (Sólido)</span>
                </div>
              </div>
            </div>

            {/* Notas opcionales */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase tracking-wider text-muted">
                Notas técnicas (opcional)
              </label>
              <input
                type="text"
                value={formImp.descripcion}
                onChange={(e) =>
                  setFormImp({ ...formImp, descripcion: e.target.value })
                }
                placeholder="Ej. Orientación horizontal, tolerancia para tornillos M3..."
                className="w-full px-3 py-2.5 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
              />
            </div>

            <button
              type="submit"
              disabled={calculando || !formImp.materialId}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-50 text-dominant font-semibold text-sm transition-colors cursor-pointer"
            >
              <Calculator className="w-4 h-4" />
              <span>
                {calculando
                  ? "Analizando archivo y calculando..."
                  : "Calcular presupuesto"}
              </span>
            </button>
          </form>

          {/* Tarjeta de resultado inmediato */}
          <div className="lg:col-span-5 rounded-2xl bg-secondary border border-surface-border p-6 flex flex-col justify-between space-y-6">
            {!resultadoImp ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-dominant border border-surface-border flex items-center justify-center text-accent">
                  <FileCode2 className="w-7 h-7" />
                </div>
                <h3 className="text-base font-semibold text-ink">
                  Resumen de presupuesto
                </h3>
                <p className="text-xs text-muted max-w-xs leading-relaxed">
                  Configura el material, altura de capa y sube tu archivo 3D
                  para conocer peso estimado, tiempo de máquina y precio final.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Cotización #{resultadoImp.id}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold uppercase ${
                        ESTILOS_ESTADO[resultadoImp.estado]
                      }`}
                    >
                      {resultadoImp.estado}
                    </span>
                  </div>

                  <div className="p-5 rounded-xl bg-dominant border border-surface-border text-center space-y-1">
                    <p className="text-xs uppercase tracking-wider text-muted">
                      Precio estimado total
                    </p>
                    <p className="text-4xl font-bold text-accent">
                      Bs. {Number(resultadoImp.precioFinal).toFixed(2)}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl bg-dominant border border-surface-border space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-muted">
                        <Scale className="w-3.5 h-3.5 text-accent" />
                        <span>Peso estimado</span>
                      </div>
                      <p className="text-base font-bold text-ink">
                        {Number(resultadoImp.pesoEstimadoG).toFixed(1)} g
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-dominant border border-surface-border space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-muted">
                        <Clock className="w-3.5 h-3.5 text-accent" />
                        <span>Tiempo máquina</span>
                      </div>
                      <p className="text-base font-bold text-ink">
                        {formatearMinutos(resultadoImp.tiempoEstimadoMin)}
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-dominant border border-surface-border space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted">Material:</span>
                      <span className="text-ink font-medium">
                        {resultadoImp.material?.nombre} (
                        {resultadoImp.material?.color})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted">Capa / Relleno:</span>
                      <span className="text-ink font-medium">
                        {resultadoImp.alturaCapaMm} mm ·{" "}
                        {resultadoImp.rellenoPct}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Acciones de aprobación inmediata */}
                <div className="space-y-2 pt-2">
                  {resultadoImp.estado === "COTIZADO" && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleResponder(resultadoImp.id, "RECHAZADO")
                        }
                        className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-dominant border border-surface-border text-muted hover:text-red-400 text-xs font-semibold cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Rechazar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleResponder(resultadoImp.id, "APROBADO")
                        }
                        className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-dominant text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Aprobar precio</span>
                      </button>
                    </div>
                  )}

                  {resultadoImp.estado === "APROBADO" && (
                    <button
                      type="button"
                      onClick={() => handleLlevarAlCarrito(resultadoImp)}
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-accent hover:bg-accent-hover text-dominant font-semibold text-sm cursor-pointer"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      <span>Llevar cotización al carrito</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================================================
          TAB 2: SOLICITUD DE DISEÑO 3D A MEDIDA
         ================================================== */}
      {tab === "diseno" && (
        <div className="max-w-3xl rounded-2xl bg-secondary border border-surface-border p-6 sm:p-8 space-y-6">
          <div className="space-y-1 border-b border-surface-border pb-4">
            <h2 className="text-lg font-bold text-ink">
              Solicitud de modelado 3D personalizado
            </h2>
            <p className="text-xs text-muted">
              ¿No tienes el archivo 3D? Envía bocetos, fotos o planos técnicos.
              El diseñador evaluará la complejidad y te enviará un presupuesto.
            </p>
          </div>

          <form onSubmit={handleSolicitarDiseno} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase tracking-wider text-muted">
                Descripción técnica y medidas aproximadas
              </label>
              <textarea
                required
                minLength={10}
                rows={4}
                value={formDiseno.descripcion}
                onChange={(e) =>
                  setFormDiseno({ ...formDiseno, descripcion: e.target.value })
                }
                placeholder="Ej. Necesito modelar una carcasa protectora para placa ESP32 con pantalla OLED de 0.96 pulgadas, espacio para batería 18650 y tapa deslizable..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase tracking-wider text-muted">
                Material de impresión preferido (opcional)
              </label>
              <select
                value={formDiseno.materialId}
                onChange={(e) =>
                  setFormDiseno({ ...formDiseno, materialId: e.target.value })
                }
                className="w-full px-3 py-2.5 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
              >
                <option value="">A recomendación del diseñador</option>
                {materiales.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre} — {m.color} ({m.tecnologia})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase tracking-wider text-muted">
                Archivo de referencia (.jpg, .png, .webp, .pdf, .stl)
              </label>
              <label className="flex items-center gap-3 p-4 rounded-xl bg-dominant border border-dashed border-surface-border hover:border-accent transition-colors cursor-pointer">
                <Upload className="w-5 h-5 text-accent shrink-0" />
                <div className="text-xs">
                  <p className="font-semibold text-ink">
                    {archivoDiseno
                      ? archivoDiseno.name
                      : "Adjuntar boceto, plano o imagen de referencia"}
                  </p>
                  <p className="text-muted">Tamaño máximo: 50 MB</p>
                </div>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,.stl,.3mf,.obj"
                  onChange={(e) =>
                    setArchivoDiseno(e.target.files?.[0] || null)
                  }
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={enviandoDiseno}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-50 text-dominant font-semibold text-sm cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>
                {enviandoDiseno
                  ? "Enviando solicitud..."
                  : "Enviar solicitud al diseñador"}
              </span>
            </button>
          </form>
        </div>
      )}

      {/* ==================================================
          TAB 3: MIS COTIZACIONES (CLIENTE)
         ================================================== */}
      {tab === "mias" && (
        <div className="space-y-4">
          {misCotizaciones.length === 0 ? (
            <div className="rounded-2xl bg-secondary border border-surface-border p-12 text-center space-y-2">
              <ClipboardList className="w-10 h-10 text-muted mx-auto" />
              <h2 className="text-base font-semibold text-ink">
                Aún no tienes cotizaciones
              </h2>
              <p className="text-xs text-muted">
                Sube un archivo 3D o envía una solicitud de diseño a medida para
                comenzar.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {misCotizaciones.map((cot) => (
                <article
                  key={cot.id}
                  className="rounded-xl bg-secondary border border-surface-border p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-ink">
                          #{cot.id}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-dominant border border-surface-border text-[11px] text-muted">
                          {cot.tipo === "IMPRESION"
                            ? "Impresión 3D"
                            : "Diseño a Medida"}
                        </span>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold uppercase ${
                          ESTILOS_ESTADO[cot.estado]
                        }`}
                      >
                        {cot.estado}
                      </span>
                    </div>

                    {cot.descripcion && (
                      <p className="text-sm text-ink leading-relaxed">
                        {cot.descripcion}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-3 text-xs text-muted">
                      {cot.material && (
                        <span className="inline-flex items-center gap-1">
                          <Layers className="w-3.5 h-3.5 text-accent" />
                          {cot.material.nombre} ({cot.material.color})
                        </span>
                      )}
                      {cot.pesoEstimadoG && (
                        <span className="inline-flex items-center gap-1">
                          <Scale className="w-3.5 h-3.5 text-accent" />
                          {Number(cot.pesoEstimadoG).toFixed(1)} g
                        </span>
                      )}
                      {cot.tiempoEstimadoMin && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-accent" />
                          {formatearMinutos(cot.tiempoEstimadoMin)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-surface-border flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase text-muted">
                        Presupuesto
                      </p>
                      <p className="text-lg font-bold text-ink">
                        {cot.precioFinal
                          ? `Bs. ${Number(cot.precioFinal).toFixed(2)}`
                          : "Pendiente"}
                      </p>
                    </div>

                    {cot.estado === "COTIZADO" && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleResponder(cot.id, "RECHAZADO")}
                          className="flex items-center gap-1 px-3 py-2 rounded-lg bg-dominant border border-surface-border text-muted hover:text-red-400 text-xs font-semibold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Rechazar</span>
                        </button>
                        <button
                          onClick={() => handleResponder(cot.id, "APROBADO")}
                          className="flex items-center gap-1 px-3.5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-dominant text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Aprobar</span>
                        </button>
                      </div>
                    )}

                    {cot.estado === "APROBADO" && (
                      <button
                        onClick={() => handleLlevarAlCarrito(cot)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-dominant text-xs font-semibold cursor-pointer"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>Llevar al carrito</span>
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================================================
          TAB 4: BANDEJA DE COTIZACIONES (ADMIN-DISEÑADOR)
         ================================================== */}
      {tab === "admin" && esAdmin && (
        <div className="space-y-4">
          {/* Filtro por estado */}
          <div className="flex flex-wrap items-center gap-2">
            {["", "PENDIENTE", "COTIZADO", "APROBADO", "RECHAZADO"].map(
              (est) => (
                <button
                  key={est || "TODOS"}
                  onClick={() => setFiltroEstadoAdmin(est)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    filtroEstadoAdmin === est
                      ? "bg-accent text-dominant border-accent"
                      : "bg-secondary border-surface-border text-muted hover:text-ink"
                  }`}
                >
                  {est || "Todos"}
                </button>
              )
            )}
          </div>

          {todasCotizaciones.length === 0 ? (
            <div className="rounded-2xl bg-secondary border border-surface-border p-12 text-center space-y-2">
              <Inbox className="w-10 h-10 text-muted mx-auto" />
              <p className="text-sm text-muted">
                No hay cotizaciones con ese filtro.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {todasCotizaciones.map((cot) => (
                <div
                  key={cot.id}
                  className="rounded-xl bg-secondary border border-surface-border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-ink">
                        Cotización #{cot.id}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-dominant border border-surface-border text-[11px] text-muted">
                        {cot.tipo === "IMPRESION"
                          ? "Impresión 3D"
                          : "Diseño a Medida"}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold uppercase ${
                          ESTILOS_ESTADO[cot.estado]
                        }`}
                      >
                        {cot.estado}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-4 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-accent" />
                        {cot.usuario?.nombre}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-accent" />
                        {cot.usuario?.email}
                      </span>
                      {cot.usuario?.telefono && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-accent" />
                          {cot.usuario.telefono}
                        </span>
                      )}
                    </div>

                    {cot.descripcion && (
                      <p className="text-sm text-ink/90">{cot.descripcion}</p>
                    )}

                    <div className="flex flex-wrap gap-4 text-xs text-muted">
                      {cot.material && (
                        <span>
                          Material: {cot.material.nombre} ({cot.material.color})
                        </span>
                      )}
                      {cot.urlArchivoRef && (
                        <span>Archivo: {cot.urlArchivoRef}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between lg:justify-end gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 border-surface-border">
                    <div className="text-left lg:text-right">
                      <p className="text-[11px] uppercase text-muted">Precio</p>
                      <p className="text-lg font-bold text-ink">
                        {cot.precioFinal
                          ? `Bs. ${Number(cot.precioFinal).toFixed(2)}`
                          : "Sin definir"}
                      </p>
                    </div>

                    {(cot.estado === "PENDIENTE" ||
                      cot.estado === "COTIZADO") && (
                      <button
                        onClick={() => setCotizacionPresupuestar(cot)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-dominant font-semibold text-xs cursor-pointer"
                      >
                        <Calculator className="w-3.5 h-3.5" />
                        <span>
                          {cot.estado === "PENDIENTE"
                            ? "Presupuestar"
                            : "Ajustar"}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal Admin */}
      <PresupuestarModal
        cotizacion={cotizacionPresupuestar}
        materiales={materiales}
        onClose={() => setCotizacionPresupuestar(null)}
        onGuardado={() => {
          mostrarAviso("Presupuesto enviado al cliente.");
          cargarTodasAdmin();
          cargarMisCotizaciones();
        }}
      />
    </div>
  );
}