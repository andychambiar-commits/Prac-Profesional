import { Router } from "express";
import { listarMateriales, crearMaterial } from "../controllers/materiales.controller.js";
import { verificarToken, requerirRol } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/", listarMateriales);
router.post("/", verificarToken, requerirRol("ADMIN_DISENADOR"), crearMaterial);

export default router;