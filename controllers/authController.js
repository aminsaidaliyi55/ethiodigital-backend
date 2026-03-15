import pool from "../db.js";
import jwt from "jsonwebtoken";
import {
    generateRegistrationOptions,
    verifyRegistrationResponse,
    generateAuthenticationOptions,
    verifyAuthenticationResponse
} from '@simplewebauthn/server';

const getSecret = () => process.env.JWT_SECRET || "EthioDigital_2026_Secret_Key";
const RP_ID = "localhost";
const ORIGIN = `http://${RP_ID}:3000`;

/**
 * Helper: Fetches role from junction table and formats user data.
 */
const formatUserResponse = async (user) => {
    try {
        const roleResult = await pool.query(
            `SELECT r.name
             FROM roles r
             JOIN user_roles ur ON r.id = ur.role_id
             WHERE ur.user_id = $1`,
            [user.id]
        );

        const roleName = (roleResult.rows[0]?.name || "MEMBER").toUpperCase();

        return {
            id: user.id,
            name: user.name,
            phone_number: user.phone_number,
            role: roleName,
            levels: {
                federal_id: user.federal_id,
                region_id: user.region_id,
                zone_id: user.zone_id,
                woreda_id: user.woreda_id,
                kebele_id: user.kebele_id
            }
        };
    } catch (err) {
        console.error("Format User Error:", err.message);
        return { id: user.id, name: user.name, role: "MEMBER" };
    }
};

// ================= STANDARD LOGIN =================
export const login = async (req, res) => {
    const { phone_number, password } = req.body;

    if (!phone_number || !password) {
        return res.status(400).json({ message: "Phone number and password are required" });
    }

    try {
        const result = await pool.query("SELECT * FROM users WHERE phone_number = $1", [phone_number]);

        if (result.rows.length === 0) {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        const user = result.rows[0];
        if (password !== user.password) {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        const userResponse = await formatUserResponse(user);
        const token = jwt.sign(
            { userId: user.id, phone_number: user.phone_number, role: userResponse.role },
            getSecret(),
            { expiresIn: "7d" }
        );

        return res.json({ token, user: { ...userResponse, token } });
    } catch (err) {
        console.error("Login Error:", err.message);
        return res.status(500).json({ message: "Server error" });
    }
};

// ================= BIOMETRIC REGISTRATION =================

export const getRegistrationOptions = async (req, res) => {
    try {
        const userResult = await pool.query("SELECT * FROM users WHERE id = $1", [req.user.userId]);
        const user = userResult.rows[0];

        const options = await generateRegistrationOptions({
            rpName: 'EDT MCS Ethiopia',
            rpID: RP_ID,
            userID: user.id,
            userName: user.phone_number,
            attestationType: 'none',
            authenticatorSelection: {
                residentKey: 'preferred',
                userVerification: 'preferred',
                authenticatorAttachment: 'platform',
            },
        });

        await pool.query("UPDATE users SET current_challenge = $1 WHERE id = $2", [options.challenge, user.id]);
        res.json(options);
    } catch (err) {
        res.status(500).json({ message: "Failed to generate options" });
    }
};

export const verifyRegistration = async (req, res) => {
    const { body } = req;
    const userId = req.user.userId;

    try {
        const userResult = await pool.query("SELECT current_challenge FROM users WHERE id = $1", [userId]);
        const expectedChallenge = userResult.rows[0].current_challenge;

        const verification = await verifyRegistrationResponse({
            response: body,
            expectedChallenge,
            expectedOrigin: ORIGIN,
            expectedRPID: RP_ID,
        });

        if (verification.verified) {
            const { registrationInfo } = verification;
            await pool.query(
                `INSERT INTO user_credentials (user_id, credential_id, public_key, counter) 
                 VALUES ($1, $2, $3, $4)`,
                [userId, registrationInfo.credentialID, Buffer.from(registrationInfo.credentialPublicKey), registrationInfo.counter]
            );
            res.json({ success: true });
        }
    } catch (err) {
        res.status(400).json({ message: "Registration verification failed" });
    }
};

// ================= BIOMETRIC LOGIN =================

export const getLoginOptions = async (req, res) => {
    const { phone_number } = req.body;
    try {
        const userResult = await pool.query("SELECT id FROM users WHERE phone_number = $1", [phone_number]);
        if (userResult.rows.length === 0) return res.status(404).json({ message: "User not found" });

        const userId = userResult.rows[0].id;
        const credentials = await pool.query("SELECT credential_id FROM user_credentials WHERE user_id = $1", [userId]);

        const options = await generateAuthenticationOptions({
            rpID: RP_ID,
            allowCredentials: credentials.rows.map(c => ({
                id: c.credential_id,
                type: 'public-key',
                transports: ['internal'],
            })),
            userVerification: 'preferred',
        });

        await pool.query("UPDATE users SET current_challenge = $1 WHERE id = $2", [options.challenge, userId]);
        res.json(options);
    } catch (err) {
        res.status(500).json({ message: "Error generating login options" });
    }
};

export const verifyBiometricLogin = async (req, res) => {
    const { body, phone_number } = req.body;

    try {
        const userResult = await pool.query("SELECT * FROM users WHERE phone_number = $1", [phone_number]);
        const user = userResult.rows[0];

        const credentialResult = await pool.query(
            "SELECT * FROM user_credentials WHERE credential_id = $1 AND user_id = $2",
            [body.id, user.id]
        );
        const dbCred = credentialResult.rows[0];

        const verification = await verifyAuthenticationResponse({
            response: body,
            expectedChallenge: user.current_challenge,
            expectedOrigin: ORIGIN,
            expectedRPID: RP_ID,
            authenticator: {
                credentialID: dbCred.credential_id,
                credentialPublicKey: dbCred.public_key,
                counter: dbCred.counter,
            },
        });

        if (verification.verified) {
            // Update counter for security
            await pool.query("UPDATE user_credentials SET counter = $1 WHERE id = $2", [verification.authenticationInfo.newCounter, dbCred.id]);

            const userResponse = await formatUserResponse(user);
            const token = jwt.sign(
                { userId: user.id, phone_number: user.phone_number, role: userResponse.role },
                getSecret(),
                { expiresIn: "7d" }
            );

            res.json({ token, user: { ...userResponse, token } });
        }
    } catch (err) {
        res.status(401).json({ message: "Biometric authentication failed" });
    }
};

// ================= STANDARD UTILS =================

export const register = async (req, res) => {
    const { name, phone_number, password, role_id } = req.body;
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const userRes = await client.query(
            "INSERT INTO users (name, phone_number, password) VALUES ($1, $2, $3) RETURNING *",
            [name, phone_number, password]
        );
        const user = userRes.rows[0];
        if (role_id) {
            await client.query("INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)", [user.id, role_id]);
        }
        await client.query("COMMIT");
        const userResponse = await formatUserResponse(user);
        const token = jwt.sign({ userId: user.id, role: userResponse.role }, getSecret(), { expiresIn: "7d" });
        res.status(201).json({ token, user: { ...userResponse, token } });
    } catch (err) {
        await client.query("ROLLBACK");
        res.status(500).json({ message: "Registration failed", error: err.message });
    } finally {
        client.release();
    }
};

export const me = async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM users WHERE id = $1", [req.user.userId]);
        if (result.rows.length === 0) return res.status(404).json({ message: "User not found" });
        const userResponse = await formatUserResponse(result.rows[0]);
        res.json(userResponse);
    } catch (err) {
        res.status(401).json({ error: "Unauthorized" });
    }
};