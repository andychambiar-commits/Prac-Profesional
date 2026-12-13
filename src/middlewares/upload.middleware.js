import multer from "multer";
import path from "path";
import fs from "fs";

// ==========================================
// CARPETAS DE SUBIDA (se crean solas al iniciar)
// ==========================================
const DIR_IMAGENES = path.resolve("uploads", "imagenes");
const DIR_MODELOS = path.resolve("uploads", "modelos");
const DIR_COTIZACIONES = path.resolve("uploads", "cotizaciones");

fs.mkdirSync(DIR_IMAGENES, { recursive: true });
fs.mkdirSync(DIR_MODELOS, { recursive: true });
fs.mkdirSync(DIR_COTIZACIONES, { recursive: true });

// ==========================================
// 1. SUBIDA PARA PRODUCTOS (MÓDULO 2)
// ==========================================
const EXT_IMAGENES = [".jpg", ".jpeg", ".png", ".webp"];
const EXT_MODELOS = [".stl", ".3mf", ".obj"];

const storageProductos = multer.diskStorage({
  destination: (_req, file, cb) => {
    if (file.fieldname === "imagen") {
      cb(null, DIR_IMAGENES);
    } else if (file.fieldname === "archivoStl") {
      cb(null, DIR_MODELOS);
    } else {
      cb(new Error("Campo de archivo no reconocido."));
    }
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const base = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 40);
    const unico = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `${base}-${unico}${ext}`);
  },
});

const fileFilterProductos = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();

  if (file.fieldname === "imagen") {
    if (EXT_IMAGENES.includes(ext)) return cb(null, true);
    return cb(new Error("La imagen debe ser .jpg, .jpeg, .png o .webp."));
  }

  if (file.fieldname === "archivoStl") {
    if (EXT_MODELOS.includes(ext)) return cb(null, true);
    return cb(new Error("El modelo 3D debe ser .stl, .3mf o .obj."));
  }

  return cb(new Error("Campo de archivo no permitido."));
};

const uploaderProductos = multer({
  storage: storageProductos,
  fileFilter: fileFilterProductos,
  limits: { fileSize: 50 * 1024 * 1024 },
});

export const subirArchivosProducto = (req, res, next) => {
  const uploadFields = uploaderProductos.fields([
    { name: "imagen", maxCount: 1 },
    { name: "archivoStl", maxCount: 1 },
  ]);

  uploadFields(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ message: `Error al subir archivo: ${err.message}` });
    }
    if (err) {
      return res.status(400).json({ message: err.message });
    }
    next();
  });
};

// ==========================================
// 2. SUBIDA PARA COTIZACIONES (MÓDULO 3)
// ==========================================
const EXT_COTIZACIONES = [".stl", ".3mf", ".obj", ".gcode", ".jpg", ".jpeg", ".png", ".webp", ".pdf"];

const storageCotizaciones = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, DIR_COTIZACIONES),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const base = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 40);
    cb(null, `${base}-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});

const uploaderCotizacion = multer({
  storage: storageCotizaciones,
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (EXT_COTIZACIONES.includes(ext)) return cb(null, true);
    return cb(
      new Error("Formato no permitido. Usa .stl, .3mf, .obj, .gcode, .jpg, .png, .webp o .pdf.")
    );
  },
  limits: { fileSize: 50 * 1024 * 1024 },
});

export const subirArchivoCotizacion = (req, res, next) => {
  uploaderCotizacion.single("archivo")(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ message: `Error al subir archivo: ${err.message}` });
    }
    if (err) {
      return res.status(400).json({ message: err.message });
    }
    next();
  });
};

// ==========================================
// 3. SUBIDA DE COMPROBANTES DE PAGO (MÓDULO 4)
// ==========================================
const DIR_COMPROBANTES = path.resolve("uploads", "comprobantes");
fs.mkdirSync(DIR_COMPROBANTES, { recursive: true });

const EXT_COMPROBANTES = [".jpg", ".jpeg", ".png", ".webp", ".pdf"];

const storageComprobantes = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, DIR_COMPROBANTES),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `pago-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});

const uploaderComprobante = multer({
  storage: storageComprobantes,
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (EXT_COMPROBANTES.includes(ext)) return cb(null, true);
    return cb(new Error("El comprobante debe ser .jpg, .jpeg, .png, .webp o .pdf."));
  },
  limits: { fileSize: 10 * 1024 * 1024 },
});

export const subirComprobantePago = (req, res, next) => {
  uploaderComprobante.single("comprobante")(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ message: `Error al subir comprobante: ${err.message}` });
    }
    if (err) {
      return res.status(400).json({ message: err.message });
    }
    next();
  });
};
// ==========================================
// 4. SUBIDA DE ARCHIVOS .GCODE (MÓDULO 5)
// ==========================================
const DIR_GCODES = path.resolve("uploads", "gcodes");
fs.mkdirSync(DIR_GCODES, { recursive: true });

const storageGcodes = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, DIR_GCODES),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const base = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 40);
    cb(null, `${base}-${Date.now()}${ext}`);
  },
});

const uploaderGcode = multer({
  storage: storageGcodes,
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if ([".gcode", ".gco", ".g"].includes(ext)) return cb(null, true);
    return cb(new Error("El archivo de taller debe ser .gcode, .gco o .g."));
  },
  limits: { fileSize: 100 * 1024 * 1024 },
});

export const subirGcodeOrden = (req, res, next) => {
  uploaderGcode.single("gcode")(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ message: `Error al subir .gcode: ${err.message}` });
    }
    if (err) {
      return res.status(400).json({ message: err.message });
    }
    next();
  });
};