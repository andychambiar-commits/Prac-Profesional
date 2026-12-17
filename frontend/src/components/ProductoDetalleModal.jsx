import { useState } from "react";
import {
  X,
  ShoppingCart,
  FileCode2,
  Package,
  Layers,
  Minus,
  Plus,
  Shield,
} from "lucide-react";
import { resolverMediaUrl } from "../api/client";
import { useAuth } from "../context/AuthContext";

const COLORES_SUGERIDOS = [
  "Negro Mate",
  "Blanco",
  "Gris Resina",
  "Naranja Industrial",
  "Azul Marino",
  "Rojo",
];

const ACABADOS = [
  { id: "CRUDO", etiqueta: "Crudo", detalle: "Recién salido de impresora" },
  { id: "LIJADO", etiqueta: "Lijado", detalle: "Superficie suavizada" },
  { id: "PINTADO", etiqueta: "Pintado", detalle: "Acabado artístico final" },
];

export default function ProductoDetalleModal({ producto, onClose, onAgregar }) {
  const { esAdmin } = useAuth();
  const [colorElegido, setColorElegido] = useState(COLORES_SUGERIDOS[0]);
  const [acabado, setAcabado] = useState("CRUDO");
  const [cantidad, setCantidad] = useState(1);

  if (!producto) return null;

  const esDigital = producto.tipo === "DIGITAL";
  const imgSrc = resolverMediaUrl(producto.imagenUrl);

  const handleConfirmar = () => {
    onAgregar(producto, {
      colorElegido: esDigital ? null : colorElegido,
      acabado: esDigital ? null : acabado,
      cantidad: esDigital ? 1 : cantidad,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-secondary border border-surface-border overflow-hidden shadow-2xl">
        {/* Cabecera */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-border">
          <div className="flex items-center gap-2">
            {esDigital ? (
              <FileCode2 className="w-4 h-4 text-accent" />
            ) : (
              <Package className="w-4 h-4 text-accent" />
            )}
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              {esDigital ? "Archivo Digital (.STL)" : "Producto Físico Impreso"}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-dominant cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 max-h-[80vh] overflow-y-auto">
          {/* Imagen */}
          <div className="rounded-xl bg-dominant border border-surface-border aspect-square flex items-center justify-center overflow-hidden">
            {imgSrc ? (
              <img
                src={imgSrc}
                alt={producto.titulo}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted">
                {esDigital ? (
                  <FileCode2 className="w-12 h-12" />
                ) : (
                  <Layers className="w-12 h-12" />
                )}
                <span className="text-xs">Sin vista previa</span>
              </div>
            )}
          </div>

          {/* Info y opciones */}
          <div className="flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <span className="inline-block px-2.5 py-0.5 rounded-md bg-dominant border border-surface-border text-xs text-muted">
                {producto.categoria}
              </span>
              <h2 className="text-xl font-bold text-ink">{producto.titulo}</h2>
              <p className="text-2xl font-bold text-accent">
                Bs. {Number(producto.precioBase).toFixed(2)}
              </p>
              <p className="text-sm text-muted leading-relaxed">
                {producto.descripcion}
              </p>

              {esAdmin ? (
                <div className="p-3.5 rounded-xl bg-dominant border border-surface-border text-xs text-muted flex items-start gap-2.5">
                  <Shield className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                  <p>
                    Vista de administrador: puedes editar precio, imagen o
                    disponibilidad de este producto directamente desde el
                    catálogo.
                  </p>
                </div>
              ) : esDigital ? (
                <div className="p-3 rounded-lg bg-dominant border border-surface-border text-xs text-muted space-y-1">
                  <p className="font-semibold text-ink">
                    Entrega digital inmediata
                  </p>
                  <p>
                    El archivo 3D queda disponible en tu Biblioteca Digital una
                    vez verificado el pago.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 pt-2">
                  {/* Selector de color */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium uppercase tracking-wider text-muted">
                      Color del material
                    </label>
                    <select
                      value={colorElegido}
                      onChange={(e) => setColorElegido(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-dominant border border-surface-border text-ink text-sm focus:outline-none focus:border-accent"
                    >
                      {COLORES_SUGERIDOS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Selector de acabado */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium uppercase tracking-wider text-muted">
                      Acabado post-procesado
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {ACABADOS.map((op) => {
                        const activo = acabado === op.id;
                        return (
                          <button
                            key={op.id}
                            type="button"
                            onClick={() => setAcabado(op.id)}
                            className={`px-2 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                              activo
                                ? "bg-accent/15 border-accent text-accent"
                                : "bg-dominant border-surface-border text-muted hover:text-ink"
                            }`}
                          >
                            {op.etiqueta}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cantidad */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-medium uppercase tracking-wider text-muted">
                      Cantidad
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                        className="p-1.5 rounded-lg bg-dominant border border-surface-border text-ink hover:border-accent cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-sm font-semibold text-ink">
                        {cantidad}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCantidad((c) => c + 1)}
                        className="p-1.5 rounded-lg bg-dominant border border-surface-border text-ink hover:border-accent cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {!esAdmin && (
              <button
                type="button"
                onClick={handleConfirmar}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-accent hover:bg-accent-hover text-dominant font-semibold text-sm transition-colors cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>
                  Agregar al carrito — Bs.{" "}
                  {(
                    Number(producto.precioBase) * (esDigital ? 1 : cantidad)
                  ).toFixed(2)}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}