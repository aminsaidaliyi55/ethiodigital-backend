import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import pool from '../db.js';

const router = express.Router();

// 1. Ensure the 'uploads' directory exists locally
const uploadDir = 'uploads';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

// 2. Configure Multer Storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// 3. GET all documents
router.get('/', async (req, res) => {
    try {
        const query = 'SELECT * FROM documents ORDER BY created_at DESC';
        const result = await pool.query(query);

        res.status(200).json({
            success: true,
            data: result.rows
        });
    } catch (error) {
        console.error("Database Fetch Error:", error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

// 4. POST upload document
// NOTE: Changed field name to 'file' to match the frontend FormData.append('file', file)
router.post('/', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        const { title, category } = req.body;
        const filePath = `/uploads/${req.file.filename}`;

        const query = `
            INSERT INTO documents (title, category, file_path, created_at)
            VALUES ($1, $2, $3, NOW())
            RETURNING *;
        `;

        const values = [title, category || 'General', filePath];
        const result = await pool.query(query, values);

        res.status(201).json({
            success: true,
            message: "Document archived successfully",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Upload Error:", error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

// 5. PUT update document metadata (FIXES THE 404)
router.put('/:id', async (req, res) => {
    const { id } = req.params;
    const { title, category } = req.body;

    try {
        const query = `
            UPDATE documents 
            SET title = $1, category = $2 
            WHERE id = $3 
            RETURNING *;
        `;
        const result = await pool.query(query, [title, category, id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: "Document not found" });
        }

        res.status(200).json({
            success: true,
            message: "Archive updated",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Update Error:", error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

// 6. DELETE document
router.delete('/:id', async (req, res) => {
    const { id } = req.params;

    try {
        // Optional: Get file path first if you want to delete the actual file from disk
        const findQuery = 'SELECT file_path FROM documents WHERE id = $1';
        const findResult = await pool.query(findQuery, [id]);

        if (findResult.rows.length === 0) {
            return res.status(404).json({ success: false, message: "Document not found" });
        }

        // Delete from database
        await pool.query('DELETE FROM documents WHERE id = $1', [id]);

        res.status(200).json({
            success: true,
            message: "Document purged from registry"
        });
    } catch (error) {
        console.error("Delete Error:", error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

export default router;