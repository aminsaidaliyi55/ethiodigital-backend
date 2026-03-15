import pool from "../db.js";

// ---------------- 1. FETCH HIERARCHY TREE (Optimized) ----------------
export const getOrgStructure = async (req, res) => {
    try {
        // Optimized: Use a single query with LEFT JOINs to reduce connection overhead
        const result = await pool.query(`
            SELECT 
                o.id as org_id, o.name as org_name,
                w.id as wing_id, w.name as wing_name,
                d.id as div_id, d.name as div_name,
                u.id as unit_id, u.name as unit_name
            FROM organizations o
            LEFT JOIN wings w ON o.id = w.organization_id
            LEFT JOIN divisions d ON w.id = d.wing_id
            LEFT JOIN units u ON d.id = u.division_id
            ORDER BY o.name, w.name, d.name, u.name
        `);

        // Efficiently build the nested tree structure from the flat result
        const orgMap = new Map();

        result.rows.forEach(row => {
            if (!orgMap.has(row.org_id)) {
                orgMap.set(row.org_id, {
                    id: `org-${row.org_id}`,
                    realId: row.org_id,
                    label: row.org_name,
                    type: 'ORGANIZATION',
                    submenu: new Map()
                });
            }

            const org = orgMap.get(row.org_id);
            if (row.wing_id) {
                if (!org.submenu.has(row.wing_id)) {
                    org.submenu.set(row.wing_id, {
                        id: `wing-${row.wing_id}`,
                        realId: row.wing_id,
                        label: row.wing_name,
                        type: 'WING',
                        submenu: new Map()
                    });
                }

                const wing = org.submenu.get(row.wing_id);
                if (row.div_id) {
                    if (!wing.submenu.has(row.div_id)) {
                        wing.submenu.set(row.div_id, {
                            id: `div-${row.div_id}`,
                            realId: row.div_id,
                            label: row.div_name,
                            type: 'DIVISION',
                            submenu: new Map()
                        });
                    }

                    const div = wing.submenu.get(row.div_id);
                    if (row.unit_id) {
                        div.submenu.set(row.unit_id, {
                            id: `unit-${row.unit_id}`,
                            realId: row.unit_id,
                            label: row.unit_name,
                            type: 'UNIT'
                        });
                    }
                }
            }
        });

        // Convert Maps back to Arrays for JSON response
        const finalTree = Array.from(orgMap.values()).map(org => ({
            ...org,
            submenu: Array.from(org.submenu.values()).map(wing => ({
                ...wing,
                submenu: Array.from(wing.submenu.values()).map(div => ({
                    ...div,
                    submenu: Array.from(div.submenu.values())
                }))
            }))
        }));

        res.json(finalTree);
    } catch (err) {
        console.error("Tree sync error:", err);
        res.status(500).json({ error: "Tree sync failed" });
    }
};

// ---------------- 2. GET UNIT DETAILS ----------------
export const getUnitDetails = async (req, res) => {
    const { id } = req.params;
    const { type } = req.query;

    const tableMap = { ORGANIZATION: 'organizations', WING: 'wings', DIVISION: 'divisions', UNIT: 'units' };
    const parentMap = { WING: 'organizations', DIVISION: 'wings', UNIT: 'divisions' };
    const parentCol = { WING: 'organization_id', DIVISION: 'wing_id', UNIT: 'division_id' };

    const table = tableMap[type?.toUpperCase()];
    if (!table) return res.status(400).json({ error: "Invalid unit type" });

    try {
        const pTable = parentMap[type?.toUpperCase()];
        const pCol = parentCol[type?.toUpperCase()];

        let query = `SELECT * FROM ${table} WHERE id = $1`;
        if (pTable) {
            query = `SELECT t.*, p.name as parent_name FROM ${table} t
                     LEFT JOIN ${pTable} p ON t.${pCol} = p.id WHERE t.id = $1`;
        }

        const result = await pool.query(query, [id]);
        res.json(result.rows[0] || {});
    } catch (err) {
        res.status(500).json({ error: "Fetch error" });
    }
};

// ---------------- 3. REGISTER SUB-UNIT ----------------
export const registerOrgUnit = async (req, res) => {
    const { name, type, parent_id } = req.body;
    const tableMap = {
        WING: { table: 'wings', col: 'organization_id' },
        DIVISION: { table: 'divisions', col: 'wing_id' },
        UNIT: { table: 'units', col: 'division_id' }
    };

    try {
        const target = tableMap[type?.toUpperCase()];
        if (!target) return res.status(400).json({ error: "Cannot create that unit type here" });

        const result = await pool.query(
            `INSERT INTO ${target.table} (name, ${target.col}) VALUES ($1, $2) RETURNING *`,
            [name, parent_id]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: "Registration failed" });
    }
};

// ---------------- 4. UPDATE UNIT NAME ----------------
export const updateOrgUnit = async (req, res) => {
    const { id } = req.params;
    const { name, type } = req.body;
    const tableMap = { ORGANIZATION: 'organizations', WING: 'wings', DIVISION: 'divisions', UNIT: 'units' };

    try {
        const table = tableMap[type?.toUpperCase()];
        const result = await pool.query(`UPDATE ${table} SET name = $1 WHERE id = $2 RETURNING *`, [name, id]);
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: "Update failed" });
    }
};

// ---------------- 5. DELETE UNIT ----------------
export const deleteOrgUnit = async (req, res) => {
    const { id } = req.params;
    const { type } = req.query;
    const tableMap = { ORGANIZATION: 'organizations', WING: 'wings', DIVISION: 'divisions', UNIT: 'units' };

    try {
        const table = tableMap[type?.toUpperCase()];
        await pool.query(`DELETE FROM ${table} WHERE id = $1`, [id]);
        res.json({ message: "Deleted" });
    } catch (err) {
        res.status(500).json({ error: "Delete failed. Ensure unit is empty." });
    }
};

// ---------------- 6. FETCH PERSONNEL ----------------
export const getUnitPersonnel = async (req, res) => {
    const { id } = req.params;
    const { type } = req.query;
    const columnMap = { ORGANIZATION: 'organization_id', WING: 'wing_id', DIVISION: 'division_id', UNIT: 'unit_id' };
    const targetColumn = columnMap[type?.toUpperCase()];

    try {
        if (!targetColumn) return res.status(400).json({ error: "Invalid type" });
        const query = `
            SELECT u.id, u.name, u.email, r.name as role_name
            FROM users u
            LEFT JOIN user_roles ur ON u.id = ur.user_id
            LEFT JOIN roles r ON ur.role_id = r.id
            WHERE u.${targetColumn} = $1
            ORDER BY
                CASE
                    WHEN r.name LIKE '%DIRECTOR%' THEN 1
                    WHEN r.name LIKE '%DEPUTY%' THEN 2
                    ELSE 3
                END, u.name ASC`;
        const result = await pool.query(query, [id]);
        res.json(result.rows || []);
    } catch (err) {
        res.status(500).json({ error: "Personnel fetch error" });
    }
};

// ---------------- 7. LEADERSHIP APPOINTMENT ----------------
export const assignLeadership = async (req, res) => {
    const user_id = parseInt(req.body.user_id);
    const unit_id = parseInt(req.body.unit_id);
    const role_id = parseInt(req.body.role_id);
    const type = req.body.type;

    const columnMap = { ORGANIZATION: 'organization_id', WING: 'wing_id', DIVISION: 'division_id', UNIT: 'unit_id' };
    const targetColumn = columnMap[type?.toUpperCase()];

    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        await client.query(`UPDATE users SET ${targetColumn} = $1 WHERE id = $2`, [unit_id, user_id]);
        await client.query(`
            INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)
            ON CONFLICT (user_id) DO UPDATE SET role_id = EXCLUDED.role_id
        `, [user_id, role_id]);
        await client.query("COMMIT");
        res.json({ message: "Appointment successful" });
    } catch (err) {
        await client.query("ROLLBACK");
        res.status(500).json({ error: err.message });
    } finally {
        client.release(); // Crucial: Release connection back to pool
    }
};

// ---------------- 8. UNASSIGN PERSONNEL ----------------
export const unassignPersonnel = async (req, res) => {
    const { user_id } = req.body;
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        await client.query(`
            UPDATE users
            SET organization_id = NULL, wing_id = NULL, division_id = NULL, unit_id = NULL
            WHERE id = $1
        `, [user_id]);

        await client.query(`
            UPDATE user_roles SET role_id = (SELECT id FROM roles WHERE name = 'DEVELOPER' LIMIT 1)
            WHERE user_id = $1
        `, [user_id]);

        await client.query("COMMIT");
        res.json({ message: "Unassigned successfully" });
    } catch (err) {
        await client.query("ROLLBACK");
        res.status(500).json({ error: "Unassignment failed" });
    } finally {
        client.release(); // Crucial: Release connection back to pool
    }
};