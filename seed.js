const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function seed() {
    try {
        console.log("🌱 Starting database seed...");

        // ======= 1. Create Roles =======
        const roles = ['PROJECT_MANAGER', 'DEVELOPER'];
        for (const role of roles) {
            await pool.query(
                `INSERT INTO roles (name) VALUES ($1) ON CONFLICT (name) DO NOTHING`,
                [role]
            );
        }
        console.log("Roles seeded ✅");

        // ======= 2. Create Permissions =======
        const permissions = ['CREATE_PROJECT', 'VIEW_PROJECT', 'UPDATE_WEIGHTS', 'MANAGE_TASKS', 'COMPLETE_TASKS'];
        for (const perm of permissions) {
            await pool.query(
                `INSERT INTO permissions (name) VALUES ($1) ON CONFLICT (name) DO NOTHING`,
                [perm]
            );
        }
        console.log("Permissions seeded ✅");

        // ======= 3. Map Permissions to Roles =======
        // PROJECT_MANAGER gets all permissions
        for (const perm of permissions) {
            await pool.query(
                `INSERT INTO role_permissions (role_id, permission_id)
         SELECT r.id, p.id FROM roles r, permissions p
         WHERE r.name='PROJECT_MANAGER' AND p.name=$1
         ON CONFLICT DO NOTHING`,
                [perm]
            );
        }

        // DEVELOPER gets only VIEW_PROJECT & COMPLETE_TASKS
        const devPerms = ['VIEW_PROJECT', 'COMPLETE_TASKS'];
        for (const perm of devPerms) {
            await pool.query(
                `INSERT INTO role_permissions (role_id, permission_id)
         SELECT r.id, p.id FROM roles r, permissions p
         WHERE r.name='DEVELOPER' AND p.name=$1
         ON CONFLICT DO NOTHING`,
                [perm]
            );
        }
        console.log("Role-Permissions mapped ✅");

        // ======= 4. Create Users =======
        const hashedPassword = await bcrypt.hash('password123', 10);

        const users = [
            { email: 'manager@pms.com', name: 'Sarah Manager', role: 'PROJECT_MANAGER' },
            { email: 'dev@pms.com', name: 'John Developer', role: 'DEVELOPER' }
        ];

        for (const user of users) {
            const res = await pool.query(
                `INSERT INTO users (email, name, password)
         VALUES ($1, $2, $3)
         ON CONFLICT (email) DO NOTHING
         RETURNING id`,
                [user.email, user.name, hashedPassword]
            );

            const userId = res.rows[0]?.id;
            if (userId) {
                // assign role
                await pool.query(
                    `INSERT INTO user_roles (user_id, role_id)
           SELECT $1, id FROM roles WHERE name=$2
           ON CONFLICT DO NOTHING`,
                    [userId, user.role]
                );
            }
        }
        console.log("Users seeded ✅");

        // ======= 5. Create Sample Project =======
        const projectRes = await pool.query(
            `INSERT INTO projects (title, description, owner_id)
       SELECT 'Website Revamp', 'Revamp the company website', id FROM users WHERE email='manager@pms.com'
       RETURNING id`
        );
        const projectId = projectRes.rows[0].id;

        // ======= 6. Create Sample Activity =======
        const activityRes = await pool.query(
            `INSERT INTO activities (description, weight, project_id, user_id)
       SELECT 'Design Mockups', 10, $1, id FROM users WHERE email='manager@pms.com'
       RETURNING id`,
            [projectId]
        );
        const activityId = activityRes.rows[0].id;

        // ======= 7. Create Sample Task =======
        await pool.query(
            `INSERT INTO tasks (title, project_id, activity_id, assigned_to, weight)
       SELECT 'Create homepage mockup', $1, $2, id, 5 FROM users WHERE email='dev@pms.com'`,
            [projectId, activityId]
        );

        console.log("Projects, Activities, Tasks seeded ✅");

        console.log("🌟 Database seeding completed successfully!");
    } catch (err) {
        console.error("❌ Seed failed:", err);
    } finally {
        await pool.end();
    }
}

seed();
