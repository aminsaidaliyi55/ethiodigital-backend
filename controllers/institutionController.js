import pool from "../db.js";

// Helper to map levels to table names
const getTableName = (level) => {
    const tables = {
        'Region': 'regions',
        'Zone': 'zones',
        'Woreda': 'woredas',
        'Kebele': 'kebeles'
    };
    return tables[level] || 'regions';
};

// GET: Fetch hierarchy nodes
export const getSubStructures = async (req, res) => {
    const { level, search } = req.query;

    try {
        const table = getTableName(level);
        let queryText = `SELECT * FROM ${table}`;
        let params = [];

        if (search) {
            queryText += ` WHERE name ILIKE $1 OR admin_code ILIKE $1`;
            params.push(`%${search}%`);
        }

        queryText += " ORDER BY name ASC";
        const result = await pool.query(queryText, params);

        // Enrich rows with level for frontend badge logic
        const enrichedRows = result.rows.map(row => ({ ...row, level }));
        res.status(200).json(enrichedRows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// POST: Create a new node
export const createSubStructure = async (req, res) => {
    const {
        name, level, parent_id, admin_code, population,
        area_km2, north_lat, south_lat, east_lng, west_lng
    } = req.body;

    const table = getTableName(level);
    const parentColumn = level === 'Region' ? 'federal_id' :
        level === 'Zone' ? 'region_id' :
            level === 'Woreda' ? 'zone_id' : 'woreda_id';

    try {
        const query = `
            INSERT INTO ${table} (
                name, ${parentColumn}, admin_code, population,
                area_km2, north_lat, south_lat, east_lng, west_lng
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                RETURNING *`;

        const result = await pool.query(query, [
            name,
            parent_id || null,
            admin_code,
            population || 0,
            area_km2 || 0,
            north_lat,
            south_lat,
            east_lng,
            west_lng
        ]);

        res.status(201).json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// DELETE: Remove a node
export const deleteSubStructure = async (req, res) => {
    const { id } = req.params;
    const { level } = req.query;
    const table = getTableName(level);

    try {
        await pool.query(`DELETE FROM ${table} WHERE id = $1`, [id]);
        res.status(200).json({ message: "Node deleted successfully" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// PATCH: Upload document (Fixed export)
// backend/controllers/institutionController.js

export const uploadInstitutionDocument = async (req, res) => {
    const { id } = req.params;
    const { level } = req.body; // Ensure level is sent in the request body

    try {
        if (!req.file) {
            return res.status(400).json({ message: "No file provided" });
        }

        const table = getTableName(level);
        const filePath = req.file.path;

        // Perform the actual database update
        const query = `UPDATE ${table} SET document_path = $1 WHERE id = $2 RETURNING *`;
        const result = await pool.query(query, [filePath, id]);

        if (result.rowCount === 0) {
            return res.status(404).json({ message: "Record not found" });
        }

        res.status(200).json({
            message: "Document updated in database successfully",
            path: filePath,
            data: result.rows[0]
        });
    } catch (error) {
        console.error("DB Update Error:", error);
        res.status(500).json({ error: error.message });
    }
};

// Also ensure you have an 'updateSubStructure' function for general edits
export const updateSubStructure = async (req, res) => {
    const { id } = req.params;
    const { name, level, parent_id, admin_code, population, area_km2, north_lat, south_lat, east_lng, west_lng } = req.body;
    const table = getTableName(level);

    try {
        let query;
        let params;

        if (level === 'Region') {
            // Regions don't have a parent_id column usually
            query = `UPDATE ${table} SET name=$1, admin_code=$2, population=$3, area_km2=$4, north_lat=$5, south_lat=$6, east_lng=$7, west_lng=$8 WHERE id=$9 RETURNING *`;
            params = [name, admin_code, population || 0, area_km2 || 0, north_lat, south_lat, east_lng, west_lng, id];
        } else {
            const parentCol = level === 'Zone' ? 'region_id' : level === 'Woreda' ? 'zone_id' : 'woreda_id';
            query = `UPDATE ${table} SET name=$1, ${parentCol}=$2, admin_code=$3, population=$4, area_km2=$5, north_lat=$6, south_lat=$7, east_lng=$8, west_lng=$9 WHERE id=$10 RETURNING *`;
            params = [name, parent_id, admin_code, population || 0, area_km2 || 0, north_lat, south_lat, east_lng, west_lng, id];
        }

        const result = await pool.query(query, params);
        res.json(result.rows[0]);
    } catch (error) {
        console.error("DATABASE ERROR:", error.message);
        res.status(500).json({ error: error.message });
    }
};