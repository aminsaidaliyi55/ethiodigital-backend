-- Users Table
CREATE TABLE users (
                       id SERIAL PRIMARY KEY,
                       name VARCHAR(100),
                       email VARCHAR(100) UNIQUE NOT NULL,
                       password VARCHAR(255) NOT NULL,
                       created_at TIMESTAMP DEFAULT NOW()
);

-- Roles Table
CREATE TABLE roles (
                       id SERIAL PRIMARY KEY,
                       name VARCHAR(50) UNIQUE NOT NULL
);

-- Permissions Table
CREATE TABLE permissions (
                             id SERIAL PRIMARY KEY,
                             name VARCHAR(50) UNIQUE NOT NULL
);

-- UserRoles Table (Many-to-Many)
CREATE TABLE user_roles (
                            user_id INT REFERENCES users(id) ON DELETE CASCADE,
                            role_id INT REFERENCES roles(id) ON DELETE CASCADE,
                            PRIMARY KEY (user_id, role_id)
);

-- RolePermissions Table (Many-to-Many)
CREATE TABLE role_permissions (
                                  role_id INT REFERENCES roles(id) ON DELETE CASCADE,
                                  permission_id INT REFERENCES permissions(id) ON DELETE CASCADE,
                                  PRIMARY KEY (role_id, permission_id)
);

-- Projects Table
CREATE TABLE projects (
                          id SERIAL PRIMARY KEY,
                          title VARCHAR(100) NOT NULL,
                          description TEXT,
                          status VARCHAR(50) DEFAULT 'active',
                          owner_id INT REFERENCES users(id),
                          created_at TIMESTAMP DEFAULT NOW()
);

-- Activities Table
CREATE TABLE activities (
                            id SERIAL PRIMARY KEY,
                            description TEXT NOT NULL,
                            weight INT DEFAULT 0,
                            project_id INT REFERENCES projects(id),
                            user_id INT REFERENCES users(id),
                            created_at TIMESTAMP DEFAULT NOW()
);

-- Tasks Table
CREATE TABLE tasks (
                       id SERIAL PRIMARY KEY,
                       title VARCHAR(100) NOT NULL,
                       status VARCHAR(50) DEFAULT 'pending',
                       due_date TIMESTAMP,
                       weight INT DEFAULT 0,
                       project_id INT REFERENCES projects(id),
                       activity_id INT,
                       assigned_to INT REFERENCES users(id),
                       created_at TIMESTAMP DEFAULT NOW()
);

-- Audit Logs Table (Professional feature)
CREATE TABLE audit_logs (
                            id SERIAL PRIMARY KEY,
                            user_id INT REFERENCES users(id),
                            action TEXT NOT NULL,
                            entity VARCHAR(50),
                            entity_id INT,
                            created_at TIMESTAMP DEFAULT NOW()
);
