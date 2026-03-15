const express = require('express');
const router = express.Router();
const pool = require('../db');

// 1. Get Children of a Specific Unit (e.g., Get Woredas of a Zone)
// Used by: getSubStructures(parentId)
router.get('/institutions/:parentId/sub-structures', async (req, res) => {
    try {
        const { parentId } = req.params;
        const { search } = req.query;

        let query = 'SELECT * FROM administrative_units WHERE parent_id = $1';
        let values = [parentId];

        if (search) {
            query += ' AND (name ILIKE $2 OR unit_id ILIKE $2)';
            values.push(`%${search}%`);
        }

        query += ' ORDER BY name ASC';

        const result = await pool.query(query, values);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 2. Get Top-Level (Federal) Units
router.get('/institutions/federal/all', async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM administrative_units WHERE level = 'Federal'"
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 3. Create any level (Kebele, Woreda, etc.)
// Used by: createSubStructure(payload)
router.post('/sub-structures', async (req, res) => {
    const { name, level, parentId, headName, staffCount, unitId } = req.body;
    try {
        const query = `
            INSERT INTO administrative_units (name, level, parent_id, head_name, staff_count, unit_id)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *
        `;
        const values = [name, level, parentId, headName, staffCount, unitId];
        const result = await pool.query(query, values);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});