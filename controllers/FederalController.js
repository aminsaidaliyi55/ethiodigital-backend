const Federal = require('../models/Federal'); // Assuming Sequelize or similar ORM

const getFederals = async (req, res) => {
    try {
        // Fetch all federals from the 'federals' table
        // In a real scenario, you might add .findAndCountAll for pagination
        const federals = await Federal.findAll({
            order: [['created_at', 'DESC']]
        });

        res.status(200).json({
            success: true,
            data: federals
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Error fetching federal data",
            error: error.message
        });
    }
};

const getFederalStats = async (req, res) => {
    try {
        // Example logic to aggregate data for your dashboard stats
        const totalFederals = await Federal.count();

        // Mocking the other stats based on your UI needs
        // In production, these would come from counts in 'regions', 'users', etc.
        const stats = [
            { label: "Connected Regions", value: "12", iconName: "MapPin", color: "text-indigo-600", bg: "bg-indigo-600/10" },
            { label: "Federal Officers", value: "2,480", iconName: "Users", color: "text-indigo-600", bg: "bg-indigo-600/10" },
            { label: "Active Institutions", value: totalFederals.toString(), iconName: "Building2", color: "text-indigo-600", bg: "bg-indigo-900/10" },
            { label: "Compliance Rate", value: "94.2%", iconName: "ShieldCheck", color: "text-indigo-600", bg: "bg-indigo-600/10" },
        ];

        res.status(200).json({
            success: true,
            data: stats
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

module.exports = {
    getFederals,
    getFederalStats
};