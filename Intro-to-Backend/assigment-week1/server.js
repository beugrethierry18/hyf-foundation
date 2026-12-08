import express from "express";
import db from "./db.js";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// GET routes
app.get("/user-count", async (req, res) => {
  const userCount = await db("users").count({ count: "id" }).first();
  res.json({ count: userCount.count });
});

// Get routes from id
app.get("/products/:id", async function (req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Product not found" });
  }
  const product = await db("products").where("id", id).first();

  if (!product) {
    return res.status(404).json({ error: "Product not found" });
  }

  res.json(product);
});

// Fetch
app.get("/", (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Users Dashboard</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          background-color: #f4f6f9;
          color: #222;
          display: flex;
          justify-content: center;
          align-items: center;
          height: 100vh;
          margin: 0;
        }
        .card {
          background: white;
          padding: 32px;
          border-radius: 10px;
          box-shadow: 0 4px 12px rgba(143, 66, 15, 0.64);
          text-align: center;
        }
        .count {
          font-size: 48px;
          font-weight: bold;
          color: #893e0c;
          margin: 16px 0;
        }
      </style>
    </head>
    <body>
      <div class="card">
        <h1>Total Users</h1>
        <div id="user-count" class="count">Loading...</div>
        <p>Fetched live from /user-count</p>
      </div>

      <script>
        fetch("/user-count")
          .then((res) => {
            return res.json();
          })
          .then((data) => {
            const countElement = document.getElementById("user-count");
            countElement.textContent = data.count;
          })
          .catch((error) => {
            console.log("Error loading user count:", error);
          });
      </script>
    </body>
    </html>
  `);
});

//GET routes
app.get("/products", async (req, res) => {
  const products = await db("products").select("*");
  res.json(products);
});

// POST routes
app.post("/products", async (req, res) => {
  const name = req.body.name;
  const price = req.body.price;

  if (
    typeof name !== "string" ||
    name.trim() === "" ||
    !Number.isInteger(price)
  ) {
    return res
      .status(400)
      .json({ error: "Name must be non-empty and price must be integer" });
  }

  const insertedIds = await db("products").insert({
    name: name,
    price: price,
  });

  const createdProduct = await db("products")
    .where("id", insertedIds[0])
    .first();

  res.status(201).json(createdProduct);
});

//PUT routes
app.put("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Product not found" });
  }

  const name = req.body.name;
  const price = req.body.price;

  if (
    typeof name !== "string" ||
    name.trim() === "" ||
    !Number.isInteger(price)
  ) {
    return res
      .status(400)
      .json({ error: "Name must be non-empty and price must be integer" });
  }

  const updatedCount = await db("products")
    .where({ id })
    .update({ name: name.trim(), price });

  if (updatedCount === 0) {
    return res.status(404).json({ error: "Product not found" });
  }

  const updatedProduct = await db("products").where({ id }).first();
  return res.status(200).json(updatedProduct);
});

// DELETE routes
app.delete("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Product not found" });
  }
  const deletedCount = await db("products").where({ id }).del();
  if (!deletedCount) {
    return res.status(404).json({ error: "Product not found" });
  }
  res.status(204).send();
});

app.listen(PORT, function () {
  console.log("Server running on port" + PORT);
});
