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

// Rutas exclusivas de Cliente
router.post("/", verificarToken, requerirRol("CLIENTE"), crearPedido);
router.get("/mios", verificarToken, requerirRol("CLIENTE"), listarMisPedidos);
router.get("/biblioteca", verificarToken, requerirRol("CLIENTE"), listarBibliotecaDigital);
router.get(
  "/:pedidoId/descargar/:productoId",
  verificarToken,
  requerirRol("CLIENTE"),
  descargarArchivoDigital
);

// Rutas exclusivas de Admin-Diseñador
router.get("/", verificarToken, requerirRol("ADMIN_DISENADOR"), listarTodosPedidos);
router.patch("/:id/estado", verificarToken, requerirRol("ADMIN_DISENADOR"), actualizarEstadoPedido);

// Detalle por ID (Dueño o Admin-Diseñador)
router.get("/:id", verificarToken, obtenerPedidoPorId);

export default router;