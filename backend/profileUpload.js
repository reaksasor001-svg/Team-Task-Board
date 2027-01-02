const express = require("express");
const multer = require("multer");
const fs = require("fs");

const router = express.Router();
fs.mkdirSync("uploads", { recursive: true });

const types = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

const upload = multer({
  storage: multer.diskStorage({
    destination: "uploads",
    filename: (req, file, cb) => cb(null, Date.now() + types[file.mimetype]),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, file.mimetype in types),
});

router.post("/photo", upload.single("photo"), (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Choose a JPG, PNG or WEBP image" });
  res.json({ photo: `/uploads/${req.file.filename}` });
});

module.exports = router;