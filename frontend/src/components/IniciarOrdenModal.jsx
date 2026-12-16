import { useState, useEffect } from "react";
import { X, Play, Upload, AlertCircle, Printer, Layers } from "lucide-react";
import api from "../api/client";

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
  const [gramosConsumidos, setGramosConsumidos] = useState("");
  const [totalCapas, setTotalCapas] = useState("");
  const [tiempoEstimadoMin, setTiempoEstimadoMin] = useState("");
  const [archivoGcode, setArchivoGcode] = useState(null);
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
    setGramosConsumidos(orden.pedido?.cotizacion?.pesoEstimadoG || "");
    setTiempoEstimadoMin(orden.pedido?.cotizacion?.tiempoEstimadoMin || "");
    setTotalCapas("200");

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
      if (gramosConsumidos !== "") {
        formData.append("gramosConsumidos", gramosConsumidos);
      }
      if (totalCapas !== "") {
        formData.append("totalCapas", totalCapas);
      }
      if (tiempoEstimadoMin !== "") {
        formData.append("tiempoEstimadoMin", tiempoEstimadoMin);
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
              Iniciar Orden #{orden.id} (Pedido #{orden.pedidoId})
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
                Registra una impresora o espera a que alguna termine su trabajo
                actual para asignar esta orden.
              </p>
            </div>
          ) : (
            <>
              {/* Selector de impresora */}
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

              {/* Selector de material compatible */}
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

              {/* Archivo GCODE opcional */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted">
                  Archivo laminado (.gcode — opcional)
                </label>
                <label className="flex items-center gap-3 p-3.5 rounded-xl bg-dominant border border-dashed border-surface-border hover:border-accent transition-colors cursor-pointer">
                  <Upload className="w-4 h-4 text-accent shrink-0" />
                  <span className="text-xs text-ink truncate">
                    {archivoGcode
                      ? archivoGcode.name
                      : "Subir .gcode para leer gramos, capas y tiempo exactos"}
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

              {/* Parámetros manuales / respaldo */}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] uppercase text-muted">
                    Gramos
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    value={gramosConsumidos}
                    onChange={(e) => setGramosConsumidos(e.target.value)}
                    placeholder="Ej. 45"
                    className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] uppercase text-muted">
                    Capas totales
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={totalCapas}
                    onChange={(e) => setTotalCapas(e.target.value)}
                    placeholder="Ej. 240"
                    className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] uppercase text-muted">
                    Minutos
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={tiempoEstimadoMin}
                    onChange={(e) => setTiempoEstimadoMin(e.target.value)}
                    placeholder="Ej. 150"
                    className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                  />
                </div>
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