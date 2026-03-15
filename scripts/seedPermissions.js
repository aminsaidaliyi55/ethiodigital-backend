import pool from "../db.js"; // Ensure this path is correct for your project

const ACTIONS = [
    'CREATE', 'UPDATE', 'VIEW', 'DELETE', 'APPROVE', 'ASSIGN', 'ENABLE/DISABLE', 'PRINT/EXPORT'
];

const CATEGORIES = [
    { label: 'Analytics Dashboard', id: 'DASHBOARD' },
    { label: 'Digital Archive', id: 'DOCUMENTS' },
    { label: 'Federal Level', id: 'HIERARCHY_FEDERAL' },
    { label: 'Regional States', id: 'HIERARCHY_REGIONS' },
    { label: 'Zones & Cities', id: 'HIERARCHY_ZONES' },
    { label: 'Woredas', id: 'HIERARCHY_WOREDAS' },
    { label: 'Kebeles', id: 'HIERARCHY_KEBELES' },
    { label: 'Staff Accounts', id: 'USERS' },
    { label: 'Access Control', id: 'ROLES' },
    { label: 'Departmental Map', id: 'ORG_STRUCTURE' },
    { label: 'Active Shop List', id: 'SHOPS' },
    { label: 'Trade Licenses', id: 'LICENSING' },
    { label: 'Strategic Stock', id: 'STOCK' },
    { label: 'Price Monitoring', id: 'PRICES' },
    { label: 'Site Inspections', id: 'AUDIT' },
    { label: 'Violation Records', id: 'VIOLATIONS' }
];

const DEFAULT_ROLES = [
    'SUPERADMIN',
    'ADMIN',
    'FEDERALADMIN',
    'REGIONALADMIN',
    'ZONEADMIN',
    'WOREDAADMIN',
    'KEBELEADMIN',
    'AUDITOR',
    'SHOPOWNER',
    'CLIENT'
];

async function seedSovereignAuthority() {
    const client = await pool.connect();
    try {
        console.log("--- Initializing Global Authority Matrix Seeding ---");
        await client.query("BEGIN");

        // 1. Generate Permission Strings
        const permissionStrings = [];
        CATEGORIES.forEach(cat => {
            ACTIONS.forEach(act => {
                const sanitizedAction = act.toUpperCase().replace(/[\/\s-]/g, '_');
                permissionStrings.push(`${cat.id}_${sanitizedAction}`);
            });
        });

        // 2. Insert Permissions (Skip if exists)
        console.log(`Synchronizing ${permissionStrings.length} functional capabilities...`);
        await client.query(`
            INSERT INTO permissions (name)
            SELECT unnest($1::text[])
                ON CONFLICT (name) DO NOTHING
        `, [permissionStrings]);

        // 3. Sync Roles and Permissions
        console.log("Establishing and Cleaning Role Registry...");
        for (const roleName of DEFAULT_ROLES) {
            // Ensure Role exists and get ID
            const roleRes = await client.query(`
                INSERT INTO roles (name)
                VALUES ($1)
                    ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
                                              RETURNING id
            `, [roleName]);

            const roleId = roleRes.rows[0].id;

            // REMOVE DUPLICATES: Clear all existing permissions for this specific role
            // before re-inserting to ensure no duplicate or stale grants.
            await client.query(`DELETE FROM role_has_permissions WHERE role_id = $1`, [roleId]);

            // 4. Logic-Based Permission Insertion
            if (['SUPERADMIN', 'ADMIN', 'FEDERALADMIN'].includes(roleName)) {
                console.log(`Granting Full Sovereignty: ${roleName}`);
                await client.query(`
                    INSERT INTO role_has_permissions (role_id, permission_id)
                    SELECT $1, id FROM permissions
                `, [roleId]);

            } else if (roleName === 'AUDITOR') {
                console.log(`Granting Read-Only Audit Access: ${roleName}`);
                await client.query(`
                    INSERT INTO role_has_permissions (role_id, permission_id)
                    SELECT $1, id FROM permissions
                    WHERE name LIKE '%_VIEW' OR name LIKE '%_PRINT_EXPORT'
                `, [roleId]);

            } else {
                console.log(`Granting Basic View Access: ${roleName}`);
                await client.query(`
                    INSERT INTO role_has_permissions (role_id, permission_id)
                    SELECT $1, id FROM permissions WHERE name LIKE '%_VIEW'
                `, [roleId]);
            }
        }

        await client.query("COMMIT");
        console.log("--- Global Seeding Complete: No Duplicates, Matrix Synchronized ---");
    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Seeding Failed:", err.message);
    } finally {
        client.release();
        process.exit();
    }
}

seedSovereignAuthority();