const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const fileStore = require("../config/fileStore");

// Uploads are held in memory, then saved to the database (see config/fileStore.js).
// Images go to the public "images" bucket, design files to the private one.

const IMAGE_TYPES = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
const FILE_EXTS = [".gcode", ".nc", ".txt", ".pdf", ".dwg", ".dxf", ".stl", ".obj", ".ifc", ".zip"];

const randomName = (ext) => crypto.randomBytes(16).toString("hex") + ext;

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (file.fieldname === "images") {
    if (IMAGE_TYPES[file.mimetype]) return cb(null, true);
    return cb(new Error("Images must be JPG, PNG or WebP"));
  }
  if (file.fieldname === "files") {
    if (FILE_EXTS.includes(path.extname(file.originalname).toLowerCase())) return cb(null, true);
    return cb(new Error(`Design files must be one of: ${FILE_EXTS.join(", ")}`));
  }
  cb(new Error("Unexpected upload field"));
};

const designUpload = multer({
  storage,
  fileFilter,
  // Files are buffered in memory and the free database tier holds 512 MB,
  // so keep each file modest
  limits: { fileSize: 25 * 1024 * 1024, files: 16 },
}).fields([
  { name: "images", maxCount: 8 },
  { name: "files", maxCount: 8 },
]);

// Saves each uploaded file under a random name and sets file.filename to it,
// so controllers see the same shape as before
const saveUploads = async (req) => {
  const saved = [];
  try {
    for (const field of ["images", "files"]) {
      for (const f of (req.files && req.files[field]) || []) {
        const ext = field === "images" ? IMAGE_TYPES[f.mimetype] : path.extname(f.originalname).toLowerCase();
        const bucketName = field === "images" ? fileStore.IMAGES : fileStore.DESIGN_FILES;
        const contentType = field === "images" ? f.mimetype : fileStore.fileType(ext);
        f.filename = randomName(ext);
        await fileStore.put(bucketName, f.filename, f.buffer, contentType);
        saved.push([bucketName, f.filename]);
        f.buffer = undefined; // free the memory
      }
    }
  } catch (error) {
    await Promise.all(saved.map(([b, n]) => fileStore.remove(b, [n])));
    throw error;
  }
};

// Wraps multer so upload errors become 400 responses
const handleDesignUpload = (req, res, next) =>
  designUpload(req, res, (err) => {
    if (err) {
      res.status(400);
      return next(err);
    }
    saveUploads(req).then(() => next(), next);
  });

// Deletes stored files by name, in the background; failures are ignored
const removeImages = (names) =>
  fileStore.remove(fileStore.IMAGES, names.map((n) => path.basename(n))).catch(() => {});
const removeDesignFiles = (names) =>
  fileStore.remove(fileStore.DESIGN_FILES, names.map((n) => path.basename(n))).catch(() => {});

module.exports = { handleDesignUpload, removeImages, removeDesignFiles };
