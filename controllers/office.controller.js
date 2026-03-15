import pool from "../db.js";

// Helper to map type to table name and parent column
const getTableInfo = (type) => {
    const map = {
        'Federal': { table: 'federals', parentCol: null },
        'Regional': { table: 'regions', parentCol: 'federal_id' },
        'Zone': { table: 'zones', parentCol: 'region_id' },
        'Woreda': { table: 'woredas', parentCol: 'zone_id' },
        'Kebele': { table: 'kebeles', parentCol: 'woreda_id' }
    };
    return map[type];
};

export const getOffices = async (req, res) => {
    try {
        const query = `
            SELECT id, name, 'Federal' as type, NULL as parent_id FROM federals
            UNION ALL
            SELECT id, name, 'Regional' as type, federal_id as parent_id FROM regions
            UNION ALL
            SELECT id, name, 'Zone' as type, region_id as parent_id FROM zones
            UNION ALL
            SELECT id, name, 'Woreda' as type, zone_id as parent_id FROM woredas
            UNION ALL
            SELECT id, name, 'Kebele' as type, woreda_id as parent_id FROM kebeles
        `;
        const { rows } = await pool.query(query);

        const buildTree = (nodes, parentId = null, parentType = null) => {
            const levelRelations = {
                'Federal': null, 'Regional': 'Federal', 'Zone': 'Regional', 'Woreda': 'Zone', 'Kebele': 'Woreda'
            };
            return nodes
                .filter(node => {
                    if (node.type === 'Federal') return parentId === null;
                    return node.parent_id === parentId && levelRelations[node.type] === parentType;
                })
                .map(node => ({
                    ...node,
                    manager: "Unassigned",
                    staff_count: 0,
                    children: buildTree(nodes, node.id, node.type)
                }));
        };

        res.status(200).json(buildTree(rows));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const createOffice = async (req, res) => {
    const { name, type, parent_id } = req.body;
    const info = getTableInfo(type);
    try {
        const query = info.parentCol
            ? `INSERT INTO ${info.table} (name, ${info.parentCol}) VALUES ($1, $2) RETURNING *`
            : `INSERT INTO ${info.table} (name) VALUES ($1) RETURNING *`;
        const values = info.parentCol ? [name, parent_id] : [name];
        const { rows } = await pool.query(query, values);
        res.status(201).json(rows[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const updateOffice = async (req, res) => {
    const { id } = req.params;
    const { name, type } = req.body;
    const info = getTableInfo(type);
    try {
        const { rows } = await pool.query(`UPDATE ${info.table} SET name = $1 WHERE id = $2 RETURNING *`, [name, id]);
        res.json(rows[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const deleteOffice = async (req, res) => {
    const { id } = req.params;
    const { type } = req.query; // Passed from frontend service
    const info = getTableInfo(type);
    try {
        await pool.query(`DELETE FROM ${info.table} WHERE id = $1`, [id]);
        res.json({ message: "Deleted successfully" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};