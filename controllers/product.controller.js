import pool from '../db.js';

/**
 * HELPER: Fetches full product details with joined names.
 */
const getProductWithDetails = async (id) => {
    const query = `
        SELECT p.*, c.name AS category_name, s.name AS shop_name
        FROM products p
                 LEFT JOIN categories c ON p.category_id = c.id
                 LEFT JOIN shops s ON p.shop_id = s.id
        WHERE p.id = $1
    `;
    const { rows } = await pool.query(query, [id]);
    return rows[0];
};

/**
 * CREATE PRODUCT
 */
export const create = async (req, res) => {
    try {
        const name = (req.body.name && req.body.name !== 'undefined' && req.body.name !== '') ? req.body.name : null;

        if (!name) {
            return res.status(400).json({ success: false, message: "Name is required for registration." });
        }

        const sku = req.body.sku || '';
        const selling_price = parseFloat(req.body.selling_price) || 0;
        const stock_quantity = parseInt(req.body.stock_quantity) || 0;
        const description = req.body.description || '';

        // New Columns: Size and Color
        const size = (req.body.size && req.body.size !== 'undefined' && req.body.size !== '') ? req.body.size : null;
        const color = (req.body.color && req.body.color !== 'undefined' && req.body.color !== '') ? req.body.color : null;

        const category_id = (req.body.category_id && req.body.category_id !== 'undefined' && req.body.category_id !== '') ? parseInt(req.body.category_id) : null;
        const shop_id = (req.body.shop_id && req.body.shop_id !== 'undefined' && req.body.shop_id !== '') ? parseInt(req.body.shop_id) : null;
        const image = req.file ? `/uploads/${req.file.filename}` : null;

        const insertQuery = `
            INSERT INTO products (name, sku, selling_price, stock_quantity, description, image, category_id, shop_id, size, color)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id;
        `;
        const values = [name, sku, selling_price, stock_quantity, description, image, category_id, shop_id, size, color];
        const { rows } = await pool.query(insertQuery, values);

        const fullProduct = await getProductWithDetails(rows[0].id);
        res.status(201).json({ success: true, data: fullProduct });
    } catch (err) {
        console.error("Create Controller Error:", err);
        res.status(400).json({ success: false, message: err.message });
    }
};

/**
 * UPDATE PRODUCT
 */
export const update = async (req, res) => {
    try {
        const { id } = req.params;

        const name = (req.body.name && req.body.name !== 'undefined' && req.body.name !== '') ? req.body.name : null;

        if (!name) {
            return res.status(400).json({ success: false, message: "Name is required for update." });
        }

        const sku = req.body.sku || '';
        const selling_price = parseFloat(req.body.selling_price) || 0;
        const stock_quantity = parseInt(req.body.stock_quantity) || 0;
        const description = req.body.description || '';

        // New Columns: Size and Color
        const size = (req.body.size && req.body.size !== 'undefined' && req.body.size !== '') ? req.body.size : null;
        const color = (req.body.color && req.body.color !== 'undefined' && req.body.color !== '') ? req.body.color : null;

        const category_id = (req.body.category_id && req.body.category_id !== 'undefined' && req.body.category_id !== '') ? parseInt(req.body.category_id) : null;
        const shop_id = (req.body.shop_id && req.body.shop_id !== 'undefined' && req.body.shop_id !== '') ? parseInt(req.body.shop_id) : null;

        let query;
        let values;

        if (req.file) {
            const imagePath = `/uploads/${req.file.filename}`;
            query = `
                UPDATE products
                SET name=$1, sku=$2, selling_price=$3, stock_quantity=$4, description=$5, image=$6, category_id=$7, shop_id=$8, size=$9, color=$10, updated_at=NOW()
                WHERE id=$11 RETURNING id;
            `;
            values = [name, sku, selling_price, stock_quantity, description, imagePath, category_id, shop_id, size, color, id];
        } else {
            query = `
                UPDATE products
                SET name=$1, sku=$2, selling_price=$3, stock_quantity=$4, description=$5, category_id=$6, shop_id=$7, size=$8, color=$9, updated_at=NOW()
                WHERE id=$10 RETURNING id;
            `;
            values = [name, sku, selling_price, stock_quantity, description, category_id, shop_id, size, color, id];
        }

        const result = await pool.query(query, values);
        if (result.rowCount === 0) return res.status(404).json({ success: false, message: "Asset not found." });

        const updatedProduct = await getProductWithDetails(id);
        res.status(200).json({ success: true, data: updatedProduct });
    } catch (err) {
        console.error("Update Controller Error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * GET ALL PRODUCTS
 */
export const getAll = async (req, res) => {
    try {
        const { rows } = await pool.query(`
            SELECT p.*, c.name as category_name, s.name as shop_name
            FROM products p
                     LEFT JOIN categories c ON p.category_id = c.id
                     LEFT JOIN shops s ON p.shop_id = s.id
            ORDER BY p.id DESC
        `);
        res.status(200).json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * DELETE PRODUCT
 */
export const deleteProduct = async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM products WHERE id = $1', [id]);
        res.status(200).json({ success: true, message: "Product purged successfully." });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};