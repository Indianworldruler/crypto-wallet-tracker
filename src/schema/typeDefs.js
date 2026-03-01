// Import gql from graphql-tag for Apollo Server v5+
const { gql } = require("graphql-tag");

// GraphQL schema definition
const typeDefs = gql(`
    # User of the system with wallets, portfolios, transactions, and alerts
    type User {
        id: ID!
        name: String!
        email: String!
        kycVerified: Boolean!          # Whether KYC is completed
        wallets: [Wallet]              # All wallets owned by user
        portfolios: [Portfolio]        # All portfolios of user
        transactions: [Transaction]    # All transactions made by user
        alerts: [Alert]                # Price alerts set by user
    }

    # Wallet holding a specific cryptocurrency for a user
    type Wallet {
        id: ID!
        address: String!               # Public wallet address
        cryptoType: String!            # bitcoin, ethereum, litecoin, etc.
        balance: Float!                # Current balance of the wallet
        user: User!                    # Owner of the wallet
        transactions: [Transaction]    # Transactions related to this wallet
    }

    # Cryptocurrency information stored in the system
    type Crypto {
        id: ID!
        symbol: String!                # Short code like BTC, ETH
        name: String!                  # Full name of the cryptocurrency
        currentPrice: Float!           # Latest market price
    }

    # Portfolio grouping multiple holdings for a user
    type Portfolio {
        id: ID!
        user: User!                    # Owner of the portfolio
        name: String!                  # Portfolio name
        holdings: [Holding]            # List of holdings inside portfolio
        totalValue: Float!             # Total value of all holdings
        createdAt: String!             # Portfolio creation timestamp
    }

    # Single holding of a crypto inside a portfolio
    type Holding {
        id: ID!
        crypto: Crypto!                # Cryptocurrency being held
        quantity: Float!               # Amount of crypto held
        averageBuyPrice: Float!        # Average buy price for the holding
    }

    # Transaction made by user (buy or sell)
    type Transaction {
        id: ID!
        user: User!                    # User who made the transaction
        wallet: Wallet!                # Wallet used in transaction
        crypto: Crypto!                # Cryptocurrency involved
        type: String!                  # BUY or SELL
        quantity: Float!               # Amount bought or sold
        price: Float!                  # Price per unit at transaction
        totalAmount: Float!            # quantity × price
        timestamp: String!             # ISO timestamp of transaction
    }

    # Price alert set by user for a cryptocurrency
    type Alert {
        id: ID!
        user: User!                    # User who set the alert
        crypto: Crypto!                # Crypto tracked by the alert
        targetPrice: Float!            # Target price to trigger alert
        condition: String!             # ABOVE or BELOW
        triggered: Boolean!            # Whether alert has been triggered
    }

    # Queries to fetch data
    type Query {
        getUser(id: ID!): User                     # Fetch single user by ID
        getWallet(userId: ID!): [Wallet]          # Fetch all wallets of a user
        getPortfolio(userId: ID!): [Portfolio]    # Fetch all portfolios of a user
        getTransactions(userId: ID!): [Transaction] # Fetch all transactions of a user
        getCryptos: [Crypto]                       # Fetch all cryptos in system
        getAlerts(userId: ID!): [Alert]           # Fetch all alerts for a user
    }

    # Mutations to create or update data
    type Mutation {
        createUser(
            name: String!,
            email: String!,
            kycVerified: Boolean!
        ): User                                   # Create new user

        createWallet(
            userId: ID!,
            address: String!,
            cryptoType: String!
        ): Wallet                                 # Create wallet for a user

        createPortfolio(
            userId: ID!,
            name: String!
        ): Portfolio                              # Create portfolio for a user

        addHolding(
            portfolioId: ID!,
            cryptoId: ID!,
            quantity: Float!,
            averageBuyPrice: Float!
        ): Holding                                # Add holding to a portfolio

        createTransaction(
            walletId: ID!,
            userId: ID!,
            cryptoId: ID!,
            type: String!,
            quantity: Float!,
            price: Float!
        ): Transaction                            # Record a buy/sell transaction

        addCrypto(
            symbol: String!,
            name: String!,
            currentPrice: Float!
        ): Crypto                                 # Add new cryptocurrency

        updateCryptoPrice(
            cryptoId: ID!,
            newPrice: Float!
        ): Crypto                                 # Update crypto's market price

        createAlert(
            userId: ID!,
            cryptoId: ID!,
            targetPrice: Float!,
            condition: String!
        ): Alert                                  # Create a price alert

        checkAlerts(
            cryptoId: ID!
        ): [Alert]                                # Check which alerts are triggered
    }
`);

module.exports = typeDefs;