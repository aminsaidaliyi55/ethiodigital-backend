import pool from "../db.js";

const roleMiddleware = (allowedRoles = []) => {
    return async (req, res, next) => {
        try {
            const userId = req.user?.id;
            if (!userId) return res.status(401).json({ error: "Unauthorized" });

            // 1. Get roles (Normalize into a reliable array)
            let userRoles = req.user?.roles;

            if (!userRoles || userRoles.length === 0) {
                const result = await pool.query(
                    `SELECT r.name FROM user_roles ur
                                            JOIN roles r ON ur.role_id = r.id
                     WHERE ur.user_id = $1`,
                    [userId]
                );
                userRoles = result.rows.map((r) => r.name);
            }

            // 2. Normalize for Comparison
            const normalizedUserRoles = userRoles.map(r => r.toUpperCase().trim());
            const normalizedAllowedRoles = allowedRoles.map(r => r.toUpperCase().trim());

            // 3. POWER ROLE BYPASS (Based on your screenshot)
            // These three roles bypass granular checks and get full access
            const powerRoles = ['ADMIN', 'TECHNICAL MANAGER', 'PROJECT_MANAGER','DEVELOPER','SuperAdmin'];

            const isPowerUser = normalizedUserRoles.some(role => powerRoles.includes(role));

            // 4. Role Validation
            const hasSpecificRole = normalizedAllowedRoles.some(role =>
                normalizedUserRoles.includes(role)
            );

            if (isPowerUser || hasSpecificRole) {
                return next();
            }

            // 5. Access Denied
            return res.status(403).json({
                error: "Access denied: Insufficient role permissions",
                required: allowedRoles,
                current: userRoles
            });

        } catch (err) {
            console.error("Role Middleware Error:", err);
            res.status(500).json({ error: "Internal server error" });
        }
    };
};

export default roleMiddleware;