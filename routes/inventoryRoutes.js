import express from 'express';
import multer from 'multer';
import { update, create, getAll, deleteProduct } from '../controllers/product.controller.js';

const router = express.Router();

// Multer storage config (ensure this folder exists)
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

router.get('/', getAll);
router.post('/', upload.single('image'), create);
router.post('/:id', upload.single('image'), update); // Must be POST to match frontend
router.delete('/:id', deleteProduct);

export default router;