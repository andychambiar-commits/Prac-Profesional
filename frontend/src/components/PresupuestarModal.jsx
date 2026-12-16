import { useState, useEffect } from "react";
import { X, Save, AlertCircle, Calculator } from "lucide-react";
import api from "../api/client";

export default function PresupuestarModal({
  cotizacion,
  materiales,
  onClose,
  onGuardado,
}) {
  const [form, setForm] = useState({
    precioFinal: "",
    pesoEstimadoG: "",
    tiempoEstimadoMin: "",
    materialId: "",
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (cotizacion) {
      setForm({
        precioFinal: cotizacion.precioFinal || "",
        pesoEstimadoG: cotizacion.pesoEstimadoG || "",
        tiempoEstimadoMin: cotizacion.tiempoEstimadoMin || "",
        materialId: cotizacion.materialId || "",
      });
      setError("");
    }
  }, [cotizacion]);

  if (!cotizacion) return null;

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setGuardando(true);

    try {
      const payload = {
        precioFinal: Number(form.precioFinal),
      };
      if (form.pesoEstimadoG !== "") {
        payload.pesoEstimadoG = Number(form.pesoEstimadoG);
      }
      if (form.tiempoEstimadoMin !== "") {
        payload.tiempoEstimadoMin = Number(form.tiempoEstimadoMin);
      }
      if (form.materialId !== "") {
        payload.materialId = Number(form.materialId);
      }

      await api.patch(`/cotizaciones/${cotizacion.id}/presupuestar`, payload);
      onGuardado();
      onClose();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo guardar el presupuesto."
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-secondary border border-surface-border overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-border">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-accent" />
            <h2 className="text-base font-bold text-ink">
              Presupuestar Cotización #{cotizacion.id}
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

          {/* Resumen de la solicitud del cliente */}
          <div className="p-3.5 rounded-xl bg-dominant border border-surface-border space-y-1 text-xs">
            <p className="text-muted">
              Cliente:{" "}
              <span className="text-ink font-semibold">
                {cotizacion.usuario?.nombre} ({cotizacion.usuario?.email})
              </span>
            </p>
            {cotizacion.descripcion && (
              <p className="text-muted leading-relaxed pt-1">
                {cotizacion.descripcion}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase tracking-wider text-muted">
              Precio final propuesto (Bs.)
            </label>
            <input
              name="precioFinal"
              type="number"
              step="0.01"
              min="1"
              required
              value={form.precioFinal}
              onChange={handleChange}
              placeholder="Ej. 85.00"
              className="w-full px-3 py-2.5 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase tracking-wider text-muted">
              Material asignado (opcional)
            </label>
            <select
              name="materialId"
              value={form.materialId}
              onChange={handleChange}
              className="w-full px-3 py-2.5 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
            >
              <option value="">Sin material asignado</option>
              {materiales.map((mat) => (
                <option key={mat.id} value={mat.id}>
                  {mat.nombre} — {mat.color} ({mat.tecnologia})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase tracking-wider text-muted">
                Peso estimado (gramos)
              </label>
              <input
                name="pesoEstimadoG"
                type="number"
                step="0.1"
                min="0"
                value={form.pesoEstimadoG}
                onChange={handleChange}
                placeholder="Ej. 45.5"
                className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase tracking-wider text-muted">
                Tiempo estimado (minutos)
              </label>
              <input
                name="tiempoEstimadoMin"
                type="number"
                min="0"
                value={form.tiempoEstimadoMin}
                onChange={handleChange}
                placeholder="Ej. 130"
                className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
              />
            </div>
          </div>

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
              disabled={guardando}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-50 text-dominant font-semibold text-sm cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{guardando ? "Enviando..." : "Enviar presupuesto"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}