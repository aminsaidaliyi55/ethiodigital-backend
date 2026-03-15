import dotenv from "dotenv";
import createApp from "./src/app.js"; // No curly braces here!

dotenv.config();

const app = createApp();
const PORT = process.env.PORT || 8000;

app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});