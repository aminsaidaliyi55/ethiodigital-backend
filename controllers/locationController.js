import pool from "../db.js";

export const getFederals = async (req, res) => {
    try {
        const { rows } = await pool.query("SELECT id, name FROM federals ORDER BY name ASC");
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const getRegions = async (req, res) => {
    const { federal_id } = req.query;
    try {
        const { rows } = await pool.query(
            "SELECT id, name FROM regions WHERE federal_id = $1 ORDER BY name ASC",
            [federal_id]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const getZones = async (req, res) => {
    const { region_id } = req.query;
    try {
        const { rows } = await pool.query(
            "SELECT id, name FROM zones WHERE region_id = $1 ORDER BY name ASC",
            [region_id]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const getWoredas = async (req, res) => {
    const { zone_id } = req.query;
    try {
        const { rows } = await pool.query(
            "SELECT id, name FROM woredas WHERE zone_id = $1 ORDER BY name ASC",
            [zone_id]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const getKebeles = async (req, res) => {
    const { woreda_id } = req.query;
    try {
        const { rows } = await pool.query(
            "SELECT id, name FROM kebeles WHERE woreda_id = $1 ORDER BY name ASC",
            [woreda_id]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};