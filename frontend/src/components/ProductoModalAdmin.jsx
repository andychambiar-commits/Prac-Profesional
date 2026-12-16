import { useState, useEffect } from "react";
import { X, Upload, Save, AlertCircle } from "lucide-react";
import api from "../api/client";

export default function ProductoModalAdmin({
  abierto,
  productoEditar,
  onClose,
  onGuardado,
}) {
  const [form, setForm] = useState({
    titulo: "",
    descripcion: "",
    tipo: "FISICO",
    categoria: "",
    precioBase: "",
    stockFisico: 0,
    urlArchivoStl: "",
  });
  const [archivoImagen, setArchivoImagen] = useState(null);
  const [archivoStl, setArchivoStl] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (productoEditar) {
      setForm({
        titulo: productoEditar.titulo || "",
        descripcion: productoEditar.descripcion || "",
        tipo: productoEditar.tipo || "FISICO",
        categoria: productoEditar.categoria || "",
        precioBase: productoEditar.precioBase || "",
        stockFisico: productoEditar.stockFisico ?? 0,
        urlArchivoStl: productoEditar.urlArchivoStl || "",
      });
    } else {
      setForm({
        titulo: "",
        descripcion: "",
        tipo: "FISICO",
        categoria: "",
        precioBase: "",
        stockFisico: 0,
        urlArchivoStl: "",
      });
    }
    setArchivoImagen(null);
    setArchivoStl(null);
    setError("");
  }, [productoEditar, abierto]);

  if (!abierto) return null;

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setGuardando(true);

    try {
      const formData = new FormData();
      formData.append("titulo", form.titulo);
      formData.append("descripcion", form.descripcion);
      formData.append("tipo", form.tipo);
      formData.append("categoria", form.categoria);
      formData.append("precioBase", form.precioBase);
      formData.append(
        "stockFisico",
        form.tipo === "DIGITAL" ? 0 : form.stockFisico
      );

      if (archivoImagen) {
        formData.append("imagen", archivoImagen);
      }

      if (archivoStl) {
        formData.append("archivoStl", archivoStl);
      } else if (form.tipo === "DIGITAL" && form.urlArchivoStl.trim()) {
        formData.append("urlArchivoStl", form.urlArchivoStl.trim());
      }

      if (productoEditar) {
        await api.patch(`/productos/${productoEditar.id}`, formData);
      } else {
        await api.post("/productos", formData);
      }

      onGuardado();
      onClose();
    } catch (err) {
      setError(
        err.response?.data?.message || "No se pudo guardar el producto."
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl bg-secondary border border-surface-border overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-border">
          <h2 className="text-lg font-bold text-ink">
            {productoEditar ? "Editar producto" : "Nuevo producto en catálogo"}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-dominant cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-4 max-h-[80vh] overflow-y-auto"
        >
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase text-muted">
                Tipo de producto
              </label>
              <select
                name="tipo"
                value={form.tipo}
                onChange={handleChange}
                className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
              >
                <option value="FISICO">Físico (Impreso)</option>
                <option value="DIGITAL">Digital (.STL / .3MF / .OBJ)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase text-muted">
                Categoría
              </label>
              <input
                name="categoria"
                required
                value={form.categoria}
                onChange={handleChange}
                placeholder="Ej. Coleccionables, Prototipos"
                className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase text-muted">
              Título
            </label>
            <input
              name="titulo"
              required
              value={form.titulo}
              onChange={handleChange}
              placeholder="Ej. Busto Batman Resina 15cm"
              className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase text-muted">
              Descripción
            </label>
            <textarea
              name="descripcion"
              required
              rows={3}
              value={form.descripcion}
              onChange={handleChange}
              placeholder="Detalles de escala, material recomendado o uso..."
              className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase text-muted">
                Precio base (Bs.)
              </label>
              <input
                name="precioBase"
                type="number"
                step="0.01"
                min="0"
                required
                value={form.precioBase}
                onChange={handleChange}
                className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
              />
            </div>

            {form.tipo === "FISICO" && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase text-muted">
                  Stock físico (0 = bajo demanda)
                </label>
                <input
                  name="stockFisico"
                  type="number"
                  min="0"
                  value={form.stockFisico}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                />
              </div>
            )}
          </div>

          {/* Imagen */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase text-muted flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-accent" />
              <span>Imagen de portada (.jpg, .png, .webp)</span>
            </label>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              onChange={(e) => setArchivoImagen(e.target.files?.[0] || null)}
              className="w-full text-xs text-muted file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-dominant file:text-ink hover:file:bg-accent/20 cursor-pointer"
            />
          </div>

          {/* Archivo STL si es DIGITAL */}
          {form.tipo === "DIGITAL" && (
            <div className="p-4 rounded-xl bg-dominant border border-surface-border space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase text-muted flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-accent" />
                  <span>Archivo 3D descargable (.stl, .3mf, .obj)</span>
                </label>
                <input
                  type="file"
                  accept=".stl,.3mf,.obj"
                  onChange={(e) => setArchivoStl(e.target.files?.[0] || null)}
                  className="w-full text-xs text-muted file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-secondary file:text-ink cursor-pointer"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-muted">
                  O ruta/URL alternativa (si no subes archivo ahora)
                </label>
                <input
                  name="urlArchivoStl"
                  value={form.urlArchivoStl}
                  onChange={handleChange}
                  placeholder="uploads/modelos/modelo.stl"
                  className="w-full px-3 py-1.5 rounded-lg bg-secondary border border-surface-border text-ink text-xs focus:outline-none focus:border-accent"
                />
              </div>
            </div>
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
              disabled={guardando}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-50 text-dominant font-semibold text-sm cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{guardando ? "Guardando..." : "Guardar producto"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}