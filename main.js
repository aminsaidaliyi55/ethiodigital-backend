const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
    res.send("Main server started ✔️");
});

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => console.log(`Main running at ${PORT}`));
