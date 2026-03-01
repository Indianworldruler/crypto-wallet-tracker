const { v4: uuidv4 } = require("uuid");
const neo4j = require("neo4j-driver");

const resolvers = {

  // Queries to fetch data
  Query: {

    // Fetch a single user by ID with relations
    getUser: async (_, { id }, { driver }) => {
      const session = driver.session();
      try {
        const result = await session.run(
          `MATCH (u:User {id: $id})
           OPTIONAL MATCH (u)-[:OWNS]->(w:Wallet)
           OPTIONAL MATCH (u)-[:HAS_PORTFOLIO]->(p:Portfolio)
           OPTIONAL MATCH (u)-[:SETS_ALERT]->(a:Alert)
           RETURN u, collect(DISTINCT w) AS wallets,
                  collect(DISTINCT p) AS portfolios,
                  collect(DISTINCT a) AS alerts`,
          { id }
        );

        if (result.records.length === 0) return null;

        const record = result.records[0];
        const userNode = record.get("u").properties;
        const wallets = record.get("wallets").map(w => w.properties);
        const portfolios = record.get("portfolios").map(p => p.properties);
        const alerts = record.get("alerts").map(a => a.properties);

        return { ...userNode, wallets, portfolios, alerts };
      } finally {
        await session.close();
      }
    },

    // Fetch all wallets of a user with transactions
    getWallet: async (_, { userId }, { driver }) => {
      const session = driver.session();
      try {
        const result = await session.run(
          `MATCH (u:User {id: $userId})-[:OWNS]->(w:Wallet)
           OPTIONAL MATCH (w)-[:HAS_TRANSACTION]->(t:Transaction)
           RETURN w, collect(t) AS transactions`,
          { userId }
        );

        return result.records.map(record => {
          const wallet = record.get("w").properties;
          const transactions = record.get("transactions").filter(t => t !== null).map(t => t.properties);
          return { ...wallet, transactions };
        });
      } finally {
        await session.close();
      }
    },

    // Fetch all portfolios of a user with holdings and total value
    getPortfolio: async (_, { userId }, { driver }) => {
      const session = driver.session();
      try {
        const result = await session.run(
          `MATCH (u:User {id: $userId})-[:HAS_PORTFOLIO]->(p:Portfolio)
           OPTIONAL MATCH (p)-[:CONTAINS]->(h:Holding)
           RETURN p, collect(h) AS holdings`,
          { userId }
        );

        return result.records.map(record => {
          const portfolio = record.get("p").properties;
          const holdings = record.get("holdings").filter(h => h !== null).map(h => h.properties);

          const totalValue = holdings.reduce((sum, h) => sum + (h.quantity * h.averageBuyPrice), 0);

          return { ...portfolio, holdings, totalValue };
        });
      } finally {
        await session.close();
      }
    },

    // Fetch all transactions of a user
    getTransactions: async (_, { userId }, { driver }) => {
      const session = driver.session();
      try {
        const result = await session.run(
          `MATCH (u:User {id: $userId})-[:OWNS]->(:Wallet)-[:HAS_TRANSACTION]->(t:Transaction)
           RETURN t`,
          { userId }
        );

        return result.records.map(record => record.get("t").properties);
      } finally {
        await session.close();
      }
    },

    // Fetch all cryptos in the system
    getCryptos: async (_, __, { driver }) => {
      const session = driver.session();
      try {
        const result = await session.run(`MATCH (c:Crypto) RETURN c`);
        return result.records.map(record => record.get("c").properties);
      } finally {
        await session.close();
      }
    },

    // Fetch all alerts of a user
    getAlerts: async (_, { userId }, { driver }) => {
      const session = driver.session();
      try {
        const result = await session.run(
          `MATCH (u:User {id: $userId})-[:SETS_ALERT]->(a:Alert)
           RETURN a`,
          { userId }
        );

        return result.records.map(record => record.get("a").properties);
      } finally {
        await session.close();
      }
    }
  },

  // Mutations to create or update data
  Mutation: {

    // Create a new user
    createUser: async (_, { name, email, kycVerified }, { driver }) => {
      const session = driver.session();
      const id = uuidv4();

      try {
        await session.run(
          `CREATE (u:User {id: $id, name: $name, email: $email, kycVerified: $kycVerified})`,
          { id, name, email, kycVerified }
        );
        return { id, name, email, kycVerified };
      } finally {
        await session.close();
      }
    },

    // Create a wallet for a user
    createWallet: async (_, { userId, address, cryptoType }, { driver }) => {
      const session = driver.session();
      const id = uuidv4();

      try {
        await session.run(
          `MATCH (u:User {id: $userId})
           CREATE (w:Wallet {id: $id, address: $address, cryptoType: $cryptoType, balance: 0})
           CREATE (u)-[:OWNS]->(w)`,
          { userId, id, address, cryptoType }
        );
        return { id, address, cryptoType, balance: 0 };
      } finally {
        await session.close();
      }
    },

    // Create a portfolio for a user
    createPortfolio: async (_, { userId, name }, { driver }) => {
      const session = driver.session();
      const id = uuidv4();
      const createdAt = new Date().toISOString();

      try {
        await session.run(
          `MATCH (u:User {id: $userId})
           CREATE (p:Portfolio {id: $id, name: $name, createdAt: $createdAt})
           CREATE (u)-[:HAS_PORTFOLIO]->(p)`,
          { userId, id, name, createdAt }
        );

        return { id, name, createdAt };
      } finally {
        await session.close();
      }
    },

    // Add a holding to a portfolio
    addHolding: async (_, { portfolioId, cryptoId, quantity, averageBuyPrice }, { driver }) => {
      const session = driver.session();
      const id = uuidv4();

      try {
        await session.run(
          `MATCH (p:Portfolio {id: $portfolioId})
           MATCH (c:Crypto {id: $cryptoId})
           CREATE (h:Holding {id: $id, quantity: $quantity, averageBuyPrice: $averageBuyPrice})
           CREATE (p)-[:CONTAINS]->(h)
           CREATE (h)-[:FOR_CRYPTO]->(c)`,
          { portfolioId, cryptoId, id, quantity, averageBuyPrice }
        );

        return { id, quantity, averageBuyPrice, cryptoId };
      } finally {
        await session.close();
      }
    },

    // Record a transaction (buy or sell) and update wallet balance
    createTransaction: async (_, { walletId, userId, cryptoId, type, quantity, price }, { driver }) => {
      const session = driver.session();
      const id = uuidv4();
      const timestamp = new Date().toISOString();
      const totalAmount = quantity * price;

      try {
        await session.run(
          `MATCH (w:Wallet {id: $walletId})
           MATCH (c:Crypto {id: $cryptoId})
           MATCH (u:User {id: $userId})
           CREATE (t:Transaction {
             id: $id,
             type: $type,
             quantity: $quantity,
             price: $price,
             totalAmount: $totalAmount,
             timestamp: $timestamp
           })
           CREATE (w)-[:HAS_TRANSACTION]->(t)
           CREATE (t)-[:FOR_CRYPTO]->(c)
           CREATE (u)-[:MADE_TRANSACTION]->(t)
           SET w.balance = CASE
             WHEN $type = "BUY" THEN w.balance + $quantity
             WHEN $type = "SELL" THEN w.balance - $quantity
             ELSE w.balance
           END`,
          { walletId, cryptoId, userId, id, type, quantity, price, timestamp, totalAmount }
        );

        return { id, walletId, userId, cryptoId, type, quantity, price, totalAmount, timestamp };
      } finally {
        await session.close();
      }
    },

    // Add a new cryptocurrency to system
    addCrypto: async (_, { symbol, name, currentPrice }, { driver }) => {
      const session = driver.session();
      const id = uuidv4();

      try {
        await session.run(
          `CREATE (c:Crypto {id: $id, symbol: $symbol, name: $name, currentPrice: $currentPrice})`,
          { id, symbol, name, currentPrice }
        );
        return { id, symbol, name, currentPrice };
      } finally {
        await session.close();
      }
    },

    // Update crypto price in system
    updateCryptoPrice: async (_, { cryptoId, newPrice }, { driver }) => {
      const session = driver.session();
      try {
        const result = await session.run(
          `MATCH (c:Crypto {id: $cryptoId})
           SET c.currentPrice = $newPrice
           RETURN c`,
          { cryptoId, newPrice }
        );
        if (result.records.length === 0) return null;
        return result.records[0].get("c").properties;
      } finally {
        await session.close();
      }
    },

    // Create a price alert for a user
    createAlert: async (_, { userId, cryptoId, targetPrice, condition }, { driver }) => {
      const session = driver.session();
      const id = uuidv4();

      // Mock current price (for project purpose)
      const mockCurrentPrice = 50000;
      let triggered = false;
      if ((condition === "ABOVE" && mockCurrentPrice > targetPrice) ||
          (condition === "BELOW" && mockCurrentPrice < targetPrice)) {
        triggered = true;
      }

      try {
        await session.run(
          `MATCH (u:User {id: $userId})
           MATCH (c:Crypto {id: $cryptoId})
           CREATE (a:Alert {
             id: $id,
             targetPrice: $targetPrice,
             condition: $condition,
             triggered: $triggered
           })
           CREATE (u)-[:SETS_ALERT]->(a)
           CREATE (a)-[:FOR_CRYPTO]->(c)`,
          { userId, cryptoId, id, targetPrice, condition, triggered }
        );

        return { id, userId, cryptoId, targetPrice, condition, triggered };
      } finally {
        await session.close();
      }
    },

    // Check alerts triggered for a crypto
    checkAlerts: async (_, { cryptoId }, { driver }) => {
      const session = driver.session();

      // Mock price
      const mockCurrentPrice = 50000;

      try {
        const result = await session.run(
          `MATCH (a:Alert)-[:FOR_CRYPTO]->(c:Crypto {id: $cryptoId})
           RETURN a`,
          { cryptoId }
        );

        return result.records.map(record => {
          const alert = record.get("a").properties;
          const triggered =
            (alert.condition === "ABOVE" && mockCurrentPrice > alert.targetPrice) ||
            (alert.condition === "BELOW" && mockCurrentPrice < alert.targetPrice);
          return { ...alert, triggered };
        });
      } finally {
        await session.close();
      }
    }
  }
};

module.exports = resolvers;