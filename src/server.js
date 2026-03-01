const { ApolloServer } = require('@apollo/server');
const { startStandaloneServer } = require('@apollo/server/standalone');
const typeDefs = require('./schema/typeDefs');
const resolvers = require('./schema/resolvers');
const driver = require('./config/neo4j');

async function startServer() {
  const server = new ApolloServer({
    typeDefs,
    resolvers,
  });

  // startStandaloneServer handles context and port
  const { url } = await startStandaloneServer(server, {
    context: async () => ({ driver }),
    listen: { port: 4000 }
  });

  console.log(`Server running at ${url}`);
}

startServer();