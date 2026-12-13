import { Router } from "express";
import {
  listarProductos,
  listarCategorias,
  listarProductosAdmin,
  obtenerProductoPorId,
  crearProducto,
  actualizarProducto,
  eliminarProducto,
} from "../controllers/productos.controller.js";
import { verificarToken, requerirRol } from "../middlewares/auth.middleware.js";
import { subirArchivosProducto } from "../middlewares/upload.middleware.js";

const router = Router();

// Rutas públicas (Tienda Dual)
router.get("/", listarProductos);
router.get("/categorias", listarCategorias);

// Rutas exclusivas de ADMIN_DISENADOR
router.get("/admin", verificarToken, requerirRol("ADMIN_DISENADOR"), listarProductosAdmin);
router.post(
  "/",
  verificarToken,
  requerirRol("ADMIN_DISENADOR"),
  subirArchivosProducto,
  crearProducto
);
router.patch(
  "/:id",
  verificarToken,
  requerirRol("ADMIN_DISENADOR"),
  subirArchivosProducto,
  actualizarProducto
);
router.delete("/:id", verificarToken, requerirRol("ADMIN_DISENADOR"), eliminarProducto);

// Detalle público por ID (siempre al final de los GET)
router.get("/:id", obtenerProductoPorId);

export default router;