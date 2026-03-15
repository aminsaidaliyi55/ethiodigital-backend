import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    role: { type: String, required: true }, // optional, e.g., "admin", "owner"
    password: { type: String, required: true },
}, { timestamps: true });

export default mongoose.model("User", userSchema);
