import pool from "../db.js"; // Ensure this points to your Postgres connection file

/**
 * GET ALL SHOPS
 */
export const getAllShops = async (req, res) => {
    try {
        const query = `
            SELECT id, name, federal_name, region_name, woreda_name, kebele_name, status 
            FROM shops 
            ORDER BY name ASC
        `;
        const result = await pool.query(query);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error("Database Error:", error);
        res.status(500).json({ message: "Error fetching shops", error: error.message });
    }
};

/**
 * GET SHOP BY ID
 */
export const getShopById = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query("SELECT * FROM shops WHERE id = $1", [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Shop not found" });
        }

        res.status(200).json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ message: "Error fetching shop", error: error.message });
    }
};

/**
 * CREATE NEW SHOP
 */
export const createShop = async (req, res) => {
    const { name, federal_name, region_name, woreda_name, kebele_name } = req.body;
    try {
        const query = `
            INSERT INTO shops (name, federal_name, region_name, woreda_name, kebele_name, status)
            VALUES ($1, $2, $3, $4, $5, 'active')
            RETURNING *
        `;
        const values = [name, federal_name, region_name, woreda_name, kebele_name];
        const result = await pool.query(query, values);

        res.status(201).json(result.rows[0]);
    } catch (error) {
        res.status(400).json({ message: "Failed to create shop", error: error.message });
    }
};

/**
 * UPDATE SHOP
 */
export const updateShop = async (req, res) => {
    const { id } = req.params;
    const { name, federal_name, region_name, woreda_name, kebele_name, status } = req.body;
    try {
        const query = `
            UPDATE shops 
            SET name = $1, federal_name = $2, region_name = $3, woreda_name = $4, kebele_name = $5, status = $6
            WHERE id = $7
            RETURNING *
        `;
        const values = [name, federal_name, region_name, woreda_name, kebele_name, status, id];
        const result = await pool.query(query, values);

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Shop not found" });
        }

        res.status(200).json(result.rows[0]);
    } catch (error) {
        res.status(400).json({ message: "Update failed", error: error.message });
    }
};

/**
 * DELETE SHOP
 */
export const deleteShop = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query("DELETE FROM shops WHERE id = $1 RETURNING id", [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Shop not found" });
        }

        res.status(200).json({ message: "Shop deleted successfully" });
    } catch (error) {
        res.status(500).json({ message: "Delete failed", error: error.message });
    }
};