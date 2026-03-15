import pool from "../db.js";

export const getDocuments = async (req, res) => {
    try {
        // Simple query first to test connection
        const query = 'SELECT * FROM documents ORDER BY created_at DESC';
        const result = await pool.query(query);

        res.status(200).json({
            success: true,
            data: result.rows
        });
    } catch (error) {
        // CHECK YOUR NODE TERMINAL FOR THIS LOG:
        console.error("CRITICAL DATABASE ERROR:", error.message);

        res.status(500).json({
            success: false,
            message: "Database error",
            details: error.message
        });
    }
};
import pool from "../db.js";

export const getDocuments = async (req, res) => {
    try {
        // Simple query first to test connection
        const query = 'SELECT * FROM documents ORDER BY created_at DESC';
        const result = await pool.query(query);

        res.status(200).json({
            success: true,
            data: result.rows
        });
    } catch (error) {
        // CHECK YOUR NODE TERMINAL FOR THIS LOG:
        console.error("CRITICAL DATABASE ERROR:", error.message);

        res.status(500).json({
            success: false,
            message: "Database error",
            details: error.message
        });
    }
};