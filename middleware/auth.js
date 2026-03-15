import jwt from 'jsonwebtoken';

export const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ message: "Access Denied" });

    try {
        const secret = process.env.JWT_SECRET || "EthioDigital_2026_Secret_Key";
        const decoded = jwt.verify(token, secret);

        // This mapping is the most important part
        req.user = {
            ...decoded,
            id: decoded.userId, // Maps token's userId to id for controllers
            roles: decoded.roles || []
        };

        next();
    } catch (err) {
        return res.status(401).json({ message: "Invalid Token" });
    }
};