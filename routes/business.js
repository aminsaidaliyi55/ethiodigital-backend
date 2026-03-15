
import express from 'express';
const router = express.Router();

// Example Route: Get all businesses
router.get('/', async (req, res) => {
    try {
        // Your logic to fetch from business_registry table
        res.status(200).json({ message: "Business registry fetched" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;