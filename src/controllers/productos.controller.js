import prisma from "../lib/prisma.js";

// Formatea el producto para la vista pública sin exponer la ruta privada del .STL
const sanitizarProductoPublico = (producto) => ({
  id: producto.id,
  titulo: producto.titulo,
  descripcion: producto.descripcion,
  tipo: producto.tipo,
  categoria: producto.categoria,
  precioBase: producto.precioBase,
  imagenUrl: producto.imagenUrl,
  stockFisico: producto.stockFisico,
  activo: producto.activo,
  tieneArchivoDigital: Boolean(producto.urlArchivoStl),
});

const parsearBooleano = (valor) => {
  if (typeof valor === "boolean") return valor;
  if (typeof valor === "string") {
    if (valor.toLowerCase() === "true") return true;
    if (valor.toLowerCase() === "false") return false;
  }
  return undefined;
};

// GET /api/productos?tipo=FISICO&categoria=Figuras&buscar=dragon&precioMin=10&precioMax=200
export const listarProductos = async (req, res) => {
  try {
    const { tipo, categoria, buscar, precioMin, precioMax } = req.query;

    const where = { activo: true };

    if (tipo) {
      const tipoUpper = String(tipo).toUpperCase();
      if (!["DIGITAL", "FISICO"].includes(tipoUpper)) {
        return res.status(400).json({
          message: "Tipo inválido. Usa DIGITAL o FISICO.",
        });
      }
      where.tipo = tipoUpper;
    }

    if (categoria) {
      where.categoria = {
        equals: String(categoria).trim(),
        mode: "insensitive",
      };
    }

    if (buscar) {
      const texto = String(buscar).trim();
      where.OR = [
        { titulo: { contains: texto, mode: "insensitive" } },
        { descripcion: { contains: texto, mode: "insensitive" } },
      ];
    }

    if (precioMin !== undefined || precioMax !== undefined) {
      where.precioBase = {};
      if (precioMin !== undefined && !Number.isNaN(Number(precioMin))) {
        where.precioBase.gte = Number(precioMin);
      }
      if (precioMax !== undefined && !Number.isNaN(Number(precioMax))) {
        where.precioBase.lte = Number(precioMax);
      }
    }

    const productos = await prisma.producto.findMany({
      where,
      orderBy: { id: "desc" },
    });

    return res.json(productos.map(sanitizarProductoPublico));
  } catch (error) {
    console.error("Error en listarProductos:", error);
    return res.status(500).json({ message: "Error al obtener el catálogo." });
  }
};

// GET /api/productos/categorias (Público)
export const listarCategorias = async (_req, res) => {
  try {
    const resultados = await prisma.producto.findMany({
      where: { activo: true },
      select: { categoria: true },
      distinct: ["categoria"],
      orderBy: { categoria: "asc" },
    });

    return res.json(resultados.map((r) => r.categoria));
  } catch (error) {
    console.error("Error en listarCategorias:", error);
    return res.status(500).json({ message: "Error al obtener categorías." });
  }
};

// GET /api/productos/admin (Solo ADMIN_DISENADOR: incluye inactivos y rutas reales)
export const listarProductosAdmin = async (_req, res) => {
  try {
    const productos = await prisma.producto.findMany({
      orderBy: { id: "desc" },
    });
    return res.json(productos);
  } catch (error) {
    console.error("Error en listarProductosAdmin:", error);
    return res.status(500).json({ message: "Error al listar productos para administración." });
  }
};

// GET /api/productos/:id (Público)
export const obtenerProductoPorId = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID de producto inválido." });
    }

    const producto = await prisma.producto.findUnique({ where: { id } });

    if (!producto || !producto.activo) {
      return res.status(404).json({ message: "Producto no encontrado." });
    }

    return res.json(sanitizarProductoPublico(producto));
  } catch (error) {
    console.error("Error en obtenerProductoPorId:", error);
    return res.status(500).json({ message: "Error al obtener detalle del producto." });
  }
};

// POST /api/productos (Solo ADMIN_DISENADOR)
export const crearProducto = async (req, res) => {
  try {
    const {
      titulo,
      descripcion,
      tipo,
      categoria,
      precioBase,
      stockFisico,
      imagenUrl,
      urlArchivoStl,
      activo,
    } = req.body;

    if (!titulo || !descripcion || !tipo || !categoria || precioBase === undefined) {
      return res.status(400).json({
        message: "Campos obligatorios: titulo, descripcion, tipo, categoria y precioBase.",
      });
    }

    const tipoNormalizado = String(tipo).toUpperCase().trim();
    if (!["DIGITAL", "FISICO"].includes(tipoNormalizado)) {
      return res.status(400).json({
        message: "El tipo debe ser DIGITAL o FISICO.",
      });
    }

    const precio = Number(precioBase);
    if (Number.isNaN(precio) || precio < 0) {
      return res.status(400).json({ message: "precioBase debe ser un número válido mayor o igual a 0." });
    }

    const stock = stockFisico !== undefined ? Number(stockFisico) : 0;
    if (!Number.isInteger(stock) || stock < 0) {
      return res.status(400).json({ message: "stockFisico debe ser un entero mayor o igual a 0." });
    }

    // Prioriza archivos subidos con multer; si no vienen, usa las URLs enviadas en el body
    const archivoImagen = req.files?.imagen?.[0];
    const archivoModelo = req.files?.archivoStl?.[0];

    const rutaImagenFinal = archivoImagen
      ? `/uploads/imagenes/${archivoImagen.filename}`
      : imagenUrl?.trim() || null;

    const rutaModeloFinal = archivoModelo
      ? `uploads/modelos/${archivoModelo.filename}`
      : urlArchivoStl?.trim() || null;

    if (tipoNormalizado === "DIGITAL" && !rutaModeloFinal) {
      return res.status(400).json({
        message: "Un producto DIGITAL requiere subir 'archivoStl' o indicar 'urlArchivoStl'.",
      });
    }

    const activoBool = parsearBooleano(activo);

    const producto = await prisma.producto.create({
      data: {
        titulo: titulo.trim(),
        descripcion: descripcion.trim(),
        tipo: tipoNormalizado,
        categoria: categoria.trim(),
        precioBase: precio,
        imagenUrl: rutaImagenFinal,
        urlArchivoStl: rutaModeloFinal,
        stockFisico: tipoNormalizado === "DIGITAL" ? 0 : stock,
        activo: activoBool !== undefined ? activoBool : true,
      },
    });

    return res.status(201).json({
      message: "Producto creado correctamente.",
      producto,
    });
  } catch (error) {
    console.error("Error en crearProducto:", error);
    return res.status(500).json({ message: "Error al crear el producto." });
  }
};

// PATCH /api/productos/:id (Solo ADMIN_DISENADOR)
export const actualizarProducto = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID de producto inválido." });
    }

    const {
      titulo,
      descripcion,
      tipo,
      categoria,
      precioBase,
      stockFisico,
      imagenUrl,
      urlArchivoStl,
      activo,
    } = req.body;

    const data = {};

    if (titulo !== undefined) data.titulo = titulo.trim();
    if (descripcion !== undefined) data.descripcion = descripcion.trim();
    if (categoria !== undefined) data.categoria = categoria.trim();

    if (tipo !== undefined) {
      const tipoNormalizado = String(tipo).toUpperCase().trim();
      if (!["DIGITAL", "FISICO"].includes(tipoNormalizado)) {
        return res.status(400).json({ message: "El tipo debe ser DIGITAL o FISICO." });
      }
      data.tipo = tipoNormalizado;
    }

    if (precioBase !== undefined) {
      const precio = Number(precioBase);
      if (Number.isNaN(precio) || precio < 0) {
        return res.status(400).json({ message: "precioBase inválido." });
      }
      data.precioBase = precio;
    }

    if (stockFisico !== undefined) {
      const stock = Number(stockFisico);
      if (!Number.isInteger(stock) || stock < 0) {
        return res.status(400).json({ message: "stockFisico inválido." });
      }
      data.stockFisico = stock;
    }

    const activoBool = parsearBooleano(activo);
    if (activoBool !== undefined) data.activo = activoBool;

    const archivoImagen = req.files?.imagen?.[0];
    const archivoModelo = req.files?.archivoStl?.[0];

    if (archivoImagen) {
      data.imagenUrl = `/uploads/imagenes/${archivoImagen.filename}`;
    } else if (imagenUrl !== undefined) {
      data.imagenUrl = imagenUrl?.trim() || null;
    }

    if (archivoModelo) {
      data.urlArchivoStl = `uploads/modelos/${archivoModelo.filename}`;
    } else if (urlArchivoStl !== undefined) {
      data.urlArchivoStl = urlArchivoStl?.trim() || null;
    }

    const actualizado = await prisma.producto.update({
      where: { id },
      data,
    });

    return res.json({
      message: "Producto actualizado correctamente.",
      producto: actualizado,
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Producto no encontrado." });
    }
    console.error("Error en actualizarProducto:", error);
    return res.status(500).json({ message: "Error al actualizar el producto." });
  }
};

// DELETE /api/productos/:id (Solo ADMIN_DISENADOR — desactivación segura)
export const eliminarProducto = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID de producto inválido." });
    }

    const desactivado = await prisma.producto.update({
      where: { id },
      data: { activo: false },
    });

    return res.json({
      message: "Producto desactivado del catálogo correctamente.",
      producto: desactivado,
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Producto no encontrado." });
    }
    console.error("Error en eliminarProducto:", error);
    return res.status(500).json({ message: "Error al desactivar el producto." });
  }
};