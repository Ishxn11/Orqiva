import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

const sslConfig =
    process.env.DB_SSL === "true"
        ? {
              rejectUnauthorized:
                  process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false"
          }
        : false;

const poolConfig = process.env.DATABASE_URL
    ? {
          connectionString: process.env.DATABASE_URL,
          ssl: sslConfig
      }
    : {
          host: process.env.DB_HOST,
          port: Number(process.env.DB_PORT || 5432),
          database: process.env.DB_NAME,
          user: process.env.DB_USER,
          password: process.env.DB_PASSWORD,
          ssl: sslConfig
      };

const pool = new Pool({
    ...poolConfig,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
});

pool.on("error", (error) => {
    console.error("Unexpected PostgreSQL pool error:", error);
});

export default pool;