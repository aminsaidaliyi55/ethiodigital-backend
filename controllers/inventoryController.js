import pool from "../db.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Helper to delete a physical file from the /uploads directory
 */
const deletePhysicalFile = (imageUrl) => {
    if (!imageUrl || imageUrl === "{}" || imageUrl === "null") return;
    // Construct path: assuming /uploads is in the project root
    const filePath = path.join(__dirname, "../../", imageUrl);

    fs.access(filePath, fs.constants.F_OK, (err) => {
        if (!err) {
            fs.unlink(filePath, (unlinkErr) => {
                if (unlinkErr) console.error(`Error deleting file: ${filePath}`, unlinkErr);
                else console.log(`Successfully purged: ${filePath}`);
            });
        }
    });
};

// 1. FETCH ALL
export const getProducts = async (req, res) => {
    try {
        const query = `
            SELECT id, shop_id, category_id, name, sku, image,
                   COALESCE(stock_quantity, 0) AS stock_quantity,
                   COALESCE(selling_price, 0) AS selling_price,
                   COALESCE(price, 0) AS price,
                   description, created_at, updated_at
            FROM products ORDER BY id DESC
        `;
        const result = await pool.query(query);
        res.status(200).json(result.rows);
    } catch (error) {
        res.status(500).json({ message: "Fetch Failed", error: error.message });
    }
};

// 2. CREATE
export const createProduct = async (req, res) => {
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

    try {
        const query = `
            INSERT INTO products (shop_id, category_id, name, sku, image, stock_quantity, selling_price, price, description)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *
        `;

        const values = [
            req.body.shop_id ? parseInt(req.body.shop_id) : null,
            req.body.category_id ? parseInt(req.body.category_id) : null,
            req.body.name, req.body.sku, imageUrl,
            req.body.stock_quantity ? parseInt(req.body.stock_quantity) : 0,
            req.body.selling_price ? parseFloat(req.body.selling_price) : 0,
            req.body.price ? parseFloat(req.body.price) : 0,
            req.body.description
        ];

        const result = await pool.query(query, values);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        if (req.file) deletePhysicalFile(imageUrl);
        res.status(500).json({ message: "Creation Failed", error: err.message });
    }
};

// 3. UPDATE
export const updateProduct = async (req, res) => {
    const { id } = req.params;
    const b = req.body;

    try {
        const oldProduct = await pool.query("SELECT image FROM products WHERE id = $1", [id]);
        if (oldProduct.rowCount === 0) return res.status(404).json({ message: "Not found" });

        const oldImageUrl = oldProduct.rows[0].image;
        let newImageUrl = oldImageUrl;

        if (req.file) {
            newImageUrl = `/uploads/${req.file.filename}`;
        } else if (b.image === "null" || b.image === "" || b.image === "{}") {
            newImageUrl = null;
        }

        const query = `
            UPDATE products
            SET shop_id=$1, category_id=$2, name=$3, sku=$4, image=$5, stock_quantity=$6, 
                selling_price=$7, price=$8, description=$9, updated_at=CURRENT_TIMESTAMP
            WHERE id=$10 RETURNING *
        `;

        const values = [
            b.shop_id ? parseInt(b.shop_id) : null,
            b.category_id ? parseInt(b.category_id) : null,
            b.name, b.sku, newImageUrl,
            b.stock_quantity ? parseInt(b.stock_quantity) : 0,
            b.selling_price ? parseFloat(b.selling_price) : 0,
            b.price ? parseFloat(b.price) : 0,
            b.description, id
        ];

        const result = await pool.query(query, values);
        if (req.file && oldImageUrl && oldImageUrl !== newImageUrl) deletePhysicalFile(oldImageUrl);
        res.status(200).json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ message: "Update Failed", error: error.message });
    }
};

// 4. DELETE (The missing export that caused your error)
export const deleteProduct = async (req, res) => {
    const { id } = req.params;
    try {
        const product = await pool.query("SELECT image FROM products WHERE id = $1", [id]);
        if (product.rowCount === 0) return res.status(404).json({ message: "Not found" });

        const imageUrl = product.rows[0].image;
        await pool.query("DELETE FROM products WHERE id = $1", [id]);

        if (imageUrl) deletePhysicalFile(imageUrl);

        res.status(200).json({ message: "Purged from registry" });
    } catch (error) {
        res.status(500).json({ message: "Delete failed", error: error.message });
    }
};