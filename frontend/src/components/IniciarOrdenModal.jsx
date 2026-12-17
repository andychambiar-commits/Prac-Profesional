import { useState, useEffect, useMemo } from "react";
import {
  X,
  Play,
  Upload,
  AlertCircle,
  Printer,
  Layers,
  Clock,
  Scale,
  Radio,
} from "lucide-react";
import api from "../api/client";

const formatearMinutos = (min) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h > 0 ? `${h}h ${m}m` : `${m} min`;
};

export default function IniciarOrdenModal({
  orden,
  impresoras,
  materiales,
  onClose,
  onIniciada,
}) {
  const impresorasDisponibles = impresoras.filter(
    (imp) => imp.estado === "DISPONIBLE"
  );

  const [impresoraId, setImpresoraId] = useState("");
  const [materialId, setMaterialId] = useState("");
  const [archivoGcode, setArchivoGcode] = useState(null);
  const [modoTelemetria, setModoTelemetria] = useState("30"); // "30" | "60" | "0" (real) | "externo"
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  const impresoraSeleccionada = impresorasDisponibles.find(
    (i) => String(i.id) === String(impresoraId)
  );

  const materialesCompatibles = impresoraSeleccionada
    ? materiales.filter(
        (m) => m.tecnologia === impresoraSeleccionada.tecnologia
      )
    : materiales;

  useEffect(() => {
    if (!orden) return;
    setError("");
    setArchivoGcode(null);
    setModoTelemetria("30");

    if (impresorasDisponibles.length > 0) {
      const impInicial = impresorasDisponibles[0];
      setImpresoraId(String(impInicial.id));
      const compat = materiales.filter(
        (m) => m.tecnologia === impInicial.tecnologia
      );
      setMaterialId(compat.length > 0 ? String(compat[0].id) : "");
    } else {
      setImpresoraId("");
      setMaterialId("");
    }
  }, [orden]);

  // Vista previa del cálculo automático según características del modelo/pedido y tecnología
  const estimacionPrevia = useMemo(() => {
    if (!orden) return null;
    const esResina = impresoraSeleccionada?.tecnologia === "RESINA";

    if (orden.pedido?.cotizacion) {
      const cot = orden.pedido.cotizacion;
      const gramos = Number(cot.pesoEstimadoG || (esResina ? 35 : 45));
      const minutos = Number(
        cot.tiempoEstimadoMin || Math.round(gramos * (esResina ? 2.1 : 2.8))
      );
      const capaMm = Number(cot.alturaCapaMm || (esResina ? 0.05 : 0.2));
      const factorCapa = 0.2 / Math.max(0.05, capaMm);
      const capas = Math.max(
        100,
        Math.round(minutos * (esResina ? 3.5 : 1.4) * Math.min(2.5, factorCapa))
      );
      return { gramos, minutos, capas, fuente: "Cotización 3D" };
    }

    const fisicos = (orden.pedido?.detalles || []).filter(
      (d) => d.producto?.tipo === "FISICO"
    );
    if (fisicos.length > 0) {
      let g = 0;
      let m = 0;
      for (const det of fisicos) {
        const precio = Number(det.producto?.precioBase || 50);
        const cant = Number(det.cantidad || 1);
        const gUnit = Math.max(20, Math.min(280, precio * (esResina ? 0.45 : 0.65)));
        g += gUnit * cant;
        m += gUnit * (esResina ? 2.1 : 2.7) * cant;
      }
      return {
        gramos: Number(g.toFixed(1)),
        minutos: Math.max(20, Math.round(m)),
        capas: Math.max(120, Math.round(m * (esResina ? 4.2 : 1.45))),
        fuente: "Modelo de catálogo",
      };
    }

    return {
      gramos: 40,
      minutos: esResina ? 90 : 120,
      capas: esResina ? 420 : 200,
      fuente: "Estimación estándar",
    };
  }, [orden, impresoraSeleccionada]);

  if (!orden) return null;

  const handleCambiarImpresora = (nuevoId) => {
    setImpresoraId(nuevoId);
    const imp = impresorasDisponibles.find((i) => String(i.id) === nuevoId);
    if (imp) {
      const compat = materiales.filter((m) => m.tecnologia === imp.tecnologia);
      setMaterialId(compat.length > 0 ? String(compat[0].id) : "");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setEnviando(true);

    try {
      const formData = new FormData();
      formData.append("impresoraId", impresoraId);
      formData.append("materialId", materialId);
      formData.append(
        "simularTiempoReal",
        modoTelemetria === "externo" ? "false" : "true"
      );
      if (modoTelemetria !== "externo") {
        formData.append("duracionSimulacionSeg", modoTelemetria);
      }
      if (archivoGcode) {
        formData.append("gcode", archivoGcode);
      }

      const { data } = await api.post(
        `/taller/ordenes/${orden.id}/iniciar`,
        formData
      );
      onIniciada(data.message);
      onClose();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo iniciar la orden de impresión."
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-secondary border border-surface-border overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-border">
          <div className="flex items-center gap-2">
            <Play className="w-4 h-4 text-accent" />
            <h2 className="text-base font-bold text-ink">
              Iniciar Orden #{orden.id} (Ref: F3D-
              {String(orden.pedidoId).padStart(4, "0")})
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-dominant cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {impresorasDisponibles.length === 0 ? (
            <div className="p-4 rounded-xl bg-dominant border border-accent/40 text-xs text-muted space-y-1">
              <p className="font-semibold text-ink">
                No hay impresoras disponibles
              </p>
              <p>
                Espera a que alguna impresora termine su trabajo actual o
                registra una nueva máquina.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted flex items-center gap-1.5">
                  <Printer className="w-3.5 h-3.5 text-accent" />
                  <span>Impresora disponible</span>
                </label>
                <select
                  required
                  value={impresoraId}
                  onChange={(e) => handleCambiarImpresora(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                >
                  {impresorasDisponibles.map((imp) => (
                    <option key={imp.id} value={imp.id}>
                      {imp.nombre} — {imp.modelo} ({imp.tecnologia})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-accent" />
                  <span>
                    Material compatible ({impresoraSeleccionada?.tecnologia})
                  </span>
                </label>
                <select
                  required
                  value={materialId}
                  onChange={(e) => setMaterialId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                >
                  {materialesCompatibles.length === 0 ? (
                    <option value="">
                      No hay materiales {impresoraSeleccionada?.tecnologia} en
                      inventario
                    </option>
                  ) : (
                    materialesCompatibles.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nombre} — {m.color} (Stock:{" "}
                        {Number(m.stockGramos).toFixed(1)} g)
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Resumen automático calculado por el sistema */}
              {estimacionPrevia && (
                <div className="p-4 rounded-xl bg-dominant border border-surface-border space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-muted">
                    <span>Cálculo automático del modelo</span>
                    <span className="text-accent font-semibold">
                      {archivoGcode ? "Lectura desde .gcode" : estimacionPrevia.fuente}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-lg bg-secondary border border-surface-border">
                      <Scale className="w-3.5 h-3.5 text-accent mx-auto mb-1" />
                      <p className="text-xs font-bold text-ink">
                        {archivoGcode ? "Auto" : `${estimacionPrevia.gramos} g`}
                      </p>
                      <p className="text-[10px] text-muted">Consumo</p>
                    </div>
                    <div className="p-2 rounded-lg bg-secondary border border-surface-border">
                      <Clock className="w-3.5 h-3.5 text-accent mx-auto mb-1" />
                      <p className="text-xs font-bold text-ink">
                        {archivoGcode
                          ? "Auto"
                          : formatearMinutos(estimacionPrevia.minutos)}
                      </p>
                      <p className="text-[10px] text-muted">Tiempo est.</p>
                    </div>
                    <div className="p-2 rounded-lg bg-secondary border border-surface-border">
                      <Layers className="w-3.5 h-3.5 text-accent mx-auto mb-1" />
                      <p className="text-xs font-bold text-ink">
                        {archivoGcode ? "Auto" : estimacionPrevia.capas}
                      </p>
                      <p className="text-[10px] text-muted">Capas</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Subida opcional de .gcode */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted">
                  Archivo laminado (.gcode — opcional para datos exactos)
                </label>
                <label className="flex items-center gap-3 p-3 rounded-xl bg-dominant border border-dashed border-surface-border hover:border-accent transition-colors cursor-pointer">
                  <Upload className="w-4 h-4 text-accent shrink-0" />
                  <span className="text-xs text-ink truncate">
                    {archivoGcode
                      ? archivoGcode.name
                      : "Subir .gcode (sobrescribe el cálculo con metadatos reales)"}
                  </span>
                  <input
                    type="file"
                    accept=".gcode,.gco,.g"
                    onChange={(e) =>
                      setArchivoGcode(e.target.files?.[0] || null)
                    }
                    className="hidden"
                  />
                </label>
              </div>

              {/* Modo de seguimiento en tiempo real */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-accent" />
                  <span>Seguimiento de telemetría</span>
                </label>
                <select
                  value={modoTelemetria}
                  onChange={(e) => setModoTelemetria(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-xs focus:outline-none focus:border-accent"
                >
                  <option value="30">
                    Simulación automática en vivo — 30 seg (Modo Feria)
                  </option>
                  <option value="60">
                    Simulación automática en vivo — 60 seg
                  </option>
                  <option value="0">
                    Tiempo real calculado del modelo (escala 1:1)
                  </option>
                  <option value="externo">
                    Webhook externo (OctoPrint / Moonraker vía x-api-key)
                  </option>
                </select>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-dominant border border-surface-border text-muted hover:text-ink text-sm cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={enviando || !impresoraId || !materialId}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-50 text-dominant font-semibold text-sm cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{enviando ? "Iniciando..." : "Descontar e iniciar"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}