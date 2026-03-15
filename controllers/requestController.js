import pool from "../db.js";



export const getAllRequests = async (req, res) => {
    try {
        // We JOIN with users to get the actual name of the client
        const query = `
            SELECT 
                pr.*, 
                u.name as client_name 
            FROM project_requests pr
            LEFT JOIN users u ON pr.client_id = u.id
            ORDER BY pr.created_at DESC
        `;
        const result = await pool.query(query);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error("GET ALL REQUESTS ERROR:", error.message);
        res.status(500).json({ error: error.message });
    }
};

// @desc    Get requests for logged in client
export const getMyRequests = async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM project_requests WHERE client_id = $1 ORDER BY created_at DESC",
            [req.user.id]
        );
        res.status(200).json(result.rows);
    } catch (err) {
        console.error("GET MY REQUESTS ERROR:", err.message);
        res.status(500).json({ error: err.message });
    }
};

// @desc    Create new request
export const createRequest = async (req, res) => {
    const { title, description } = req.body;
    try {
        const result = await pool.query(
            "INSERT INTO project_requests (title, description, client_id) VALUES ($1, $2, $3) RETURNING *",
            [title, description, req.user.id]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error("CREATE REQUEST ERROR:", err.message);
        res.status(500).json({ error: err.message });
    }
};

// @desc    Update request details
export const updateRequest = async (req, res) => {
    const { id } = req.params;
    const { title, description } = req.body;
    try {
        const result = await pool.query(
            "UPDATE project_requests SET title = $1, description = $2 WHERE id = $3 RETURNING *",
            [title, description, id]
        );
        if (result.rowCount === 0) return res.status(404).json({ error: "Not found" });
        res.status(200).json(result.rows[0]);
    } catch (err) {
        console.error("UPDATE REQUEST ERROR:", err.message);
        res.status(500).json({ error: err.message });
    }
};

// @desc    Delete request (Cascades to project due to DB foreign key)
export const deleteRequest = async (req, res) => {
    const { id } = req.params;
    try {
        // ON DELETE CASCADE in the DB handles the linked projects automatically
        const result = await pool.query("DELETE FROM project_requests WHERE id = $1", [id]);

        if (result.rowCount === 0) return res.status(404).json({ error: "Request not found" });
        res.status(200).json({ message: "Request and associated project deleted" });
    } catch (err) {
        console.error("DELETE REQUEST ERROR:", err.message);
        res.status(500).json({ error: err.message });
    }
};

// @desc    Update status and link request to project
export const updateRequestStatus = async (req, res) => {
    const { id } = req.params;
    const { status, manager_id, technical_manager_id, budget, end_date } = req.body;

    const client = await pool.connect(); // Acquire manual connection for Transaction

    try {
        await client.query('BEGIN');

        const updateResult = await client.query(
            "UPDATE project_requests SET status = $1 WHERE id = $2 RETURNING *",
            [status, id]
        );

        if (status === 'APPROVED' && updateResult.rowCount > 0) {
            const reqData = updateResult.rows[0];
            const m_id = manager_id ? parseInt(manager_id) : null;
            const t_id = technical_manager_id ? parseInt(technical_manager_id) : null;
            const b_val = budget ? parseFloat(budget) : 0;
            const d_val = (end_date && end_date !== "") ? end_date : null;

            await client.query(
                `INSERT INTO projects (title, description, owner_id, manager_id, technical_manager_id, budget, deadline, status, request_id)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
                [reqData.title, reqData.description, reqData.client_id, m_id, t_id, b_val, d_val, 'PLANNING', id]
            );
        }

        await client.query('COMMIT');
        res.status(200).json({ status });
    } catch (err) {
        await client.query('ROLLBACK');
        console.error("STATUS UPDATE TRANSACTION ERROR:", err.message);
        res.status(500).json({ error: err.message });
    } finally {
        client.release(); // CRITICAL: Release the connection back to the pool
    }
};