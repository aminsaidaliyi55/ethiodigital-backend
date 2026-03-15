import jwt from 'jsonwebtoken';

/**
 * Primary Authentication Middleware
 */
export const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({message: "Access Denied: No Token Provided"});

    try {
        const secret = process.env.JWT_SECRET || "EthioDigital_2026_Secret_Key";
        const decoded = jwt.verify(token, secret);

        // Standardize the user object so controllers don't break
        req.user = {
            ...decoded,
            id: decoded.id || decoded.userId,
            role: decoded.role?.toUpperCase(),
            roles: (decoded.roles || []).map(r => r.toUpperCase())
        };

        next();
    } catch (err) {
        return res.status(401).json({message: "Session expired or invalid token"});
    }
};

/**
 * Authorization middleware to check specific roles
 */
/**
 * Authorization middleware to check specific roles
 */
export const authorize = (allowedRoles = []) => {
    return (req, res, next) => {
        // Standardize the roles from the token (already uppercased in verifyToken)
        const userRole = req.user?.role;
        const userRoles = req.user?.roles || [];

        // Check if the user's primary role or any of their assigned roles are in the allowed list
        const hasAccess = allowedRoles.includes(userRole) ||
            allowedRoles.some(role => userRoles.includes(role));

        if (!hasAccess) {
            return res.status(403).json({
                message: "Access Denied: The current role lacks authority for this endpoint."
            });
        }
        next();
    };
};

// --- FIX FOR SYNTAX ERROR ---
// This allows "import auth from './authMiddleware.js'" to work
export default verifyToken;