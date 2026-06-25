const { MongoClient } = require("mongodb");
require("dotenv").config();

const CATEGORIES = [
  "Electronics",
  "Clothing",
  "Books",
  "Home",
  "Sports",
  "Toys",
];
const TOTAL = 200_000;
const BATCH_SIZE = 5_000;

function randomDate(daysBack) {
  const now = Date.now();
  // multiply by 1000 to get proper millisecond spread
  const offset = Math.floor(Math.random() * daysBack * 24 * 60 * 60 * 1000);
  return new Date(now - offset);
}
function generateBatch(startIndex, size) {
  return Array.from({ length: size }, (_, i) => ({
    name: `Product ${startIndex + i}`,
    category: CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)],
    price: parseFloat((Math.random() * 1995 + 5).toFixed(2)),
    created_at: randomDate(730),
    updated_at: randomDate(60),
  }));
}

async function seed() {
  const client = new MongoClient(process.env.MONGO_URL);
  await client.connect();
  const db = client.db("productDB");
  const col = db.collection("products");

  // Drop existing data
  await col.deleteMany({});
  console.log("Cleared existing products");

  // Bulk insert in batches — fast, not a loop of single inserts
  for (let i = 0; i < TOTAL; i += BATCH_SIZE) {
    const batch = generateBatch(i, BATCH_SIZE);
    await col.insertMany(batch, { ordered: false });
    console.log(`Inserted ${Math.min(i + BATCH_SIZE, TOTAL)} / ${TOTAL}`);
  }

  // Indexes AFTER seeding (much faster)
  await col.createIndex({ created_at: -1, _id: -1 });
  await col.createIndex({ category: 1, created_at: -1, _id: -1 });
  console.log("Indexes created");

  await client.close();
}

seed().catch(console.error);
