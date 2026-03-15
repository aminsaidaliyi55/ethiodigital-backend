import pool from "../db.js";

/**
 * RBAC Middleware
 * Relies on req.user.roles being populated by verifyToken middleware.
 */
export const authorize = (requiredPermission) => {
    return async (req, res, next) => {
        try {
            // 1. Check if user exists on request (set by verifyToken)
            if (!req.user) {
                return res.status(401).json({ message: "Unauthorized: No token provided." });
            }

            const userRoles = req.user.roles;

            // 2. Validate roles existence
            if (!userRoles || (Array.isArray(userRoles) && userRoles.length === 0)) {
                return res.status(403).json({ message: "Access Denied: No roles assigned." });
            }

            // Normalize roles to uppercase
            const rolesArray = (Array.isArray(userRoles) ? userRoles : [userRoles])
                .map(role => role.toUpperCase());

            // 3. POWER ROLE BYPASS
            // These roles ignore specific permission checks and get full access
            const powerRoles = ['ADMIN', 'TECHNICAL MANAGER', 'PROJECT_MANAGER','SuperAdmin'];
            if (rolesArray.some(role => powerRoles.includes(role))) {
                return next();
            }

            // 4. DATABASE PERMISSION CHECK
            // Checks if any of the user's roles have the specific required permission
            const query = `
                SELECT COUNT(*)
                FROM role_permissions rp
                         JOIN roles r ON rp.role_id = r.id
                         JOIN permissions p ON rp.permission_id = p.id
                WHERE UPPER(r.name) = ANY($1)
                  AND p.name = $2
            `;

            const result = await pool.query(query, [rolesArray, requiredPermission]);

            if (parseInt(result.rows[0].count) === 0) {
                return res.status(403).json({
                    message: `Access Denied: Missing permission [${requiredPermission}]`,
                    required: requiredPermission,
                    userRoles: rolesArray
                });
            }

            next();
        } catch (err) {
            console.error("Authorization Error:", err);
            res.status(500).json({ message: "Internal Server Error" });
        }
    };
};