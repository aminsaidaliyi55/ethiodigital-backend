// dbInit.js
const { Sequelize, DataTypes } = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: 'postgres',
    logging: false, // Set to true to see SQL queries
});

const initDatabase = async () => {
    try {
        await sequelize.authenticate();
        console.log('Connection established with ethiodigitaltrade_db.');

        // --- 1. Administrative Hierarchy Models ---
        const Federal = sequelize.define('Federal', {
            id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
            name: { type: DataTypes.STRING, allowNull: false },
            code: { type: DataTypes.STRING, unique: true }
        });

        const Region = sequelize.define('Region', {
            id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
            name: { type: DataTypes.STRING, allowNull: false }
        });

        const Zone = sequelize.define('Zone', {
            id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
            name: { type: DataTypes.STRING, allowNull: false }
        });

        const Woreda = sequelize.define('Woreda', {
            id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
            name: { type: DataTypes.STRING, allowNull: false }
        });

        const Kebele = sequelize.define('Kebele', {
            id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
            name: { type: DataTypes.STRING, allowNull: false }
        });

        // --- 2. User & Shop Models ---
        const User = sequelize.define('User', {
            id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
            fullName: { type: DataTypes.STRING, allowNull: false },
            email: { type: DataTypes.STRING, unique: true, allowNull: false },
            phoneNumber: { type: DataTypes.STRING, unique: true },
            password: { type: DataTypes.STRING, allowNull: false },
            role: {
                type: DataTypes.ENUM(
                    'SUPER_ADMIN', 'FEDERAL_ADMIN', 'REGIONAL_ADMIN',
                    'ZONE_ADMIN', 'WOREDA_ADMIN', 'KEBELE_ADMIN',
                    'INSPECTOR', 'OWNER', 'SHOP_STAFF'
                ),
                allowNull: false
            }
        });

        const Shop = sequelize.define('Shop', {
            id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
            shopName: { type: DataTypes.STRING, allowNull: false },
            tinNumber: { type: DataTypes.STRING, unique: true },
            licenseNumber: { type: DataTypes.STRING },
            status: { type: DataTypes.STRING, defaultValue: 'pending' }, // pending, approved, suspended
            latitude: { type: DataTypes.DECIMAL(10, 8) },
            longitude: { type: DataTypes.DECIMAL(11, 8) }
        });

        const Product = sequelize.define('Product', {
            id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
            sku: { type: DataTypes.STRING, allowNull: false },
            name: { type: DataTypes.STRING, allowNull: false },
            stockIn: { type: DataTypes.INTEGER, defaultValue: 0 },
            stockOut: { type: DataTypes.INTEGER, defaultValue: 0 },
            purchasedPrice: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
            sellingPrice: { type: DataTypes.DECIMAL(15, 2), allowNull: false }
        });

        // --- 3. Defining Relationships (Hierarchy) ---
        Federal.hasMany(Region); Region.belongsTo(Federal);
        Region.hasMany(Zone); Zone.belongsTo(Region);
        Zone.hasMany(Woreda); Woreda.belongsTo(Zone);
        Woreda.hasMany(Kebele); Kebele.belongsTo(Woreda);

        Kebele.hasMany(Shop); Shop.belongsTo(Kebele);
        User.hasMany(Shop, { foreignKey: 'ownerId' }); Shop.belongsTo(User, { as: 'owner', foreignKey: 'ownerId' });
        Shop.hasMany(Product); Product.belongsTo(Shop);

        // Sync to Database
        await sequelize.sync({ force: true }); // Warning: 'force: true' drops tables if they exist
        console.log('Database synchronized and tables created successfully.');
        process.exit();

    } catch (error) {
        console.error('Unable to initialize database:', error);
        process.exit(1);
    }
};

initDatabase();