import { Router } from "express";
import {
  crearPedido,
  listarMisPedidos,
  listarBibliotecaDigital,
  descargarArchivoDigital,
  listarTodosPedidos,
  obtenerPedidoPorId,
  actualizarEstadoPedido,
} from "../controllers/pedidos.controller.js";
import { verificarToken, requerirRol } from "../middlewares/auth.middleware.js";

const router = Router();

// Rutas de Cliente (y Admin-Diseñador)
router.post("/", verificarToken, crearPedido);
router.get("/mios", verificarToken, listarMisPedidos);
router.get("/biblioteca", verificarToken, listarBibliotecaDigital);
router.get("/:pedidoId/descargar/:productoId", verificarToken, descargarArchivoDigital);

// Rutas exclusivas de Admin-Diseñador
router.get("/", verificarToken, requerirRol("ADMIN_DISENADOR"), listarTodosPedidos);
router.patch("/:id/estado", verificarToken, requerirRol("ADMIN_DISENADOR"), actualizarEstadoPedido);

// Detalle por ID (Dueño o Admin-Diseñador)
router.get("/:id", verificarToken, obtenerPedidoPorId);

export default router;