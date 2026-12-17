import { Router } from "express";
import {
  listarImpresoras,
  crearImpresora,
  actualizarImpresora,
  listarOrdenes,
  iniciarOrdenImpresion,
  simularOrdenImpresion,
  recibirTelemetria,
  finalizarOrdenImpresion,
  obtenerDashboardKPI,
} from "../controllers/taller.controller.js";
import { verificarToken, requerirRol } from "../middlewares/auth.middleware.js";
import { subirGcodeOrden } from "../middlewares/upload.middleware.js";

const router = Router();

// Permite telemetría desde Host de Impresora (x-api-key) o desde Admin-Diseñador (JWT)
const verificarHostOToken = (req, res, next) => {
  const apiKeyHeader = req.headers["x-api-key"];
  if (process.env.TALLER_API_KEY && apiKeyHeader === process.env.TALLER_API_KEY) {
    return next();
  }
  return verificarToken(req, res, () => requerirRol("ADMIN_DISENADOR")(req, res, next));
};

// Dashboard KPI (Solo ADMIN_DISENADOR)
router.get("/dashboard", verificarToken, requerirRol("ADMIN_DISENADOR"), obtenerDashboardKPI);

// Granja de Impresoras (Solo ADMIN_DISENADOR)
router.get("/impresoras", verificarToken, requerirRol("ADMIN_DISENADOR"), listarImpresoras);
router.post("/impresoras", verificarToken, requerirRol("ADMIN_DISENADOR"), crearImpresora);
router.patch("/impresoras/:id", verificarToken, requerirRol("ADMIN_DISENADOR"), actualizarImpresora);

// Órdenes de Impresión (Solo ADMIN_DISENADOR)
router.get("/ordenes", verificarToken, requerirRol("ADMIN_DISENADOR"), listarOrdenes);
router.post(
  "/ordenes/:id/iniciar",
  verificarToken,
  requerirRol("ADMIN_DISENADOR"),
  subirGcodeOrden,
  iniciarOrdenImpresion
);
router.post(
  "/ordenes/:id/simular",
  verificarToken,
  requerirRol("ADMIN_DISENADOR"),
  simularOrdenImpresion
);
router.patch(
  "/ordenes/:id/finalizar",
  verificarToken,
  requerirRol("ADMIN_DISENADOR"),
  finalizarOrdenImpresion
);

// Webhook de Telemetría (Host Impresora vía x-api-key o Admin vía JWT)
router.post("/telemetria", verificarHostOToken, recibirTelemetria);


export default router;