import { Link } from "react-router-dom";
import {
  ArrowRight,
  FileCode2,
  Printer,
  PenTool,
  Layers,
  ShieldCheck,
  Clock,
} from "lucide-react";

const servicios = [
  {
    icon: Printer,
    titulo: "Impresión Bajo Demanda",
    descripcion:
      "Sube tus archivos STL o GCODE, elige tecnología FDM o Resina y obtén presupuesto inmediato.",
    ruta: "/cotizar",
    accion: "Ir al cotizador",
  },
  {
    icon: FileCode2,
    titulo: "Catálogo Dual (STL y Físico)",
    descripcion:
      "Compra modelos 3D descargables o figuras físicas impresas con selección de color y acabado.",
    ruta: "/tienda",
    accion: "Explorar catálogo",
  },
  {
    icon: PenTool,
    titulo: "Diseño 3D a Medida",
    descripcion:
      "Envía bocetos, planos o medidas para recibir una propuesta personalizada de modelado y fabricación.",
    ruta: "/cotizar",
    accion: "Solicitar diseño",
  },
];

const metricas = [
  { icon: Layers, etiqueta: "Precisión de capa", valor: "0.05 mm – 0.28 mm" },
  { icon: Clock, etiqueta: "Seguimiento real", valor: "Progreso por capa en vivo" },
  { icon: ShieldCheck, etiqueta: "Entrega híbrida", valor: "Descarga STL y envío físico" },
];

export default function HomePage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-16">
      {/* Hero Section (60% fondo dominante, 30% tarjeta secundaria, 10% acento) */}
      <section className="rounded-2xl bg-secondary border border-surface-border p-8 sm:p-12">
        <div className="max-w-3xl space-y-6">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/15 border border-accent/30 text-accent text-xs font-semibold uppercase tracking-wider">
            <Layers className="w-3.5 h-3.5" />
            Manufactura Aditiva y Diseño Digital
          </span>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-ink leading-tight">
            Diseña, cotiza e imprime tus piezas 3D con trazabilidad completa
          </h1>

          <p className="text-muted text-base sm:text-lg leading-relaxed">
            Plataforma integral para adquirir archivos digitales listos para
            laminar, pedir figuras físicas terminadas o enviar tus propios
            modelos con seguimiento de fabricación en tiempo real.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/cotizar"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-accent hover:bg-accent-hover text-dominant font-semibold text-sm transition-colors"
            >
              <span>Cotizar mi archivo 3D</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/tienda"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-dominant hover:bg-dominant/70 border border-surface-border text-ink font-medium text-sm transition-colors"
            >
              <span>Explorar Tienda Dual</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Accesos rápidos a los 3 pilares */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {servicios.map(({ icon: Icon, titulo, descripcion, ruta, accion }) => (
          <div
            key={titulo}
            className="rounded-xl bg-secondary border border-surface-border p-6 flex flex-col justify-between space-y-5"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-lg bg-dominant border border-surface-border flex items-center justify-center text-accent">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-semibold text-ink">{titulo}</h2>
              <p className="text-sm text-muted leading-relaxed">{descripcion}</p>
            </div>
            <Link
              to={ruta}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
            >
              <span>{accion}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ))}
      </section>

      {/* Indicadores de confianza */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-surface-border pt-8">
        {metricas.map(({ icon: Icon, etiqueta, valor }) => (
          <div
            key={etiqueta}
            className="flex items-center gap-3 p-4 rounded-xl bg-secondary/50 border border-surface-border"
          >
            <Icon className="w-5 h-5 text-accent shrink-0" />
            <div>
              <p className="text-xs text-muted">{etiqueta}</p>
              <p className="text-sm font-semibold text-ink">{valor}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}