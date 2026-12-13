import fs from "fs";
import path from "path";

// Extrae tiempo, gramos y capas desde comentarios de un archivo .gcode
export const analizarGcode = (rutaArchivo) => {
  const contenido = fs.readFileSync(rutaArchivo, "utf8");
  const lineas = contenido.split(/\r?\n/);
  const muestra = [...lineas.slice(0, 120), ...lineas.slice(-150)].join("\n");

  let tiempoMin = null;
  let pesoG = null;
  let totalCapas = null;

  // Cura: ;TIME:14820 (en segundos)
  const matchTiempoSeg = muestra.match(/;TIME:(\d+)/i);
  if (matchTiempoSeg) {
    tiempoMin = Math.max(1, Math.round(Number(matchTiempoSeg[1]) / 60));
  }

  // PrusaSlicer / OrcaSlicer / Bambu: ; estimated printing time (normal mode) = 2h 15m 30s
  if (!tiempoMin) {
    const matchTexto = muestra.match(/estimated printing time.*?=\s*(?:(\d+)d\s*)?(?:(\d+)h\s*)?(?:(\d+)m\s*)?(?:(\d+)s)?/i);
    if (matchTexto) {
      const dias = Number(matchTexto[1] || 0);
      const horas = Number(matchTexto[2] || 0);
      const mins = Number(matchTexto[3] || 0);
      const segs = Number(matchTexto[4] || 0);
      tiempoMin = Math.max(1, Math.round(dias * 1440 + horas * 60 + mins + segs / 60));
    }
  }

  // Peso en gramos: ; filament used [g] = 42.50  o  ;Filament used: 42.5g
  const matchPeso = muestra.match(/filament used\s*(?:\[g\]|:)\s*=?\s*([\d.]+)/i);
  if (matchPeso) {
    pesoG = Number(Number(matchPeso[1]).toFixed(2));
  }

  // Total de capas: ;LAYER_COUNT:310  o  ; total layer number: 310
  const matchCapas = muestra.match(/(?:LAYER_COUNT:|total layer number:)\s*(\d+)/i);
  if (matchCapas) {
    totalCapas = Number(matchCapas[1]);
  }

  return { tiempoMin, pesoG, totalCapas };
};

// Calcula el volumen en cm3 de un archivo .STL (binario o ASCII)
export const calcularVolumenStlCm3 = (rutaArchivo) => {
  const buffer = fs.readFileSync(rutaArchivo);
  const inicio = buffer.subarray(0, 80).toString("utf8").trim().toLowerCase();

  let volumenMm3 = 0;

  // Verificar si es STL binario (84 bytes cabecera + 50 bytes por triángulo)
  if (buffer.length >= 84) {
    const numTriangulos = buffer.readUInt32LE(80);
    const tamanoEsperado = 84 + numTriangulos * 50;

    if (tamanoEsperado === buffer.length) {
      for (let i = 0; i < numTriangulos; i++) {
        const offset = 84 + i * 50 + 12; // saltar normal (12 bytes)
        const v1x = buffer.readFloatLE(offset);
        const v1y = buffer.readFloatLE(offset + 4);
        const v1z = buffer.readFloatLE(offset + 8);

        const v2x = buffer.readFloatLE(offset + 12);
        const v2y = buffer.readFloatLE(offset + 16);
        const v2z = buffer.readFloatLE(offset + 20);

        const v3x = buffer.readFloatLE(offset + 24);
        const v3y = buffer.readFloatLE(offset + 28);
        const v3z = buffer.readFloatLE(offset + 32);

        const cruzX = v2y * v3z - v2z * v3y;
        const cruzY = v2z * v3x - v2x * v3z;
        const cruzZ = v2x * v3y - v2y * v3x;

        volumenMm3 += (v1x * cruzX + v1y * cruzY + v1z * cruzZ) / 6.0;
      }
      return Math.max(0.5, Math.abs(volumenMm3) / 1000);
    }
  }

  // Si no coincide el tamaño binario, intentar lectura ASCII
  if (inicio.startsWith("solid")) {
    const texto = buffer.toString("utf8");
    const regexVertex = /vertex\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)/g;
    const vertices = [];
    let match;
    while ((match = regexVertex.exec(texto)) !== null) {
      vertices.push([Number(match[1]), Number(match[2]), Number(match[3])]);
    }
    for (let i = 0; i + 2 < vertices.length; i += 3) {
      const [v1x, v1y, v1z] = vertices[i];
      const [v2x, v2y, v2z] = vertices[i + 1];
      const [v3x, v3y, v3z] = vertices[i + 2];

      const cruzX = v2y * v3z - v2z * v3y;
      const cruzY = v2z * v3x - v2x * v3z;
      const cruzZ = v2x * v3y - v2y * v3x;

      volumenMm3 += (v1x * cruzX + v1y * cruzY + v1z * cruzZ) / 6.0;
    }
    return Math.max(0.5, Math.abs(volumenMm3) / 1000);
  }

  return null;
};

// Calcula peso, tiempo y costo total combinando archivo real o parámetros estimados
export const calcularPresupuestoImpresion = ({
  rutaArchivo,
  tecnologia,
  costoPorGramo,
  alturaCapaMm = 0.2,
  rellenoPct = 20,
  pesoManualG,
  tiempoManualMin,
}) => {
  let pesoEstimadoG = pesoManualG ? Number(pesoManualG) : null;
  let tiempoEstimadoMin = tiempoManualMin ? Number(tiempoManualMin) : null;

  if (rutaArchivo && fs.existsSync(rutaArchivo)) {
    const ext = path.extname(rutaArchivo).toLowerCase();

    if (ext === ".gcode") {
      const datosGcode = analizarGcode(rutaArchivo);
      if (datosGcode.pesoG) pesoEstimadoG = datosGcode.pesoG;
      if (datosGcode.tiempoMin) tiempoEstimadoMin = datosGcode.tiempoMin;
    } else if (ext === ".stl") {
      const volumenCm3 = calcularVolumenStlCm3(rutaArchivo);
      if (volumenCm3) {
        const densidad = tecnologia === "RESINA" ? 1.15 : 1.24; // g/cm3
        const factorRelleno = tecnologia === "RESINA" ? 1.0 : 0.32 + (rellenoPct / 100) * 0.68;
        pesoEstimadoG = Number((volumenCm3 * densidad * factorRelleno).toFixed(2));
      }
    }
  }

  // Valores por defecto si se cotiza sin archivo binario .stl/.gcode (ej. .3mf o prueba JSON)
  if (!pesoEstimadoG || pesoEstimadoG <= 0) {
    const factorRelleno = tecnologia === "RESINA" ? 1.0 : 0.35 + (rellenoPct / 100) * 0.65;
    pesoEstimadoG = Number((35 * factorRelleno).toFixed(2));
  }

  if (!tiempoEstimadoMin || tiempoEstimadoMin <= 0) {
    const factorCapa = 0.2 / Math.max(0.05, Number(alturaCapaMm));
    const minutosPorGramo = tecnologia === "RESINA" ? 2.2 : 3.4 * factorCapa;
    tiempoEstimadoMin = Math.max(15, Math.round(pesoEstimadoG * minutosPorGramo));
  }

  // Fórmula comercial: Costo material + Tarifa uso de máquina/hora + Preparación base
  const tarifaHoraMaquina = tecnologia === "RESINA" ? 12.0 : 8.0; // Bs/hora
  const costoBasePreparacion = 10.0; // Bs fijo

  const costoMaterial = pesoEstimadoG * Number(costoPorGramo);
  const costoMaquina = (tiempoEstimadoMin / 60) * tarifaHoraMaquina;
  const precioFinal = Number((costoBasePreparacion + costoMaterial + costoMaquina).toFixed(2));

  return {
    pesoEstimadoG,
    tiempoEstimadoMin,
    precioFinal,
  };
};