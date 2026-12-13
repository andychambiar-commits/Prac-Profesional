import path from "path";
import prisma from "../lib/prisma.js";
import { analizarGcode } from "../utils/analizador3d.js";

// ==========================================
// 1. GRANJA DE IMPRESORAS
// ==========================================

// GET /api/taller/impresoras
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

// POST /api/taller/impresoras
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

// PATCH /api/taller/impresoras/:id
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

// GET /api/taller/ordenes?estado=EN_COLA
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
            detalles: { include: { producto: { select: { titulo: true, tipo: true } } } },
            cotizacion: { select: { id: true, descripcion: true, pesoEstimadoG: true, tiempoEstimadoMin: true } },
          },
        },
        impresora: true,
        material: true,
      },
      orderBy: { id: "desc" },
    });

    return res.json(ordenes);
  } catch (error) {
    console.error("Error en listarOrdenes:", error);
    return res.status(500).json({ message: "Error al listar órdenes de impresión." });
  }
};

// POST /api/taller/ordenes/:id/iniciar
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
      gramosConsumidos,
      totalCapas,
      tiempoEstimadoMin,
    } = req.body || {};

    if (!impresoraId || !materialId) {
      return res.status(400).json({
        message: "Debes indicar impresoraId y materialId para iniciar la orden.",
      });
    }

    // Si se subió un .gcode real, extraer metadatos exactos automáticamente
    let rutaGcode = archivoGcode?.trim() || null;
    let gramosFinal = gramosConsumidos !== undefined ? Number(gramosConsumidos) : null;
    let capasFinal = totalCapas !== undefined ? Number(totalCapas) : null;
    let minutosFinal = tiempoEstimadoMin !== undefined ? Number(tiempoEstimadoMin) : null;

    if (req.file) {
      rutaGcode = `uploads/gcodes/${req.file.filename}`;
      const metadatos = analizarGcode(path.resolve(rutaGcode));
      if (!gramosFinal && metadatos.pesoG) gramosFinal = metadatos.pesoG;
      if (!capasFinal && metadatos.totalCapas) capasFinal = metadatos.totalCapas;
      if (!minutosFinal && metadatos.tiempoMin) minutosFinal = metadatos.tiempoMin;
    }

    const resultado = await prisma.$transaction(async (tx) => {
      const orden = await tx.ordenImpresion.findUnique({
        where: { id: ordenId },
        include: { pedido: { include: { cotizacion: true } } },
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

      // Fallback de gramos/tiempo desde la cotización o valores base si no vinieron en el .gcode
      if (!gramosFinal || gramosFinal <= 0) {
        gramosFinal = Number(orden.pedido.cotizacion?.pesoEstimadoG || 30);
      }
      if (!minutosFinal || minutosFinal <= 0) {
        minutosFinal = Number(orden.pedido.cotizacion?.tiempoEstimadoMin || 120);
      }
      if (!capasFinal || capasFinal <= 0) {
        capasFinal = 200;
      }

      if (Number(material.stockGramos) < gramosFinal) {
        throw {
          status: 400,
          message: `Stock insuficiente de '${material.nombre} (${material.color})'. Disponible: ${material.stockGramos}g, requerido: ${gramosFinal}g.`,
        };
      }

      // 1. Descontar stock_gramos del material
      const materialActualizado = await tx.material.update({
        where: { id: material.id },
        data: { stockGramos: { decrement: gramosFinal } },
      });

      // 2. Marcar impresora como IMPRIMIENDO
      const impresoraActualizada = await tx.impresora.update({
        where: { id: impresora.id },
        data: { estado: "IMPRIMIENDO" },
      });

      // 3. Actualizar orden de impresión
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

      // Asegurar que el pedido figure EN_PRODUCCION
      await tx.pedido.update({
        where: { id: orden.pedidoId },
        data: { estadoGeneral: "EN_PRODUCCION" },
      });

      return {
        orden: ordenActualizada,
        gramosDescontados: gramosFinal,
        stockRestanteGramos: materialActualizado.stockGramos,
        impresoraEstado: impresoraActualizada.estado,
      };
    });

    return res.json({
      message: "Impresión iniciada. Stock descontado e impresora asignada.",
      ...resultado,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error("Error en iniciarOrdenImpresion:", error);
    return res.status(500).json({ message: "Error al iniciar orden de impresión." });
  }
};

// ==========================================
// 3. TELEMETRÍA EN TIEMPO REAL (OctoPrint / Moonraker / MQTT / Simulador)
// ==========================================

// POST /api/taller/telemetria
export const recibirTelemetria = async (req, res) => {
  try {
    const { impresoraId, ordenId, progresoPct, capaActual, totalCapas, estado } = req.body;

    if (!impresoraId && !ordenId) {
      return res.status(400).json({
        message: "Debes enviar 'impresoraId' o 'ordenId' para identificar la impresión activa.",
      });
    }

    const resultado = await prisma.$transaction(async (tx) => {
      // Buscar la orden activa por ordenId o la que esté IMPRIMIENDO en esa impresora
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
        dataOrden.estado = "POSTPROCESO";
        if (dataOrden.totalCapas || orden.totalCapas) {
          dataOrden.capaActual = dataOrden.totalCapas || orden.totalCapas;
        }
      }

      const ordenActualizada = await tx.ordenImpresion.update({
        where: { id: orden.id },
        data: dataOrden,
      });

      // Si llegó al 100%, liberar la impresora automáticamente (según Diagrama de Secuencia M5)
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

// PATCH /api/taller/ordenes/:id/finalizar (Admin-Diseñador — Fin de post-procesado y control de calidad)
export const finalizarOrdenImpresion = async (req, res) => {
  try {
    const ordenId = Number(req.params.id);
    if (!Number.isInteger(ordenId) || ordenId <= 0) {
      return res.status(400).json({ message: "ID de orden inválido." });
    }

    const resultado = await prisma.$transaction(async (tx) => {
      const orden = await tx.ordenImpresion.findUnique({ where: { id: ordenId } });

      if (!orden) {
        throw { status: 404, message: "Orden de impresión no encontrada." };
      }

      if (orden.estado === "TERMINADO") {
        throw { status: 409, message: "Esta orden ya estaba marcada como TERMINADO." };
      }

      // Liberar impresora por seguridad si se finalizó manualmente desde IMPRIMIENDO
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

      // Comprobar si quedan otras órdenes pendientes para el mismo pedido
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
// 4. DASHBOARD KPI DEL TALLER (Backoffice)
// ==========================================

// GET /api/taller/dashboard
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