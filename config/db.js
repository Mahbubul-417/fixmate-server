
const { MongoClient } = require("mongodb");

let client;
let db;

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error(
      "MONGODB_URI is missing. Check your fixmate-server/.env file."
    );
  }

  client = new MongoClient(uri);

  await client.connect();

  db = client.db("FixMate");

  console.log("MongoDB connected successfully!");
};

const getDB = () => {
  if (!db) {
    throw new Error("Database is not connected.");
  }

  return db;
};

module.exports = { connectDB, getDB };
