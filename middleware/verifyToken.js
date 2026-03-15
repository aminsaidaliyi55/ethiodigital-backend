import jwt from "jsonwebtoken";

export const verifyToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "No token provided" });
    }

    const token = authHeader.split(" ")[1];

    try {
        const secret = process.env.JWT_SECRET || "process.env.JWT_SECRET";
        const decoded = jwt.verify(token, secret);
        req.user = decoded; // This creates req.user.userId for your controller
        next();
    } catch (err) {
        return res.status(403).json({ message: "Invalid or expired token" });
    }
};