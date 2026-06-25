const express = require("express");
const { ObjectId } = require("mongodb");
const { connect, getDb } = require("./db");
require("dotenv").config();

const app = express();
app.use(express.json());

// Allow CORS for frontend
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Content-Type");
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PUT, DELETE");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

// --- Cursor helpers ---
function encodeCursor(created_at, _id) {
  const payload = JSON.stringify({ created_at, id: _id.toString() });
  return Buffer.from(payload).toString("base64url");
}

function decodeCursor(cursor) {
  const payload = JSON.parse(Buffer.from(cursor, "base64url").toString());
  return {
    created_at: new Date(payload.created_at),
    _id: new ObjectId(payload.id),
  };
}

// --- GET /products ---
// Query params: limit, cursor, category
app.get("/products", async (req, res) => {
  try {
    const db = getDb();
    const col = db.collection("products");

    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const { cursor, category } = req.query;

    const query = {};

    // Category filter
    if (category) {
      query.category =
        category.charAt(0).toUpperCase() + category.slice(1).toLowerCase();
    }

    // Cursor — "give me everything older than this position"
    if (cursor) {
      const { created_at, _id } = decodeCursor(cursor);
      query.$or = [
        { created_at: { $lt: created_at } },
        { created_at: created_at, _id: { $lt: _id } }, // tiebreaker
      ];
    }

    const products = await col
      .find(query)
      .sort({ created_at: -1, _id: -1 })
      .limit(limit)
      .toArray();

    // Build next cursor from last item in results
    let next_cursor = null;
    if (products.length === limit) {
      const last = products[products.length - 1];
      next_cursor = encodeCursor(last.created_at, last._id);
    }

    // Clean up _id -> id for response
    const data = products.map(({ _id, ...rest }) => ({
      id: _id.toString(),
      ...rest,
    }));

    res.json({
      data,
      next_cursor, // send this as ?cursor= on next request
      has_more: next_cursor !== null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

// --- GET /categories ---
app.get("/categories", async (req, res) => {
  try {
    const db = getDb();
    const cats = await db.collection("products").distinct("category");
    res.json({ categories: cats });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong" });
  }
});

// POST /test/insert - inserts 50 new products to test stable pagination
app.post("/test/insert", async (req, res) => {
  try {
    const db = getDb();
    const CATEGORIES = [
      "Electronics",
      "Clothing",
      "Books",
      "Home",
      "Sports",
      "Toys",
    ];

    const now = Date.now();
    const docs = Array.from({ length: 50 }, (_, i) => ({
      name: `Live Test Product ${i + 1}`,
      category: CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)],
      price: parseFloat((Math.random() * 1995 + 5).toFixed(2)),
      // Subtract i * 1000ms (1 second) to ensure each document has a unique timestamp
      created_at: new Date(now - i * 1000),
      updated_at: new Date(now - i * 1000),
    }));

    await db.collection("products").insertMany(docs);
    res.json({ message: "50 new products inserted at the top", count: 50 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

// --- Health check ---
app.get("/", (req, res) => {
  res.json({ status: "ok", message: "Products API is running" });
});

// --- Start ---
const PORT = process.env.PORT || 3000;
connect().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
