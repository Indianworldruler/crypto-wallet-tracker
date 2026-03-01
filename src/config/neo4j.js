require('dotenv').config(); // Load environment variables from .env
const neo4j = require("neo4j-driver");

// Create Neo4j driver using credentials from .env
const driver = neo4j.driver(
    process.env.NEO4J_URI,                             // neo4j+s://316398d9.databases.neo4j.io
    neo4j.auth.basic(
        process.env.NEO4J_USERNAME,                    // 316398d9
        process.env.NEO4J_PASSWORD                     // Your actual password
    ),
    { disableLosslessIntegers: true }                  // Convert Neo4j integers to JS numbers
);

// Verify connection at server start
async function verifyConnection() {
    try {
        await driver.verifyConnectivity();
        console.log("Neo4j Aura connected successfully");
    } catch (error) {
        console.error("Neo4j connection error:", error);
    }
}

// Immediately check connection
verifyConnection();

// Export driver for use in resolvers
module.exports = driver;