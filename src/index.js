import "dotenv/config";
import express from "express";
import cors from "cors";
import prisma from "./lib/prisma.js";

// Rutas por módulo
import authRoutes from "./routes/auth.routes.js";
import usuariosRoutes from "./routes/usuarios.routes.js";
import path from "path";
import productosRoutes from "./routes/productos.routes.js";
import materialesRoutes from "./routes/materiales.routes.js";
import cotizacionesRoutes from "./routes/cotizaciones.routes.js";
import pedidosRoutes from "./routes/pedidos.routes.js";
import pagosRoutes from "./routes/pagos.routes.js";
import tallerRoutes from "./routes/taller.routes.js";
const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares globales
app.use(cors());
app.use(express.json());
app.use("/uploads/imagenes", express.static(path.resolve("uploads", "imagenes")));

// Endpoint de salud para verificar el servidor y la conexión a Neon
app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error al conectar con la base de datos:", error);
    res.status(500).json({
      status: "error",
      database: "disconnected",
      message: "No se pudo conectar con la base de datos",
    });
  }
});

// Módulo 1: Usuarios y Autenticación
app.use("/api/auth", authRoutes);
app.use("/api/usuarios", usuariosRoutes);
// Módulo 2: Catálogo y Tienda Dual
app.use("/api/productos", productosRoutes);
// Módulo 3: Cotización y Diseño a Medida (y catálogo de materiales)
app.use("/api/materiales", materialesRoutes);
app.use("/api/cotizaciones", cotizacionesRoutes);
// Módulo 4: Pedidos, Pagos y Entregas
app.use("/api/pedidos", pedidosRoutes);
app.use("/api/pagos", pagosRoutes);
// Módulo 5: Taller, Impresoras e Inventario
app.use("/api/taller", tallerRoutes);

// Ruta 404 para endpoints inexistentes
app.use((_req, res) => {
  res.status(404).json({ message: "Ruta no encontrada." });
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});

