import path from "path";
import prisma from "../lib/prisma.js";
import { analizarGcode } from "../utils/analizador3d.js";

// ==========================================
// MOTOR DE SIMULACIÓN DE TELEMETRÍA EN VIVO
// ==========================================
const simulacionesActivas = new Map();

const detenerSimulacion = (ordenId) => {
  const timer = simulacionesActivas.get(ordenId);
  if (timer) {
    clearInterval(timer);
    simulacionesActivas.delete(ordenId);
  }
};

const iniciarSimulacionOrden = (ordenId, duracionSegundos = 30) => {
  detenerSimulacion(ordenId);

  const duracionMs = Math.max(10, Number(duracionSegundos)) * 1000;
  const inicioMs = Date.now();

  const timer = setInterval(async () => {
    try {
      const orden = await prisma.ordenImpresion.findUnique({
        where: { id: ordenId },
      });

      if (!orden || orden.estado !== "IMPRIMIENDO") {
        detenerSimulacion(ordenId);
        return;
      }

      const transcurrido = Date.now() - inicioMs;
      const pct = Math.min(100, Math.round((transcurrido / duracionMs) * 100));
      const totalCapas = orden.totalCapas || 200;
      const capaActual = Math.min(
        totalCapas,
        Math.round((totalCapas * pct) / 100)
      );

      if (pct >= 100) {
        detenerSimulacion(ordenId);
        await prisma.$transaction(async (tx) => {
          await tx.ordenImpresion.update({
            where: { id: ordenId },
            data: {
              progresoPct: 100,
              capaActual: totalCapas,
              estado: "POSTPROCESO",
            },
          });
          if (orden.impresoraId) {
            await tx.impresora.update({
              where: { id: orden.impresoraId },
              data: { estado: "DISPONIBLE" },
            });
          }
        });
      } else {
        await prisma.ordenImpresion.update({
          where: { id: ordenId },
          data: {
            progresoPct: pct,
            capaActual,
          },
        });
      }
    } catch (err) {
      console.error(`Error en simulación de orden #${ordenId}:`, err);
    }
  }, 2000);

  simulacionesActivas.set(ordenId, timer);
};

// Cálculo automático de peso, tiempo y capas según características del modelo/pedido
const calcularParametrosOrden = (orden, tecnologia) => {
  const esResina = tecnologia === "RESINA";

  // 1. Si proviene de una cotización (STL / GCODE / Diseño)
  if (orden.pedido?.cotizacion) {
    const cot = orden.pedido.cotizacion;
    const gramos = Number(cot.pesoEstimadoG || (esResina ? 35 : 45));
    const minutos = Number(
      cot.tiempoEstimadoMin || Math.round(gramos * (esResina ? 2.1 : 2.8))
    );
    const capaMm = Number(cot.alturaCapaMm || (esResina ? 0.05 : 0.2));
    const factorCapa = 0.2 / Math.max(0.05, capaMm);
    const totalCapas = Math.max(
      100,
      Math.round(minutos * (esResina ? 3.5 : 1.4) * Math.min(2.5, factorCapa))
    );
    return {
      gramos: Number(gramos.toFixed(1)),
      minutos: Math.max(15, Math.round(minutos)),
      totalCapas,
      origenCalculo: "cotizacion",
    };
  }

  // 2. Si proviene de productos físicos del catálogo
  const detallesFisicos = (orden.pedido?.detalles || []).filter(
    (d) => d.producto?.tipo === "FISICO"
  );

  if (detallesFisicos.length > 0) {
    let gramosTotal = 0;
    let minutosTotal = 0;

    for (const det of detallesFisicos) {
      const precio = Number(det.producto?.precioBase || 50);
      const cantidad = Number(det.cantidad || 1);
      // Estimación proporcional al volumen/complejidad del producto y tecnología
      const gramosUnit = Math.max(20, Math.min(280, precio * (esResina ? 0.45 : 0.65)));
      const factorAcabado =
        det.acabado === "PINTADO" ? 1.15 : det.acabado === "LIJADO" ? 1.05 : 1;

      gramosTotal += gramosUnit * cantidad;
      minutosTotal += gramosUnit * (esResina ? 2.1 : 2.7) * cantidad * factorAcabado;
    }

    const totalCapas = Math.max(
      120,
      Math.round(minutosTotal * (esResina ? 4.2 : 1.45))
    );

    return {
      gramos: Number(gramosTotal.toFixed(1)),
      minutos: Math.max(20, Math.round(minutosTotal)),
      totalCapas,
      origenCalculo: "catalogo",
    };
  }

  // 3. Respaldo técnico base
  return {
    gramos: 40,
    minutos: esResina ? 90 : 120,
    totalCapas: esResina ? 420 : 200,
    origenCalculo: "estandar",
  };
};

// ==========================================
// 1. GRANJA DE IMPRESORAS
// ==========================================

export const listarImpresoras = async (_req, res) => {
  try {
    const impresoras = await prisma.impresora.findMany({
      include: {
        ordenesImpresion: {
          where: { estado: "IMPRIMIENDO" },
          include: {
            pedido: { select: { id: true, usuario: { select: { nombre: true } } } },
            material: { select: { id: true, nombre: true, color: true } },
          },
          take: 1,
        },
      },
      orderBy: { id: "asc" },
    });

    return res.json(impresoras);
  } catch (error) {
    console.error("Error en listarImpresoras:", error);
    return res.status(500).json({ message: "Error al listar impresoras." });
  }
};

export const crearImpresora = async (req, res) => {
  try {
    const { nombre, modelo, tecnologia, endpointApi } = req.body;

    if (!nombre || !modelo || !tecnologia) {
      return res.status(400).json({
        message: "Campos obligatorios: nombre, modelo y tecnologia (FDM o RESINA).",
      });
    }

    const tecUpper = String(tecnologia).toUpperCase().trim();
    if (!["FDM", "RESINA"].includes(tecUpper)) {
      return res.status(400).json({ message: "Tecnología inválida. Usa FDM o RESINA." });
    }

    const impresora = await prisma.impresora.create({
      data: {
        nombre: nombre.trim(),
        modelo: modelo.trim(),
        tecnologia: tecUpper,
        estado: "DISPONIBLE",
        endpointApi: endpointApi?.trim() || null,
      },
    });

    return res.status(201).json({
      message: "Impresora registrada correctamente.",
      impresora,
    });
  } catch (error) {
    console.error("Error en crearImpresora:", error);
    return res.status(500).json({ message: "Error al registrar impresora." });
  }
};

export const actualizarImpresora = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID de impresora inválido." });
    }

    const { nombre, modelo, tecnologia, estado, endpointApi } = req.body;
    const data = {};

    if (nombre !== undefined) data.nombre = nombre.trim();
    if (modelo !== undefined) data.modelo = modelo.trim();
    if (endpointApi !== undefined) data.endpointApi = endpointApi?.trim() || null;

    if (tecnologia !== undefined) {
      const tecUpper = String(tecnologia).toUpperCase().trim();
      if (!["FDM", "RESINA"].includes(tecUpper)) {
        return res.status(400).json({ message: "Tecnología inválida. Usa FDM o RESINA." });
      }
      data.tecnologia = tecUpper;
    }

    if (estado !== undefined) {
      const estUpper = String(estado).toUpperCase().trim();
      if (!["DISPONIBLE", "IMPRIMIENDO", "MANTENIMIENTO"].includes(estUpper)) {
        return res.status(400).json({
          message: "Estado inválido. Usa DISPONIBLE, IMPRIMIENDO o MANTENIMIENTO.",
        });
      }
      data.estado = estUpper;
    }

    const actualizada = await prisma.impresora.update({
      where: { id },
      data,
    });

    return res.json({
      message: "Impresora actualizada correctamente.",
      impresora: actualizada,
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Impresora no encontrada." });
    }
    console.error("Error en actualizarImpresora:", error);
    return res.status(500).json({ message: "Error al actualizar impresora." });
  }
};

// ==========================================
// 2. ÓRDENES DE IMPRESIÓN Y COLA DE TALLER
// ==========================================

export const listarOrdenes = async (req, res) => {
  try {
    const { estado } = req.query;
    const where = {};

    if (estado) {
      const estUpper = String(estado).toUpperCase();
      if (!["EN_COLA", "IMPRIMIENDO", "POSTPROCESO", "TERMINADO"].includes(estUpper)) {
        return res.status(400).json({
          message: "Estado inválido. Usa EN_COLA, IMPRIMIENDO, POSTPROCESO o TERMINADO.",
        });
      }
      where.estado = estUpper;
    }

    const ordenes = await prisma.ordenImpresion.findMany({
      where,
      include: {
        pedido: {
          select: {
            id: true,
            estadoGeneral: true,
            tipoEntrega: true,
            usuario: { select: { id: true, nombre: true, telefono: true } },
            detalles: {
              include: {
                producto: { select: { titulo: true, tipo: true, precioBase: true } },
              },
            },
            cotizacion: {
              select: {
                id: true,
                descripcion: true,
                pesoEstimadoG: true,
                tiempoEstimadoMin: true,
                alturaCapaMm: true,
              },
            },
          },
        },
        impresora: true,
        material: true,
      },
      orderBy: { id: "desc" },
    });

    const enriquecidas = ordenes.map((ord) => ({
      ...ord,
      simulacionActiva: simulacionesActivas.has(ord.id),
    }));

    return res.json(enriquecidas);
  } catch (error) {
    console.error("Error en listarOrdenes:", error);
    return res.status(500).json({ message: "Error al listar órdenes de impresión." });
  }
};

export const iniciarOrdenImpresion = async (req, res) => {
  try {
    const ordenId = Number(req.params.id);
    if (!Number.isInteger(ordenId) || ordenId <= 0) {
      return res.status(400).json({ message: "ID de orden inválido." });
    }

    const {
      impresoraId,
      materialId,
      archivoGcode,
      simularTiempoReal = "true",
      duracionSimulacionSeg = "30",
    } = req.body || {};

    if (!impresoraId || !materialId) {
      return res.status(400).json({
        message: "Debes indicar impresoraId y materialId para iniciar la orden.",
      });
    }

    let rutaGcode = archivoGcode?.trim() || null;
    let metadatosGcode = null;

    if (req.file) {
      rutaGcode = `uploads/gcodes/${req.file.filename}`;
      metadatosGcode = analizarGcode(path.resolve(rutaGcode));
    }

    const resultado = await prisma.$transaction(async (tx) => {
      const orden = await tx.ordenImpresion.findUnique({
        where: { id: ordenId },
        include: {
          pedido: {
            include: {
              cotizacion: true,
              detalles: { include: { producto: true } },
            },
          },
        },
      });

      if (!orden) {
        throw { status: 404, message: "Orden de impresión no encontrada." };
      }
      if (orden.estado !== "EN_COLA") {
        throw {
          status: 400,
          message: `Solo se pueden iniciar órdenes en estado EN_COLA (actual: ${orden.estado}).`,
        };
      }

      const impresora = await tx.impresora.findUnique({ where: { id: Number(impresoraId) } });
      if (!impresora) {
        throw { status: 404, message: "Impresora no encontrada." };
      }
      if (impresora.estado !== "DISPONIBLE") {
        throw {
          status: 409,
          message: `La impresora '${impresora.nombre}' no está disponible (estado: ${impresora.estado}).`,
        };
      }

      const material = await tx.material.findUnique({ where: { id: Number(materialId) } });
      if (!material) {
        throw { status: 404, message: "Material no encontrado." };
      }
      if (material.tecnologia !== impresora.tecnologia) {
        throw {
          status: 400,
          message: `Incompatibilidad: la impresora es ${impresora.tecnologia} y el material es ${material.tecnologia}.`,
        };
      }

      // Cálculo automático prioritario: 1) .gcode -> 2) cotización -> 3) productos del catálogo
      const estimacionAuto = calcularParametrosOrden(orden, impresora.tecnologia);

      const gramosFinal =
        metadatosGcode?.pesoG && metadatosGcode.pesoG > 0
          ? Number(metadatosGcode.pesoG)
          : estimacionAuto.gramos;
      const minutosFinal =
        metadatosGcode?.tiempoMin && metadatosGcode.tiempoMin > 0
          ? Number(metadatosGcode.tiempoMin)
          : estimacionAuto.minutos;
      const capasFinal =
        metadatosGcode?.totalCapas && metadatosGcode.totalCapas > 0
          ? Number(metadatosGcode.totalCapas)
          : estimacionAuto.totalCapas;

      if (Number(material.stockGramos) < gramosFinal) {
        throw {
          status: 400,
          message: `Stock insuficiente de '${material.nombre} (${material.color})'. Disponible: ${material.stockGramos}g, requerido: ${gramosFinal}g.`,
        };
      }

      const materialActualizado = await tx.material.update({
        where: { id: material.id },
        data: { stockGramos: { decrement: gramosFinal } },
      });

      const impresoraActualizada = await tx.impresora.update({
        where: { id: impresora.id },
        data: { estado: "IMPRIMIENDO" },
      });

      const ahora = new Date();
      const finEstimado = new Date(ahora.getTime() + minutosFinal * 60 * 1000);

      const ordenActualizada = await tx.ordenImpresion.update({
        where: { id: ordenId },
        data: {
          impresoraId: impresora.id,
          materialId: material.id,
          archivoGcode: rutaGcode,
          progresoPct: 0,
          capaActual: 0,
          totalCapas: capasFinal,
          estado: "IMPRIMIENDO",
          inicioEn: ahora,
          finEstimado,
        },
        include: { impresora: true, material: true },
      });

      await tx.pedido.update({
        where: { id: orden.pedidoId },
        data: { estadoGeneral: "EN_PRODUCCION" },
      });

      return {
        orden: ordenActualizada,
        calculoAutomatico: {
          gramosConsumidos: gramosFinal,
          tiempoEstimadoMin: minutosFinal,
          totalCapas: capasFinal,
          origen: metadatosGcode ? "gcode" : estimacionAuto.origenCalculo,
        },
        stockRestanteGramos: materialActualizado.stockGramos,
        impresoraEstado: impresoraActualizada.estado,
      };
    });

    // Activar simulación automática en tiempo real si se solicitó
    const activarSim =
      simularTiempoReal === true || String(simularTiempoReal).toLowerCase() === "true";

    if (activarSim) {
      const segs =
        Number(duracionSimulacionSeg) > 0
          ? Number(duracionSimulacionSeg)
          : resultado.calculoAutomatico.tiempoEstimadoMin * 60;
      iniciarSimulacionOrden(ordenId, segs);
    }

    return res.json({
      message: activarSim
        ? `Impresión iniciada automáticamente (${resultado.calculoAutomatico.gramosConsumidos}g · ${resultado.calculoAutomatico.tiempoEstimadoMin} min · ${resultado.calculoAutomatico.totalCapas} capas). Telemetría en vivo activa.`
        : "Impresión iniciada. Esperando telemetría externa de impresora.",
      ...resultado,
      simulacionActiva: activarSim,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error("Error en iniciarOrdenImpresion:", error);
    return res.status(500).json({ message: "Error al iniciar orden de impresión." });
  }
};

// POST /api/taller/ordenes/:id/simular (Iniciar o reanudar telemetría automática)
export const simularOrdenImpresion = async (req, res) => {
  try {
    const ordenId = Number(req.params.id);
    const duracionSegundos = Number(req.body?.duracionSegundos || 30);

    const orden = await prisma.ordenImpresion.findUnique({ where: { id: ordenId } });
    if (!orden) {
      return res.status(404).json({ message: "Orden de impresión no encontrada." });
    }
    if (orden.estado !== "IMPRIMIENDO") {
      return res.status(400).json({
        message: "Solo se pueden simular órdenes en estado IMPRIMIENDO.",
      });
    }

    iniciarSimulacionOrden(ordenId, duracionSegundos);

    return res.json({
      message: `Telemetría automática activada (${duracionSegundos}s hasta 100%).`,
      ordenId,
      simulacionActiva: true,
    });
  } catch (error) {
    console.error("Error en simularOrdenImpresion:", error);
    return res.status(500).json({ message: "Error al iniciar simulación." });
  }
};

// ==========================================
// 3. TELEMETRÍA EN TIEMPO REAL (Webhook externo)
// ==========================================

export const recibirTelemetria = async (req, res) => {
  try {
    const { impresoraId, ordenId, progresoPct, capaActual, totalCapas, estado } = req.body;

    if (!impresoraId && !ordenId) {
      return res.status(400).json({
        message: "Debes enviar 'impresoraId' o 'ordenId' para identificar la impresión activa.",
      });
    }

    const resultado = await prisma.$transaction(async (tx) => {
      const orden = ordenId
        ? await tx.ordenImpresion.findUnique({ where: { id: Number(ordenId) } })
        : await tx.ordenImpresion.findFirst({
            where: {
              impresoraId: Number(impresoraId),
              estado: "IMPRIMIENDO",
            },
            orderBy: { inicioEn: "desc" },
          });

      if (!orden) {
        throw { status: 404, message: "No se encontró una orden de impresión activa." };
      }

      const progreso =
        progresoPct !== undefined
          ? Math.min(100, Math.max(0, Number(progresoPct)))
          : Number(orden.progresoPct);

      const estadoRecibido = estado ? String(estado).toUpperCase() : null;
      const terminoImpresion =
        progreso >= 100 || estadoRecibido === "POSTPROCESO" || estadoRecibido === "FINALIZADO";

      const dataOrden = {
        progresoPct: terminoImpresion ? 100 : progreso,
      };

      if (capaActual !== undefined) dataOrden.capaActual = Number(capaActual);
      if (totalCapas !== undefined && Number(totalCapas) > 0) {
        dataOrden.totalCapas = Number(totalCapas);
      }

      if (terminoImpresion) {
        detenerSimulacion(orden.id);
        dataOrden.estado = "POSTPROCESO";
        if (dataOrden.totalCapas || orden.totalCapas) {
          dataOrden.capaActual = dataOrden.totalCapas || orden.totalCapas;
        }
      }

      const ordenActualizada = await tx.ordenImpresion.update({
        where: { id: orden.id },
        data: dataOrden,
      });

      let impresoraLiberada = false;
      if (terminoImpresion && orden.impresoraId) {
        await tx.impresora.update({
          where: { id: orden.impresoraId },
          data: { estado: "DISPONIBLE" },
        });
        impresoraLiberada = true;
      }

      return { orden: ordenActualizada, impresoraLiberada };
    });

    return res.json({
      message: resultado.impresoraLiberada
        ? "Impresión finalizada (100%). Orden movida a POSTPROCESO e impresora liberada."
        : "Telemetría registrada correctamente.",
      ...resultado,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error("Error en recibirTelemetria:", error);
    return res.status(500).json({ message: "Error al procesar telemetría." });
  }
};

export const finalizarOrdenImpresion = async (req, res) => {
  try {
    const ordenId = Number(req.params.id);
    if (!Number.isInteger(ordenId) || ordenId <= 0) {
      return res.status(400).json({ message: "ID de orden inválido." });
    }

    detenerSimulacion(ordenId);

    const resultado = await prisma.$transaction(async (tx) => {
      const orden = await tx.ordenImpresion.findUnique({ where: { id: ordenId } });

      if (!orden) {
        throw { status: 404, message: "Orden de impresión no encontrada." };
      }

      if (orden.estado === "TERMINADO") {
        throw { status: 409, message: "Esta orden ya estaba marcada como TERMINADO." };
      }

      if (orden.impresoraId && orden.estado === "IMPRIMIENDO") {
        await tx.impresora.update({
          where: { id: orden.impresoraId },
          data: { estado: "DISPONIBLE" },
        });
      }

      const ordenTerminada = await tx.ordenImpresion.update({
        where: { id: ordenId },
        data: {
          estado: "TERMINADO",
          progresoPct: 100,
        },
      });

      const ordenesPendientes = await tx.ordenImpresion.count({
        where: {
          pedidoId: orden.pedidoId,
          estado: { not: "TERMINADO" },
        },
      });

      let pedidoActualizado = null;
      if (ordenesPendientes === 0) {
        pedidoActualizado = await tx.pedido.update({
          where: { id: orden.pedidoId },
          data: { estadoGeneral: "LISTO" },
        });
      }

      return {
        orden: ordenTerminada,
        pedidoListo: ordenesPendientes === 0,
        pedido: pedidoActualizado,
      };
    });

    return res.json({
      message: resultado.pedidoListo
        ? "Orden terminada. Todas las piezas están completas: el pedido pasó a estado LISTO."
        : "Orden marcada como TERMINADO. Aún quedan otras piezas en producción para este pedido.",
      ...resultado,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error("Error en finalizarOrdenImpresion:", error);
    return res.status(500).json({ message: "Error al finalizar orden de impresión." });
  }
};

// ==========================================
// 4. DASHBOARD KPI DEL TALLER
// ==========================================

export const obtenerDashboardKPI = async (_req, res) => {
  try {
    const inicioMes = new Date();
    inicioMes.setDate(1);
    inicioMes.setHours(0, 0, 0, 0);

    const [
      ventasMes,
      pedidosActivos,
      cotizacionesPendientes,
      impresoras,
      ordenesEnCola,
      ordenesImprimiendo,
      alertasMaterial,
    ] = await Promise.all([
      prisma.pedido.aggregate({
        where: {
          estadoPago: "PAGADO",
          createdAt: { gte: inicioMes },
        },
        _sum: { total: true },
        _count: { id: true },
      }),
      prisma.pedido.count({
        where: { estadoGeneral: { in: ["RECIBIDO", "EN_PRODUCCION", "LISTO"] } },
      }),
      prisma.cotizacion.count({
        where: { estado: "PENDIENTE" },
      }),
      prisma.impresora.findMany({
        select: { id: true, nombre: true, modelo: true, tecnologia: true, estado: true },
      }),
      prisma.ordenImpresion.count({ where: { estado: "EN_COLA" } }),
      prisma.ordenImpresion.count({ where: { estado: "IMPRIMIENDO" } }),
      prisma.material.findMany({
        where: { stockGramos: { lte: 200 } },
        select: { id: true, nombre: true, color: true, stockGramos: true },
      }),
    ]);

    return res.json({
      ventasMesBs: Number(ventasMes._sum.total || 0),
      pedidosPagadosMes: ventasMes._count.id,
      pedidosActivos,
      cotizacionesPendientes,
      taller: {
        ordenesEnCola,
        ordenesImprimiendo,
        totalImpresoras: impresoras.length,
        impresorasDisponibles: impresoras.filter((i) => i.estado === "DISPONIBLE").length,
        impresoras,
      },
      alertasMaterialBajo: alertasMaterial,
    });
  } catch (error) {
    console.error("Error en obtenerDashboardKPI:", error);
    return res.status(500).json({ message: "Error al obtener métricas del dashboard." });
  }
};