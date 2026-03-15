import pool from "../db.js";

/**
 * Builds a 3-level hierarchy: Organization -> Wing -> Division
 */
export const getOrgStructure = async (req, res) => {
    try {
        const query = `
            SELECT id, name, parent_id, type 
            FROM org_units 
            ORDER BY name ASC
        `;
        const result = await pool.query(query);
        const allUnits = result.rows;

        // 1. Filter Top Level: Organizations
        const organizations = allUnits.filter(u => u.type === 'ORGANIZATION');

        // 2. Map the nested structure
        const structuredData = organizations.map(org => {
            // Find Wings belonging to this Organization
            const wings = allUnits
                .filter(w => w.type === 'WING' && w.parent_id === org.id)
                .map(wing => {
                    // Find Divisions belonging to this Wing
                    const divisions = allUnits
                        .filter(d => d.type === 'DIVISION' && d.parent_id === wing.id)
                        .map(div => ({
                            id: `div-${div.id}`,
                            label: div.name,
                            link: `/org/division/${div.id}`,
                            type: 'DIVISION'
                        }));

                    return {
                        id: `wing-${wing.id}`,
                        label: wing.name,
                        type: 'WING',
                        submenu: divisions // Divisions are children of Wings
                    };
                });

            return {
                id: `org-${org.id}`,
                label: org.name,
                type: 'ORGANIZATION',
                submenu: wings // Wings are children of Organizations
            };
        });

        res.status(200).json(structuredData);
    } catch (err) {
        console.error("Org Structure Error:", err.message);
        res.status(500).json({ error: "Internal Server Error" });
    }
};