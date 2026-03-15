import pool from "../db.js";
import bcrypt from "bcryptjs";

/**
 * Fetch all shops with joined owner and category names.
 */
export const getShops = async (req, res) => {
    try {
        const query = `
            SELECT
                s.*,
                u.name as owner_name,
                c.name as category_name
            FROM shops s
                     LEFT JOIN users u ON s.managed_by = u.id
                     LEFT JOIN categories c ON s.category_id = c.id
            ORDER BY s.created_at DESC
        `;
        const result = await pool.query(query);
        res.json(result.rows || []);
    } catch (err) {
        console.error("DASHBOARD FETCH ERROR:", err.message);
        res.status(500).json({ message: "Database error", error: err.message });
    }
};

/**
 * Orchestrates full shop registration.
 */
export const registerShop = async (req, res) => {
    const { shopForm, userForm } = req.body;
    const dbClient = await pool.connect();

    try {
        await dbClient.query("BEGIN");

        let finalOwnerId = shopForm.owner_id;

        if (!finalOwnerId && userForm && userForm.email) {
            const hashedPassword = await bcrypt.hash(userForm.password || "ChangeMe123!", 10);
            const userQuery = `
                INSERT INTO users (name, email, password, role)
                VALUES ($1, $2, $3, $4)
                    RETURNING id
            `;
            const userRes = await dbClient.query(userQuery, [
                userForm.name,
                userForm.email,
                hashedPassword,
                'SHOPOWNER'
            ]);
            finalOwnerId = userRes.rows[0].id;
        }

        const shopQuery = `
            INSERT INTO shops (
                name, type, industry, status, phone, managed_by,
                total_capital, opening_hours, category_id, tin_number,
                website, latitude, longitude
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
                RETURNING id
        `;

        const shopValues = [
            shopForm.name,
            shopForm.type || 'SHOP',
            shopForm.industry || 'General',
            'active',
            shopForm.phone,
            finalOwnerId,
            shopForm.total_capital || 0,
            shopForm.opening_hours,
            shopForm.category_id,
            shopForm.tin_number,
            shopForm.website,
            shopForm.latitude,
            shopForm.longitude
        ];

        const shopRes = await dbClient.query(shopQuery, shopValues);
        const newShopId = shopRes.rows[0].id;

        if (finalOwnerId) {
            await dbClient.query(
                "UPDATE users SET shop_id = $1, role = 'SHOPOWNER' WHERE id = $2",
                [newShopId, finalOwnerId]
            );
        }

        await dbClient.query("COMMIT");
        res.status(201).json({
            message: "Shop environment deployed successfully",
            shopId: newShopId
        });

    } catch (err) {
        await dbClient.query("ROLLBACK");
        console.error("REGISTRATION ERROR:", err.message);
        res.status(500).json({ message: "Deployment failed", detail: err.message });
    } finally {
        dbClient.release();
    }
};

/**
 * Updates an existing shop profile (FULL UPDATE).
 * Fixes the 404 error by providing the endpoint for PUT /api/clients/:id
 */

/**
 * Updates an existing shop profile.
 * Fixed: Removed parseInt from IDs to support UUID types.
 */
export const updateShop = async (req, res) => {
    const { id } = req.params;
    const {
        name, industry, phone, total_capital, opening_hours,
        category_id, tin_number, website, latitude, longitude, status, owner_id
    } = req.body;

    try {
        const query = `
            UPDATE shops
            SET name = $1, industry = $2, phone = $3, total_capital = $4,
                opening_hours = $5, category_id = $6, tin_number = $7,
                website = $8, latitude = $9, longitude = $10,
                status = $11, managed_by = $12
            WHERE id = $13
                RETURNING *
        `;

        const values = [
            name, industry, phone,
            total_capital ? parseFloat(total_capital) : 0,
            opening_hours, category_id || null, tin_number, website,
            latitude ? parseFloat(latitude) : 9.03,
            longitude ? parseFloat(longitude) : 38.74,
            status, owner_id || null, id
        ];

        const result = await pool.query(query, values);
        if (result.rowCount === 0) return res.status(404).json({ message: "Shop not found" });

        res.json({ message: "Profile synchronized", shop: result.rows[0] });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: "Update failed", error: err.message });
    }
};
// ... keep your other exports (getShops, registerShop, etc.) as they were
export const updateShopStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    try {
        await pool.query("UPDATE shops SET status = $1 WHERE id = $2", [status, id]);
        res.json({ message: "Status updated" });
    } catch (err) {
        res.status(500).json({ message: "Update failed" });
    }
};

/**
 * Full shop decommissioning.
 */
export const deleteShop = async (req, res) => {
    const { id } = req.params;
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        await client.query("UPDATE users SET shop_id = NULL WHERE shop_id = $1", [id]);
        await client.query("DELETE FROM shops WHERE id = $1", [id]);
        await client.query("COMMIT");
        res.json({ message: "Shop removed successfully" });
    } catch (err) {
        await client.query("ROLLBACK");
        console.error("DELETE ERROR:", err.message);
        res.status(500).json({ message: "Delete failed" });
    } finally {
        client.release();
    }
};