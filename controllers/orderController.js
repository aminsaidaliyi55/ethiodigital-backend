import pool from "../db.js";

// @desc    Get all orders with joined names
export const getOrders = async (req, res) => {
    try {
        const query = `
            SELECT
                t.*,
                u.name as customer_name,
                c.name as cashier_name,
                JSON_AGG(
                        JSON_BUILD_OBJECT(
                                'id', p.id,
                                'name', p.name,
                                'image', p.image,
                                'sku', p.sku,
                                'quantity', oi.quantity,
                                'unit_price', oi.unit_price,
                                'subtotal', oi.subtotal
                        )
                ) FILTER (WHERE p.id IS NOT NULL) AS order_items
            FROM transactions t
                     LEFT JOIN users u ON t.user_id = u.id
                     LEFT JOIN users c ON t.cashier_id = c.id
                     LEFT JOIN order_items oi ON t.id = oi.transaction_id
                     LEFT JOIN products p ON oi.product_id = p.id
            GROUP BY t.id, u.name, c.name
            ORDER BY t.created_at DESC;
        `;
        const result = await pool.query(query);
        res.status(200).json(result.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// @desc    Process a new sale
// @desc    Process a new sale with Unique Transaction IDs
// @desc    Process a new sale with Delivery & Unique IDs
export const createOrder = async (req, res) => {
    const {
        items,
        payment_method,
        transaction_id,
        delivery_lat,
        delivery_lng,
        delivery_area,
        delivery_cost
    } = req.body;

    if (!req.user?.id) return res.status(401).json({ error: "Unauthorized" });
    if (!transaction_id) return res.status(400).json({ error: "Transaction ID is required" });

    const client = await pool.connect();

    try {
        // 1. Check for Duplicate Transaction
        const checkRes = await client.query(
            "SELECT id FROM transactions WHERE transaction_id = $1",
            [transaction_id]
        );

        if (checkRes.rowCount > 0) {
            return res.status(409).json({
                error: "Conflict",
                message: "This transaction reference already exists."
            });
        }

        // 2. Start Database Transaction
        await client.query('BEGIN');

        const items_total = items.reduce((sum, item) => sum + (Number(item.order_qty) * Number(item.selling_price)), 0);
        const final_total = items_total + (Number(delivery_cost) || 0);
        const firstShopId = items[0]?.shop_id || 1;

        // 3. Save to transactions table (Including Delivery Data)
        const transRes = await client.query(
            `INSERT INTO transactions (
                user_id, shop_id, total_amount, payment_method, 
                status, transaction_id, dest_lat, dest_lng, delivery_area, delivery_cost
            )
             VALUES ($1, $2, $3, $4, 'PENDING', $5, $6, $7, $8, $9) RETURNING id`,
            [
                req.user.id,
                firstShopId,
                final_total,
                payment_method,
                transaction_id,
                delivery_lat || null,   // Ensures null if not provided
                delivery_lng || null,   // Ensures null if not provided
                delivery_area || 'Store Pickup', // Default text
                delivery_cost || 0
            ]
        );

        const dbTransactionId = transRes.rows[0].id;

        // 4. Process Order Items & Inventory
        for (const item of items) {
            const subtotal = Number(item.order_qty) * Number(item.selling_price);

            await client.query(
                `INSERT INTO order_items (transaction_id, product_id, shop_id, quantity, unit_price, subtotal, unique_ref)
                 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [
                    dbTransactionId,
                    item.id,
                    item.shop_id || firstShopId,
                    item.order_qty,
                    item.selling_price,
                    subtotal,
                    transaction_id
                ]
            );

            // Update product stock
            await client.query(
                "UPDATE products SET stock_quantity = stock_quantity - $1 WHERE id = $2",
                [item.order_qty, item.id]
            );
        }

        await client.query('COMMIT');
        res.status(201).json({
            success: true,
            id: dbTransactionId,
            transaction_code: transaction_id,
            total: final_total
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error("Order Creation Error:", error);
        res.status(500).json({ error: error.message });
    } finally {
        client.release();
    }
};

// @desc    Update status
export const updateOrderStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    try {
        const result = await pool.query("UPDATE transactions SET status = $1 WHERE id = $2 RETURNING *", [status, id]);
        res.status(200).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// @desc    Update payment fields (Cashier, Method, Bank ID)
export const updateOrderPayment = async (req, res) => {
    const { id } = req.params;
    const updateData = req.body;
    try {
        const keys = Object.keys(updateData);
        if (keys.length === 0) return res.status(400).json({ error: "No data" });
        const setClause = keys.map((key, index) => `${key} = $${index + 1}`).join(", ");
        const values = Object.values(updateData);
        values.push(id);
        const result = await pool.query(`UPDATE transactions SET ${setClause} WHERE id = $${values.length} RETURNING *`, values);
        res.status(200).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// @desc    Upload Bank Transfer Receipt (The fix for your 404)
export const updateOrderReceipt = async (req, res) => {
    const { id } = req.params;
    if (!req.file) return res.status(400).json({ error: "Please upload an image" });

    try {
        const receiptUrl = `/uploads/${req.file.filename}`;
        const result = await pool.query(
            "UPDATE transactions SET receipt_url = $1 WHERE id = $2 RETURNING *",
            [receiptUrl, id]
        );
        if (result.rowCount === 0) return res.status(404).json({ error: "Order not found" });

        res.status(200).json({ message: "Receipt uploaded", receipt_url: receiptUrl });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// @desc    Dispatch shipment and create manifest (Logistics specialized update)
// @desc    Dispatch shipment and create manifest
export const updateOrderManifest = async (req, res) => {
    const { id } = req.params;
    const {
        status,
        delivery_provider,
        tracking_id,
        courier_name,
        origin_lat,
        origin_lng,
        dest_lat,
        dest_lng,
        distance,
        total_cost,
        signature_data,
        eta
    } = req.body;

    try {
        const query = `
            UPDATE transactions
            SET
                status = $1,
                delivery_provider = $2,
                tracking_id = $3,
                courier_name = $4,
                origin_lat = $5,
                origin_lng = $6,
                dest_lat = $7,
                dest_lng = $8,
                distance = $9,
                total_cost = $10,
                signature_data = $11,
                eta = $12
            -- REMOVED updated_at = NOW() to avoid the error
            WHERE id = $13
                RETURNING *;
        `;

        const values = [
            status,
            delivery_provider,
            tracking_id,
            courier_name,
            origin_lat,
            origin_lng,
            dest_lat,
            dest_lng,
            distance,
            total_cost,
            signature_data,
            eta,
            id
        ];

        const result = await pool.query(query, values);

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "Order not found" });
        }

        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error("DB Error:", error.message);
        res.status(500).json({ error: error.message });
    }
};