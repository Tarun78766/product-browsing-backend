const { MongoClient } = require("mongodb");
require("dotenv").config();

let db;

async function connect() {
  const client = new MongoClient(process.env.MONGO_URL);
  await client.connect();
  db = client.db("productDB");
  console.log("Connected to MongoDB");
  return db;
}

function getDb() {
  if (!db) throw new Error("DB not connected yet");
  return db;
}

module.exports = { connect, getDb };