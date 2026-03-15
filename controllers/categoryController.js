import pool from '../db.js';


export const getCategories = async (req, res) => {
    try {
        // Double check if your table name is 'categories' or 'public.categories'
        const result = await pool.query("SELECT id, name FROM public.categories ORDER BY name ASC");
        res.status(200).json(result.rows);
    } catch (error) {
        console.error("CATEGORY FETCH ERROR:", error.message);
        res.status(500).json({ message: "Database error fetching categories" });
    }
};
export const createCategory = async (req, res) => {
    const { name, color } = req.body;
    try {
        const result = await pool.query(
            'INSERT INTO categories (name, color) VALUES ($1, $2) RETURNING *',
            [name, color]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        const msg = err.code === '23505' ? "Category already deployed" : err.message;
        res.status(400).json({ error: msg });
    }
};

export const updateCategory = async (req, res) => {
    const { id } = req.params;
    const { name, color } = req.body;
    try {
        const result = await pool.query(
            'UPDATE categories SET name = $1, color = $2 WHERE id = $3 RETURNING *',
            [name, color, id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: "Modification failed" });
    }
};

export const deleteCategory = async (req, res) => {
    const { id } = req.params;
    try {
        // Projects using this category will automatically have category_id set to NULL
        await pool.query('DELETE FROM categories WHERE id = $1', [id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "System removal failed" });
    }
};