import pool from "../db.js";

/**
 * FETCH ALL USERS
 */
export const getAllUsers = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                u.id, u.name, u.email, u.phone_number, u.is_active,
                r.name as role_name, u.role_id,
                u.federal_id, u.region_id, u.zone_id, u.woreda_id, u.kebele_id
            FROM public.users u
                     LEFT JOIN public.roles r ON u.role_id = r.id
            ORDER BY u.created_at DESC
        `);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error("FETCH USERS ERROR:", error.message);
        res.status(500).json({ error: error.message });
    }
};

/**
 * CREATE NEW USER
 */
export const createUser = async (req, res) => {
    const {
        name, email, password, phone_number, role_id,
        federal_id, region_id, zone_id, woreda_id, kebele_id
    } = req.body;

    if (!name || !email || !password || !role_id) {
        return res.status(400).json({ message: "Missing required fields: Name, Email, Password, and Role." });
    }

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // 1. Insert into public.users
        const userResult = await client.query(
            `INSERT INTO public.users (
                id, name, email, password, phone_number, role_id,
                federal_id, region_id, zone_id, woreda_id, kebele_id
            )
             VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                 RETURNING id, name, email`,
            [name, email, password, phone_number || null, role_id, federal_id || null, region_id || null, zone_id || null, woreda_id || null, kebele_id || null]
        );

        const newUser = userResult.rows[0];

        // 2. Insert into public.user_roles
        // REMOVED 'id' column from here because your table schema doesn't have it
        await client.query(
            `INSERT INTO public.user_roles (user_id, role_id)
             VALUES ($1, $2)`,
            [newUser.id, role_id]
        );

        await client.query('COMMIT');
        res.status(201).json(newUser);

    } catch (error) {
        await client.query('ROLLBACK');
        console.error("DETAILED DATABASE ERROR:", error.message);

        if (error.code === '23505') {
            const detail = error.detail || "";
            const field = detail.includes('phone_number') ? 'Phone Number' : 'Email';
            return res.status(409).json({ message: `Conflict: This ${field} is already registered.` });
        }

        res.status(500).json({ message: "Failed to create user", detail: error.message });
    } finally {
        client.release();
    }
};

/**
 * UPDATE USER
 */
export const updateUser = async (req, res) => {
    const { id } = req.params;
    const {
        name, email, phone_number, is_active, role_id,
        federal_id, region_id, zone_id, woreda_id, kebele_id
    } = req.body;

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const result = await client.query(
            `UPDATE public.users
             SET name = $1, email = $2, phone_number = $3, is_active = $4, role_id = $5,
                 federal_id = $6, region_id = $7, zone_id = $8, woreda_id = $9, kebele_id = $10
             WHERE id = $11
                 RETURNING id, name, email, is_active`,
            [name, email, phone_number, is_active, role_id, federal_id, region_id, zone_id, woreda_id, kebele_id, id]
        );

        if (result.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: "User not found" });
        }

        // Update the junction table to match the new role_id
        await client.query(
            `UPDATE public.user_roles SET role_id = $1 WHERE user_id = $2`,
            [role_id, id]
        );

        await client.query('COMMIT');
        res.status(200).json(result.rows[0]);
    } catch (error) {
        await client.query('ROLLBACK');
        console.error("UPDATE ERROR:", error.message);
        if (error.code === '23505') {
            return res.status(409).json({ message: `Update failed: Conflict with existing data.` });
        }
        res.status(500).json({ message: "Update failed", detail: error.message });
    } finally {
        client.release();
    }
};

/**
 * DELETE USER
 */
export const deleteUser = async (req, res) => {
    const { id } = req.params;
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        // Clear junction table first
        await client.query("DELETE FROM public.user_roles WHERE user_id = $1", [id]);
        // Delete user
        await client.query("DELETE FROM public.users WHERE id = $1", [id]);

        await client.query('COMMIT');
        res.status(200).json({ message: "User deleted successfully" });
    } catch (error) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: error.message });
    } finally {
        client.release();
    }
};

/**
 * GET ALL ROLES
 */
export const getRoles = async (req, res) => {
    try {
        const result = await pool.query("SELECT id, name FROM public.roles ORDER BY name ASC");
        res.status(200).json(result.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};