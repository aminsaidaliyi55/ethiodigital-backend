import pkg from "pg";
import dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

const { Pool } = pkg;

/**
 * Using connectionString is the best practice when using a DATABASE_URL.
 * It automatically parses the user, password, host, port, and database name.
 */
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    // Add SSL config if you eventually move to a production/cloud server
    ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false
});

// Test the connection immediately on startup
pool.query("SELECT NOW()", (err, res) => {
    if (err) {
        console.error("❌ Database connection failed:", err.message);
    } else {
        console.log("✅ Database connected successfully at:", res.rows[0].now);
    }
});

export default pool;