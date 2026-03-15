import pool from "../db.js";

/**
 * HELPER: Insert audit logs for security tracking
 */
const logActivity = async (client, userId, action, entity, entityId) => {
    try {
        await client.query(
            `INSERT INTO audit_logs (user_id, action, entity, entity_id)
             VALUES ($1, $2, $3, $4)`,
            [userId, action, entity, entityId]
        );
    } catch (err) {
        console.error("Audit Logging Error:", err.message);
    }
};

/**
 * HELPER: Syncs permission strings with the database.
 * 1. Inserts new permission names into 'permissions' table if they don't exist.
 * 2. Links those permissions to the specific role.
 */
const syncRolePermissions = async (client, roleId, permissions) => {
    if (!permissions || permissions.length === 0) return;

    // Ensure all permission strings exist in the permissions registry
    const ensurePermsQuery = `
        INSERT INTO permissions (name)
        SELECT unnest($1::text[])
        ON CONFLICT (name) DO NOTHING
    `;
    await client.query(ensurePermsQuery, [permissions]);

    // Link role to the permissions (mapping names to IDs)
    const linkPermsQuery = `
        INSERT INTO role_has_permissions (role_id, permission_id)
        SELECT $1, id FROM permissions WHERE name = ANY($2)
        ON CONFLICT DO NOTHING
    `;
    await client.query(linkPermsQuery, [roleId, permissions]);
};

/**
 * 1. Fetch All Permissions
 */
export const getPermissions = async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT id, name FROM permissions ORDER BY name ASC"
        );
        res.json(result.rows);
    } catch (err) {
        console.error("Error fetching permissions:", err);
        res.status(500).json({ message: "Server error while fetching permissions" });
    }
};

/**
 * 2. Fetch All Roles with nested permission names
 */
export const getRoles = async (req, res) => {
    const { search } = req.query;
    try {
        let query = `
            SELECT r.id, r.name, r.created_at,
                   COALESCE(json_agg(p.name) FILTER (WHERE p.name IS NOT NULL), '[]') as permissions
            FROM roles r
            LEFT JOIN role_has_permissions rhp ON r.id = rhp.role_id
            LEFT JOIN permissions p ON rhp.permission_id = p.id
        `;

        const params = [];
        if (search) {
            query += ` WHERE r.name ILIKE $1`;
            params.push(`%${search}%`);
        }

        query += ` GROUP BY r.id ORDER BY r.name ASC`;

        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) {
        console.error("Error fetching roles:", err.message);
        res.status(500).json({ message: "Database error while fetching roles" });
    }
};

/**
 * 3. Create a New Role
 */
export const createRole = async (req, res) => {
    const { name, permissions } = req.body;
    const adminId = req.user?.id || req.user?.userId;
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const roleRes = await client.query(
            "INSERT INTO roles (name) VALUES ($1) RETURNING id",
            [name.trim().toUpperCase()]
        );
        const roleId = roleRes.rows[0].id;

        await syncRolePermissions(client, roleId, permissions);

        if (adminId) {
            await logActivity(client, adminId, 'CREATE', 'RBAC Role', roleId);
        }

        await client.query("COMMIT");
        res.status(201).json({ message: "Authority Matrix Established" });
    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Error creating role:", err);
        res.status(500).json({ message: err.message || "Role creation failed" });
    } finally {
        client.release();
    }
};

/**
 * 4. Update Role
 */
export const updateRole = async (req, res) => {
    const { id } = req.params;
    const { name, permissions } = req.body;
    const adminId = req.user?.id || req.user?.userId;
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Update Role Identity
        await client.query(
            "UPDATE roles SET name = $1 WHERE id = $2",
            [name.trim().toUpperCase(), id]
        );

        // Clear current links to allow full re-sync from UI matrix
        await client.query(
            "DELETE FROM role_has_permissions WHERE role_id = $1",
            [id]
        );

        // Re-sync permissions (Upsert missing, then Link)
        await syncRolePermissions(client, id, permissions);

        if (adminId) {
            await logActivity(client, adminId, 'UPDATE', 'RBAC Role', id);
        }

        await client.query("COMMIT");
        res.json({ message: "Authority Matrix Synchronized" });
    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Update failed:", err);
        res.status(500).json({ message: "Server error: Update failed" });
    } finally {
        client.release();
    }
};

/**
 * 5. Delete Role (with protection for System Roles)
 */
export const deleteRole = async (req, res) => {
    const { id } = req.params;
    const adminId = req.user?.id || req.user?.userId;
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const checkRole = await client.query("SELECT name FROM roles WHERE id = $1", [id]);
        if (checkRole.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ message: "Role not found" });
        }

        const roleName = checkRole.rows[0].name;

        // Sovereignty Guard: Prevent deletion of core administrative roles
        if (['SUPERADMIN', 'ADMIN', 'ROOT'].includes(roleName.toUpperCase())) {
            await client.query("ROLLBACK");
            return res.status(403).json({
                message: "Sovereign Protection: Critical system roles cannot be deleted."
            });
        }

        if (adminId) {
            await logActivity(client, adminId, 'DELETE', 'RBAC Role', id);
        }

        // Remove links first due to Foreign Key constraints
        await client.query("DELETE FROM role_has_permissions WHERE role_id = $1", [id]);
        await client.query("DELETE FROM roles WHERE id = $1", [id]);

        await client.query("COMMIT");
        res.json({ message: "Authority level removed from registry" });
    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Delete failed:", err);
        res.status(500).json({ message: "Delete failed" });
    } finally {
        client.release();
    }
};