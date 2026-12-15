import "dotenv/config";
import app from "./app.js";
import pool from "./config/db.js";
import { initScheduler } from "./engine/scheduler.js";
import { validateEnvironment } from "./utils/envValidator.js";

const PORT = process.env.PORT || 5000;

async function startServer() {
    try {
        validateEnvironment();

        await pool.query("SELECT 1");
        console.log("PostgreSQL connected successfully!");

        initScheduler();

        app.listen(PORT, () => {
            console.log(`Orqiva server running at http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error("Unable to start server:", error.message);
        process.exit(1);
    }
}

startServer();