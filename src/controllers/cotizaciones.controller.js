import path from "path";
import prisma from "../lib/prisma.js";
import { calcularPresupuestoImpresion } from "../utils/analizador3d.js";

// POST /api/cotizaciones/impresion (Cliente o Admin-Diseñador — Cotización automática)
export const cotizarImpresion = async (req, res) => {
  try {
    const {
      materialId,
      alturaCapaMm,
      rellenoPct,
      descripcion,
      urlArchivoRef,
      pesoEstimadoG,
      tiempoEstimadoMin,
    } = req.body;

    if (!materialId) {
      return res.status(400).json({ message: "Debes seleccionar un materialId." });
    }

    const material = await prisma.material.findUnique({
      where: { id: Number(materialId) },
    });

    if (!material) {
      return res.status(404).json({ message: "Material no encontrado." });
    }

    const capa = alturaCapaMm !== undefined ? Number(alturaCapaMm) : 0.2;
    const relleno = rellenoPct !== undefined ? Number(rellenoPct) : 20;

    if (relleno < 5 || relleno > 100) {
      return res.status(400).json({ message: "El porcentaje de relleno debe estar entre 5 y 100." });
    }

    const rutaRelativa = req.file
      ? `uploads/cotizaciones/${req.file.filename}`
      : urlArchivoRef?.trim() || null;

    const rutaAbsoluta = req.file ? path.resolve(rutaRelativa) : null;

    const calculo = calcularPresupuestoImpresion({
      rutaArchivo: rutaAbsoluta,
      tecnologia: material.tecnologia,
      costoPorGramo: material.costoPorGramo,
      alturaCapaMm: capa,
      rellenoPct: relleno,
      pesoManualG: pesoEstimadoG,
      tiempoManualMin: tiempoEstimadoMin,
    });

    const cotizacion = await prisma.cotizacion.create({
      data: {
        usuarioId: req.usuario.id,
        materialId: material.id,
        tipo: "IMPRESION",
        descripcion: descripcion?.trim() || null,
        urlArchivoRef: rutaRelativa,
        alturaCapaMm: capa,
        rellenoPct: relleno,
        pesoEstimadoG: calculo.pesoEstimadoG,
        tiempoEstimadoMin: calculo.tiempoEstimadoMin,
        precioFinal: calculo.precioFinal,
        estado: "COTIZADO",
      },
      include: {
        material: true,
      },
    });

    return res.status(201).json({
      message: "Cotización de impresión generada automáticamente.",
      cotizacion,
    });
  } catch (error) {
    console.error("Error en cotizarImpresion:", error);
    return res.status(500).json({ message: "Error al generar la cotización de impresión." });
  }
};

// POST /api/cotizaciones/diseno (Cliente — Solicitud de diseño 3D a medida)
export const solicitarDiseno = async (req, res) => {
  try {
    const { descripcion, materialId, urlArchivoRef } = req.body;

    if (!descripcion || descripcion.trim().length < 10) {
      return res.status(400).json({
        message: "Describe detalladamente tu solicitud de diseño (mínimo 10 caracteres).",
      });
    }

    const rutaRelativa = req.file
      ? `uploads/cotizaciones/${req.file.filename}`
      : urlArchivoRef?.trim() || null;

    const cotizacion = await prisma.cotizacion.create({
      data: {
        usuarioId: req.usuario.id,
        materialId: materialId ? Number(materialId) : null,
        tipo: "DISENO_MEDIDA",
        descripcion: descripcion.trim(),
        urlArchivoRef: rutaRelativa,
        estado: "PENDIENTE",
      },
      include: {
        material: true,
      },
    });

    return res.status(201).json({
      message: "Solicitud de diseño 3D enviada. Pendiente de revisión por el diseñador.",
      cotizacion,
    });
  } catch (error) {
    console.error("Error en solicitarDiseno:", error);
    return res.status(500).json({ message: "Error al registrar solicitud de diseño." });
  }
};

// GET /api/cotizaciones/mias (Cliente — Historial propio)
export const listarMisCotizaciones = async (req, res) => {
  try {
    const cotizaciones = await prisma.cotizacion.findMany({
      where: { usuarioId: req.usuario.id },
      include: { material: true },
      orderBy: { createdAt: "desc" },
    });

    return res.json(cotizaciones);
  } catch (error) {
    console.error("Error en listarMisCotizaciones:", error);
    return res.status(500).json({ message: "Error al obtener tus cotizaciones." });
  }
};

// GET /api/cotizaciones (Solo ADMIN_DISENADOR — Bandeja completa)
export const listarTodasCotizaciones = async (req, res) => {
  try {
    const { estado, tipo } = req.query;
    const where = {};

    if (estado) where.estado = String(estado).toUpperCase();
    if (tipo) where.tipo = String(tipo).toUpperCase();

    const cotizaciones = await prisma.cotizacion.findMany({
      where,
      include: {
        usuario: { select: { id: true, nombre: true, email: true, telefono: true } },
        material: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json(cotizaciones);
  } catch (error) {
    console.error("Error en listarTodasCotizaciones:", error);
    return res.status(500).json({ message: "Error al listar cotizaciones." });
  }
};

// PATCH /api/cotizaciones/:id/presupuestar (Solo ADMIN_DISENADOR)
export const presupuestarCotizacion = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { precioFinal, pesoEstimadoG, tiempoEstimadoMin, materialId } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID de cotización inválido." });
    }

    if (precioFinal === undefined || Number(precioFinal) <= 0) {
      return res.status(400).json({ message: "Debes indicar un precioFinal mayor a 0." });
    }

    const data = {
      precioFinal: Number(precioFinal),
      estado: "COTIZADO",
    };

    if (pesoEstimadoG !== undefined) data.pesoEstimadoG = Number(pesoEstimadoG);
    if (tiempoEstimadoMin !== undefined) data.tiempoEstimadoMin = Number(tiempoEstimadoMin);
    if (materialId !== undefined) data.materialId = Number(materialId);

    const actualizada = await prisma.cotizacion.update({
      where: { id },
      data,
      include: {
        usuario: { select: { id: true, nombre: true, email: true } },
        material: true,
      },
    });

    return res.json({
      message: "Presupuesto enviado al cliente correctamente.",
      cotizacion: actualizada,
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Cotización no encontrada." });
    }
    console.error("Error en presupuestarCotizacion:", error);
    return res.status(500).json({ message: "Error al presupuestar cotización." });
  }
};

// PATCH /api/cotizaciones/:id/responder (Cliente — Aprobar o Rechazar cotización)
export const responderCotizacion = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { estado } = req.body; // APROBADO o RECHAZADO

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID de cotización inválido." });
    }

    const estadoUpper = String(estado || "").toUpperCase();
    if (!["APROBADO", "RECHAZADO"].includes(estadoUpper)) {
      return res.status(400).json({ message: "Estado inválido. Usa APROBADO o RECHAZADO." });
    }

    const cotizacion = await prisma.cotizacion.findUnique({ where: { id } });

    if (!cotizacion) {
      return res.status(404).json({ message: "Cotización no encontrada." });
    }

    if (cotizacion.usuarioId !== req.usuario.id) {
      return res.status(403).json({ message: "No puedes responder una cotización de otro usuario." });
    }

    if (cotizacion.estado !== "COTIZADO") {
      return res.status(400).json({
        message: `Solo puedes aprobar o rechazar cotizaciones en estado COTIZADO (actual: ${cotizacion.estado}).`,
      });
    }

    const actualizada = await prisma.cotizacion.update({
      where: { id },
      data: { estado: estadoUpper },
      include: { material: true },
    });

    return res.json({
      message: `Cotización marcada como ${estadoUpper}.`,
      cotizacion: actualizada,
    });
  } catch (error) {
    console.error("Error en responderCotizacion:", error);
    return res.status(500).json({ message: "Error al responder cotización." });
  }
};