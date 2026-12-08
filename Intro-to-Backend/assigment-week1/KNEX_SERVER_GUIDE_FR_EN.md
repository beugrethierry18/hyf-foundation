# Express, Knex et SQLite

## Manuel bilingue / Bilingual handbook

**Projet / Project:** Intro-to-Backend — assignment week 1
**Stack:** Node.js (ES modules), Express 5, Knex 3, SQLite
**Public / Audience:** débutant·e qui souhaite comprendre chaque étape / beginners who want to understand each step

> **Important / Important:** ce manuel explique l'état actuel du projet et contient l'implémentation détaillée des routes vues pendant l'exercice, ainsi que deux nouvelles routes (`GET /products/search` et `GET /products/stats`). Le PDF est un guide : son code ne modifie pas automatiquement `server.js`.
> This handbook explains the current project and contains detailed implementations of the routes covered in the exercise, plus two new routes (`GET /products/search` and `GET /products/stats`). The PDF is a guide; its code does not automatically modify `server.js`.

---

# Partie française

## 1. Ce que nous construisons

Le navigateur affiche une page HTML sur `/`. Cette page appelle `/user-count`. Express reçoit la requête, Knex formule la requête SQL, et SQLite renvoie le nombre de lignes de la table `users`.

Les produits sont stockés dans `products`; les utilisateurs, dans `users`. Les deux tables résident dans le même fichier SQLite `products.sqlite3` (nom conservé depuis le début de l'exercice).

**Responsabilités des fichiers**

- `server.js` : serveur Express, routes API et page d'accueil.
- `knexfile.cjs` : configuration de Knex pour l'environnement.
- `db.js` : création et export de l'instance Knex utilisée par les routes.
- `migrations/` : historique versionné de la structure des tables.
- `seeds/` : données de démonstration réinsérables.
- `products.sqlite3` : base locale générée; ne pas la committer.

## 2. Prérequis et initialisation

Installe une version LTS de Node.js, puis vérifie que Node et npm sont disponibles :

```bash
node --version
npm --version
```

Pour créer un nouveau projet :

```bash
mkdir backend-knex-demo
cd backend-knex-demo
npm init -y
npm pkg set type=module
npm pkg set scripts.start="node server.js"
npm install express knex sqlite3
```

Dans le dépôt de l'exercice, le dossier existe déjà. Place-toi dedans et installe les dépendances avec `npm install`. Le fichier `package-lock.json` permet de reproduire les versions installées.

## 3. Configurer Knex et SQLite

Le projet utilise des modules ES (`"type": "module"`), mais la CLI Knex charge `knexfile.cjs` comme CommonJS. Ce mélange est intentionnel :

1. `knexfile.cjs` exporte la configuration avec `module.exports`.
2. `db.js` importe Knex et cette configuration.
3. Les fichiers `.js` de l'application utilisent `import` et `export`.

Le chemin `./products.sqlite3` est relatif au dossier courant du terminal. Lance les commandes depuis `Intro-to-Backend/assigment-week1`.

## 4. Migrations : créer et modifier les tables

Une migration est une modification versionnée du schéma de base. `up` applique la modification; `down` l'annule. Ne modifie pas une ancienne migration déjà appliquée pour changer le schéma : crée plutôt une nouvelle migration.

Créer les migrations :

```bash
npx knex --knexfile knexfile.cjs --env development migrate:make create_products_table
npx knex --knexfile knexfile.cjs --env development migrate:make create_users_table
```

Appliquer les migrations en attente :

```bash
npx knex --knexfile knexfile.cjs --env development migrate:latest
```

Knex enregistre les migrations exécutées dans `knex_migrations` et utilise `knex_migrations_lock` pour éviter deux exécutions concurrentes.

Pour vérifier le schéma SQLite :

```bash
sqlite3 products.sqlite3 ".tables"
sqlite3 products.sqlite3 ".schema products"
sqlite3 products.sqlite3 ".schema users"
```

`migrate:rollback` annule le dernier lot de migrations. À utiliser prudemment : les données de tables supprimées peuvent être perdues.

## 5. Données de démonstration avec un seed

Un seed insère des données utiles au développement. Il est séparé de la migration, qui ne décrit que la structure de la base.

Dans ce projet, la CLI Knex a tenté de charger un stub `cjs.stub` inexistant. La solution utilisée est un fichier ES module `.mjs` :

```bash
npx knex --knexfile knexfile.cjs --env development seed:make initial_users -x mjs
npx knex --knexfile knexfile.cjs --env development seed:run
```

Le seed d'exemple vide d'abord `users`, puis insère six personnes. Le relancer ne crée donc pas de doublons, mais **supprime les données présentes dans `users`**. C'est uniquement une commodité de développement; n'exécute pas ce seed sur des données de production.

Pour confirmer les lignes :

```bash
sqlite3 products.sqlite3 'SELECT id, name FROM users ORDER BY id;'
```

Les IDs peuvent continuer à augmenter après avoir vidé la table : SQLite ne réinitialise pas forcément son compteur `AUTOINCREMENT`. Le nombre de lignes reste le nombre d'utilisateurs.

## 6. Brancher Knex aux routes

`db.js` exporte une instance Knex partagée. Une route qui fait une requête doit être `async` et utiliser `await`. Dans Express 5, les rejets des handlers asynchrones sont transmis au gestionnaire d'erreurs Express.

### Compter les utilisateurs en base

La route `GET /user-count` interroge `users`; elle ne doit plus compter un tableau JavaScript en mémoire. La réponse attendue ressemble à :

```json
{"count":6}
```

La page `/` appelle cette route avec `fetch` puis écrit le résultat dans la page à l'aide de `textContent`.

### Compter les utilisateurs : `GET /user-count`

Cette route est utilisée par la page d'accueil. Elle compte les lignes dans SQLite, plutôt que de compter un tableau JavaScript en mémoire.

```js
app.get("/user-count", async (req, res) => {
  const row = await db("users").count({ count: "id" }).first();
  res.json({ count: Number(row.count) });
});
```

`count` produit un résultat agrégé; `.first()` le récupère sous forme d'une seule ligne. `Number(...)` garantit que `count` est transmis comme nombre JSON.

### Lire tous les produits : `GET /products`

```js
app.get("/products", async (req, res) => {
  const products = await db("products").select("*");
  res.json(products);
});
```

`select("*")` lit les colonnes de toutes les lignes. Si la table est vide, la réponse est `200` et `[]`.

### Lire un produit : `GET /products/:id`

```js
app.get("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Product not found" });
  }

  const product = await db("products").where({ id }).first();
  if (!product) {
    return res.status(404).json({ error: "Product not found" });
  }

  res.json(product);
});
```

`req.params.id` vient du segment d'URL. `.where({ id })` filtre la requête; `.first()` renvoie une ligne ou `undefined`. Le `404` couvre un ID mal formé ou absent.

### Créer un produit : `POST /products`

Envoyer un JSON avec un nom non vide et un prix entier :

```json
{"name":"orange","price":35}
```

```js
app.post("/products", async (req, res) => {
  const { name, price } = req.body ?? {};
  if (
    typeof name !== "string" ||
    name.trim() === "" ||
    !Number.isInteger(price)
  ) {
    return res.status(400).json({
      error: "Name must be non-empty and price must be an integer",
    });
  }

  const insertedIds = await db("products").insert({
    name: name.trim(),
    price,
  });
  const product = await db("products")
    .where({ id: insertedIds[0] })
    .first();

  res.status(201).json(product);
});
```

`express.json()` analyse le corps JSON avant la route. La base génère `id`; Knex renvoie l'ID inséré, puis une lecture récupère la ligne complète. Réponse réussie : `201 Created`.

### Modifier un produit : `PUT /products/:id`

`PUT` remplace ici les champs modifiables `name` et `price`. L'ID vient de l'URL; le corps doit contenir les deux champs validés.

```js
app.put("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Product not found" });
  }

  const { name, price } = req.body ?? {};
  if (
    typeof name !== "string" ||
    name.trim() === "" ||
    !Number.isInteger(price)
  ) {
    return res.status(400).json({
      error: "Name must be non-empty and price must be an integer",
    });
  }

  const updatedCount = await db("products")
    .where({ id })
    .update({ name: name.trim(), price });
  if (updatedCount === 0) {
    return res.status(404).json({ error: "Product not found" });
  }

  const product = await db("products").where({ id }).first();
  res.json(product);
});
```

`update()` renvoie le nombre de lignes modifiées. Un produit absent produit `404`; un succès renvoie `200` et la ligne modifiée.

### Supprimer un produit : `DELETE /products/:id`

```js
app.delete("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Product not found" });
  }

  const deletedCount = await db("products").where({ id }).del();
  if (deletedCount === 0) {
    return res.status(404).json({ error: "Product not found" });
  }

  res.status(204).send();
});
```

`.del()` renvoie le nombre de lignes supprimées. `204 No Content` signifie que la suppression a réussi et qu'aucun corps de réponse n'est envoyé.

`increments("id")` génère l'identifiant. Ne calcule pas le prochain ID dans le code.

## 7. Deux nouvelles routes à implémenter

Ajoute ces routes dans `server.js` **avant** `GET /products/:id`. Express vérifie les routes dans l'ordre : sans cela, `search` ou `stats` pourrait être interprété comme la valeur de `:id`.

### Rechercher des produits : `GET /products/search?name=ear`

```js
app.get("/products/search", async (req, res) => {
  const name = req.query.name;
  if (typeof name !== "string" || name.trim() === "") {
    return res
      .status(400)
      .json({ error: "A non-empty name query is required" });
  }

  const products = await db("products")
    .where("name", "like", `%${name.trim()}%`)
    .select("*");

  res.json(products);
});
```

`req.query.name` lit le paramètre de query string. Les `%` signifient « n'importe quelle suite de caractères » autour du terme. `GET /products/search?name=ear` trouve `pear`. Une recherche valide sans correspondance renvoie `200` et `[]`; un terme manquant ou blanc renvoie `400`.

### Obtenir les statistiques : `GET /products/stats`

```js
app.get("/products/stats", async (req, res) => {
  const stats = await db("products")
    .count({ productCount: "id" })
    .avg({ averagePrice: "price" })
    .first();

  res.json({
    productCount: Number(stats.productCount),
    averagePrice:
      stats.averagePrice === null ? null : Number(stats.averagePrice),
  });
});
```

`count` et `avg` sont calculés dans la base par une seule requête. Pour une table contenant les prix `20` et `30`, la réponse est :

```json
{"productCount":2,"averagePrice":25}
```

Si la table est vide, `productCount` vaut `0` et `averagePrice` vaut `null`. `LIKE` dépend de la sensibilité à la casse et de la collation de la base; SQLite traite généralement les lettres ASCII sans distinguer majuscules et minuscules.

## 8. Démarrer et vérifier le serveur

Depuis le dossier `assigment-week1` :

```bash
npm install
npx knex --knexfile knexfile.cjs --env development migrate:latest
npx knex --knexfile knexfile.cjs --env development seed:run
npm start
```

Le serveur écoute sur `http://localhost:3000`. Garde ce terminal ouvert. Après une modification de code, redémarre le processus avec `Ctrl+C`, puis `npm start`; Node ne recharge pas le fichier automatiquement.

Exemples `curl` (les valeurs d'ID viennent de la réponse du POST) :

```bash
curl -i http://localhost:3000/
curl -i http://localhost:3000/user-count
curl -i http://localhost:3000/products

curl -i -X POST http://localhost:3000/products \
  -H "Content-Type: application/json" \
  -d '{"name":"orange","price":35}'

curl -i http://localhost:3000/products/2
curl -i -X PUT http://localhost:3000/products/2 \
  -H "Content-Type: application/json" \
  -d '{"name":"pear","price":30}'
curl -i "http://localhost:3000/products/search?name=ear"
curl -i http://localhost:3000/products/stats
curl -i -X DELETE http://localhost:3000/products/2
```

Résultats à reconnaître : `200` lecture ou mise à jour, `201` création, `204` suppression réussie sans corps, `400` entrée invalide, `404` ressource absente. N'envoie pas de `POST` réel à plusieurs reprises sans vérifier la liste : chaque requête valide crée une nouvelle ligne.

Le script `npm test` est encore un placeholder dans ce projet. Les commandes `curl` ci-dessus sont des vérifications manuelles, pas une suite de tests automatisée.

## 9. Git, données locales et mise en service

Le dépôt doit contenir `package.json`, `package-lock.json`, `knexfile.cjs`, `db.js`, `server.js`, les migrations et les seeds. Ignore `node_modules/` et le fichier SQLite local :

```gitignore
node_modules/
Intro-to-Backend/assigment-week1/products.sqlite3
```

La base SQLite est un artefact local. La migration, elle, est la source versionnée permettant de recréer les tables.

Pour le service local, `npm start` lance Express et `PORT` permet de remplacer le port 3000. Cette configuration SQLite est destinée à l'apprentissage. Avant un déploiement réel :

1. choisis une base persistante adaptée à l'hébergeur (souvent PostgreSQL);
2. installe son pilote, par exemple `pg`;
3. configure Knex avec des variables d'environnement, jamais avec des secrets committés;
4. applique les migrations pendant le déploiement;
5. ne lance pas automatiquement le seed destructif sur les données réelles;
6. vérifie les journaux, les erreurs, les sauvegardes et la persistance du stockage.

Un fichier SQLite local peut être perdu sur un hébergement éphémère ou ne pas être partagé entre plusieurs instances du serveur.

## 10. Dépannage appris pendant l'exercice

- **`No seed files exist`** : Knex ne charge pas `.mjs` par défaut ici. Déclare `seeds.loadExtensions: [".mjs"]` dans `knexfile.cjs`.
- **`cjs.stub` introuvable** : génère le seed avec `seed:make ... -x mjs`.
- **`ReferenceError: HTMLTableRowElement is not defined`** : c'est une API navigateur, pas une variable serveur. Utilise la variable locale renvoyée par Knex, par exemple `userCount.count`.
- **`PUT` répond `404`** : le produit n'existe pas. Crée-le avec `POST`, puis réutilise l'ID retourné; les IDs de `users` et `products` sont indépendants.
- **Un ancien résultat apparaît après une modification** : redémarre Node; il ne recharge pas automatiquement le serveur.
- **Le compteur vaut 6** : vérifie les lignes du seed; il contient six noms. Le compteur reflète le nombre de lignes, pas le prochain ID.
- **`products.sqlite3` apparaît dans `git status`** : vérifie que la règle `.gitignore` désigne le fichier sans slash final.

---

# English section

## 1. What we are building

The browser displays an HTML page at `/`. The page requests `/user-count`. Express handles the request, Knex builds the SQL query, and SQLite returns the row count from `users`.

Products are stored in `products`; users are stored in `users`. Both tables live in the same SQLite file, `products.sqlite3` (the filename was kept from the beginning of the exercise).

**File responsibilities**

- `server.js`: Express server, API routes, and home page.
- `knexfile.cjs`: Knex environment configuration.
- `db.js`: creates and exports the Knex instance used by routes.
- `migrations/`: versioned database schema history.
- `seeds/`: repeatable development/demo data.
- `products.sqlite3`: generated local database; do not commit it.

## 2. Prerequisites and initialization

Install a Node.js LTS release, then check that Node and npm are available:

```bash
node --version
npm --version
```

To create a new project:

```bash
mkdir backend-knex-demo
cd backend-knex-demo
npm init -y
npm pkg set type=module
npm pkg set scripts.start="node server.js"
npm install express knex sqlite3
```

The assignment repository already has a project folder. Enter it and run `npm install`. `package-lock.json` records installed versions so they can be reproduced.

## 3. Configure Knex and SQLite

The app uses ES modules (`"type": "module"`), while the Knex CLI loads `knexfile.cjs` as CommonJS. This is intentional:

1. `knexfile.cjs` exports configuration with `module.exports`.
2. `db.js` imports Knex and that configuration.
3. The app's `.js` files use `import` and `export`.

The `./products.sqlite3` filename is relative to the terminal's current working directory. Run commands from `Intro-to-Backend/assigment-week1`.

## 4. Migrations: create and change tables

A migration is a versioned database-schema change. `up` applies it; `down` reverses it. Do not edit an already-applied migration to change the schema; create a new migration instead.

Create migrations:

```bash
npx knex --knexfile knexfile.cjs --env development migrate:make create_products_table
npx knex --knexfile knexfile.cjs --env development migrate:make create_users_table
```

Apply pending migrations:

```bash
npx knex --knexfile knexfile.cjs --env development migrate:latest
```

Knex records completed migrations in `knex_migrations` and uses `knex_migrations_lock` to prevent concurrent migration runs.

Inspect the SQLite schema:

```bash
sqlite3 products.sqlite3 ".tables"
sqlite3 products.sqlite3 ".schema products"
sqlite3 products.sqlite3 ".schema users"
```

`migrate:rollback` reverses the latest migration batch. Use it carefully: dropping tables may lose their data.

## 5. Demo data with a seed

A seed inserts development data. It is separate from a migration, which describes database structure only.

In this project the Knex CLI tried to load a missing `cjs.stub`. The working solution is an ES-module seed file with the `.mjs` extension:

```bash
npx knex --knexfile knexfile.cjs --env development seed:make initial_users -x mjs
npx knex --knexfile knexfile.cjs --env development seed:run
```

The example seed first clears `users`, then inserts six people. Running it again will not create duplicates, but it **deletes existing rows in `users`**. This is a development convenience only; never run this seed against production user data.

Verify the rows:

```bash
sqlite3 products.sqlite3 'SELECT id, name FROM users ORDER BY id;'
```

IDs may keep increasing after the table is cleared: SQLite does not necessarily reset its `AUTOINCREMENT` counter. The row count is still the number of users.

## 6. Connect Knex to the routes

`db.js` exports a shared Knex instance. A route that runs a query should be `async` and use `await`. In Express 5, rejected promises from async handlers are passed to Express error handling.

### Count users in the database

`GET /user-count` queries `users`; it must not count an in-memory JavaScript array. The expected response looks like:

```json
{"count":6}
```

The `/` page calls this route with `fetch` and displays the result using `textContent`.

### Count users: `GET /user-count`

The home page uses this route. It counts SQLite rows rather than counting an in-memory JavaScript array.

```js
app.get("/user-count", async (req, res) => {
  const row = await db("users").count({ count: "id" }).first();
  res.json({ count: Number(row.count) });
});
```

`count` returns an aggregate result; `.first()` retrieves its single row. `Number(...)` ensures `count` is sent as a JSON number.

### Read all products: `GET /products`

```js
app.get("/products", async (req, res) => {
  const products = await db("products").select("*");
  res.json(products);
});
```

`select("*")` reads all columns for all rows. If the table is empty, the response is `200` with `[]`.

### Read one product: `GET /products/:id`

```js
app.get("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Product not found" });
  }

  const product = await db("products").where({ id }).first();
  if (!product) {
    return res.status(404).json({ error: "Product not found" });
  }

  res.json(product);
});
```

`req.params.id` comes from the URL segment. `.where({ id })` filters the query; `.first()` returns one row or `undefined`. A malformed or missing ID produces `404`.

### Create a product: `POST /products`

Send JSON with a non-empty name and integer price:

```json
{"name":"orange","price":35}
```

```js
app.post("/products", async (req, res) => {
  const { name, price } = req.body ?? {};
  if (
    typeof name !== "string" ||
    name.trim() === "" ||
    !Number.isInteger(price)
  ) {
    return res.status(400).json({
      error: "Name must be non-empty and price must be an integer",
    });
  }

  const insertedIds = await db("products").insert({
    name: name.trim(),
    price,
  });
  const product = await db("products")
    .where({ id: insertedIds[0] })
    .first();

  res.status(201).json(product);
});
```

`express.json()` parses the JSON body before the route runs. The database generates `id`; Knex returns the inserted ID, then a query reads the complete row. A successful response is `201 Created`.

### Update a product: `PUT /products/:id`

Here, `PUT` replaces the editable `name` and `price` fields. The ID comes from the URL; the body must contain both validated fields.

```js
app.put("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Product not found" });
  }

  const { name, price } = req.body ?? {};
  if (
    typeof name !== "string" ||
    name.trim() === "" ||
    !Number.isInteger(price)
  ) {
    return res.status(400).json({
      error: "Name must be non-empty and price must be an integer",
    });
  }

  const updatedCount = await db("products")
    .where({ id })
    .update({ name: name.trim(), price });
  if (updatedCount === 0) {
    return res.status(404).json({ error: "Product not found" });
  }

  const product = await db("products").where({ id }).first();
  res.json(product);
});
```

`update()` returns the number of changed rows. A missing product returns `404`; success returns `200` and the updated row.

### Delete a product: `DELETE /products/:id`

```js
app.delete("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Product not found" });
  }

  const deletedCount = await db("products").where({ id }).del();
  if (deletedCount === 0) {
    return res.status(404).json({ error: "Product not found" });
  }

  res.status(204).send();
});
```

`.del()` returns the number of deleted rows. `204 No Content` means deletion succeeded and no response body is sent.

`increments("id")` generates the ID. Do not calculate the next ID in application code.

## 7. Two additional routes to implement

Add these routes to `server.js` **before** `GET /products/:id`. Express checks routes in order; otherwise `search` or `stats` may be treated as the value of `:id`.

### Search products: `GET /products/search?name=ear`

```js
app.get("/products/search", async (req, res) => {
  const name = req.query.name;
  if (typeof name !== "string" || name.trim() === "") {
    return res
      .status(400)
      .json({ error: "A non-empty name query is required" });
  }

  const products = await db("products")
    .where("name", "like", `%${name.trim()}%`)
    .select("*");

  res.json(products);
});
```

`req.query.name` reads the query-string parameter. `%` means “any sequence of characters” around the search term. `GET /products/search?name=ear` finds `pear`. A valid search with no matches returns `200` and `[]`; a missing or blank term returns `400`.

### Get product statistics: `GET /products/stats`

```js
app.get("/products/stats", async (req, res) => {
  const stats = await db("products")
    .count({ productCount: "id" })
    .avg({ averagePrice: "price" })
    .first();

  res.json({
    productCount: Number(stats.productCount),
    averagePrice:
      stats.averagePrice === null ? null : Number(stats.averagePrice),
  });
});
```

`count` and `avg` are calculated in the database with one query. If the table contains prices `20` and `30`, the response is:

```json
{"productCount":2,"averagePrice":25}
```

For an empty table, `productCount` is `0` and `averagePrice` is `null`. `LIKE` behavior depends on database case sensitivity and collation; SQLite generally treats ASCII letters as case-insensitive.

## 8. Start and verify the server

From the `assigment-week1` directory:

```bash
npm install
npx knex --knexfile knexfile.cjs --env development migrate:latest
npx knex --knexfile knexfile.cjs --env development seed:run
npm start
```

The server listens at `http://localhost:3000`. Keep that terminal open. After a code change, restart with `Ctrl+C`, then `npm start`; Node does not reload the file automatically.

`curl` examples (use the ID returned by the POST response):

```bash
curl -i http://localhost:3000/
curl -i http://localhost:3000/user-count
curl -i http://localhost:3000/products

curl -i -X POST http://localhost:3000/products \
  -H "Content-Type: application/json" \
  -d '{"name":"orange","price":35}'

curl -i http://localhost:3000/products/2
curl -i -X PUT http://localhost:3000/products/2 \
  -H "Content-Type: application/json" \
  -d '{"name":"pear","price":30}'
curl -i "http://localhost:3000/products/search?name=ear"
curl -i http://localhost:3000/products/stats
curl -i -X DELETE http://localhost:3000/products/2
```

Expected status codes: `200` for reads/updates, `201` for creation, `204` for successful deletion with no response body, `400` for invalid input, and `404` for a missing resource. Do not repeat a valid `POST` without checking the list: each valid request creates another row.

The project's `npm test` script is still a placeholder. The `curl` commands above are manual smoke tests, not an automated test suite.

## 9. Git, local data, and putting the service into use

Commit `package.json`, `package-lock.json`, `knexfile.cjs`, `db.js`, `server.js`, migrations, and seeds. Ignore `node_modules/` and the local SQLite file:

```gitignore
node_modules/
Intro-to-Backend/assigment-week1/products.sqlite3
```

The SQLite database is a local artifact. The migration is the versioned source used to recreate the tables.

For local use, `npm start` launches Express and the `PORT` environment variable can override port 3000. This SQLite configuration is for learning. Before a real deployment:

1. choose persistent storage appropriate for the host (often PostgreSQL);
2. install its driver, for example `pg`;
3. configure Knex with environment variables, never commit secrets;
4. apply migrations during deployment;
5. do not automatically run the destructive seed against real data;
6. verify logs, errors, backups, and storage persistence.

A local SQLite file may be lost on ephemeral hosting or may not be shared by multiple server instances.

## 10. Troubleshooting encountered in this exercise

- **`No seed files exist`**: Knex does not load `.mjs` by default here. Set `seeds.loadExtensions: [".mjs"]` in `knexfile.cjs`.
- **`cjs.stub` not found**: generate the seed with `seed:make ... -x mjs`.
- **`ReferenceError: HTMLTableRowElement is not defined`**: that is a browser API, not a server variable. Use the local Knex result, such as `userCount.count`.
- **`PUT` returns `404`**: the product does not exist. Create it with `POST`, then use the returned ID; `users` and `products` have independent IDs.
- **An old response appears after editing**: restart Node; the server does not automatically reload.
- **The count is 6**: inspect the seed rows; it contains six names. The count is rows, not the next ID.
- **`products.sqlite3` appears in `git status`**: make sure the `.gitignore` rule targets the file and has no trailing slash.

---

# Annexes de code / Shared code appendix

The following examples show the complete contents of the key files. The two additional GET routes are included in `server.js`.

Les exemples ci-dessous montrent le contenu complet des fichiers clés. Les deux routes GET supplémentaires sont incluses dans `server.js`.

## `package.json`

```json
{
  "name": "assigment-week1",
  "version": "1.0.0",
  "type": "module",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "test": "echo \"Error: no test specified\" && exit 1"
  },
  "dependencies": {
    "express": "^5.3.0",
    "knex": "^3.3.0",
    "sqlite3": "^6.0.1"
  }
}
```

## `.gitignore` (repository root / racine du dépôt)

```gitignore
node_modules/
Intro-to-Backend/assigment-week1/products.sqlite3
```

## `knexfile.cjs`

```js
module.exports = {
  development: {
    client: "sqlite3",
    connection: { filename: "./products.sqlite3" },
    useNullAsDefault: true,
    migrations: { directory: "./migrations" },
    seeds: {
      directory: "./seeds",
      loadExtensions: [".mjs"],
    },
  },
};
```

## `db.js`

```js
import knex from "knex";
import knexConfig from "./knexfile.cjs";

const db = knex(knexConfig.development);

export default db;
```

## `migrations/<timestamp>_create_products_table.cjs`

```js
exports.up = function (knex) {
  return knex.schema.createTable("products", function (table) {
    table.increments("id");
    table.string("name").notNullable();
    table.integer("price").notNullable();
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists("products");
};
```

## `migrations/<timestamp>_create_users_table.cjs`

```js
exports.up = function (knex) {
  return knex.schema.createTable("users", function (table) {
    table.increments("id");
    table.string("name").notNullable();
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists("users");
};
```

## `seeds/initial_users.mjs`

```js
export const seed = async (knex) => {
  await knex("users").del();
  await knex("users").insert([
    { name: "Alice" },
    { name: "Bob" },
    { name: "Charlie" },
    { name: "Morten" },
    { name: "Thierry" },
    { name: "Javara" },
  ]);
};
```

## `server.js`

```js
import express from "express";
import db from "./db.js";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get("/user-count", async (req, res) => {
  const userCount = await db("users").count({ count: "id" }).first();
  res.json({ count: Number(userCount.count) });
});

// Keep static routes before /products/:id.
app.get("/products/search", async (req, res) => {
  const name = req.query.name;
  if (typeof name !== "string" || name.trim() === "") {
    return res.status(400).json({ error: "A non-empty name query is required" });
  }

  const products = await db("products")
    .where("name", "like", `%${name.trim()}%`)
    .select("*");

  res.json(products);
});

app.get("/products/stats", async (req, res) => {
  const stats = await db("products")
    .count({ productCount: "id" })
    .avg({ averagePrice: "price" })
    .first();

  res.json({
    productCount: Number(stats.productCount),
    averagePrice:
      stats.averagePrice === null ? null : Number(stats.averagePrice),
  });
});

app.get("/", (req, res) => {
  res.send(`<!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Users Dashboard</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          background: #f4f6f9;
          color: #222;
          display: grid;
          place-items: center;
          min-height: 100vh;
          margin: 0;
        }
        .card {
          background: white;
          padding: 32px;
          border-radius: 12px;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
          text-align: center;
        }
        .count {
          font-size: 48px;
          font-weight: bold;
          color: #2563eb;
          margin: 16px 0;
        }
      </style>
    </head>
    <body>
      <main class="card">
        <h1>Total Users</h1>
        <div id="user-count" class="count" aria-live="polite">Loading...</div>
        <p>Fetched live from <code>/user-count</code></p>
      </main>
      <script>
        const countElement = document.getElementById("user-count");
        fetch("/user-count")
          .then((response) => {
            if (!response.ok) throw new Error("Request failed");
            return response.json();
          })
          .then((data) => {
            countElement.textContent = data.count;
          })
          .catch(() => {
            countElement.textContent = "Unable to load user count";
          });
      </script>
    </body>
    </html>`);
});

app.get("/products", async (req, res) => {
  const products = await db("products").select("*");
  res.json(products);
});

app.get("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Product not found" });
  }

  const product = await db("products").where({ id }).first();
  if (!product) {
    return res.status(404).json({ error: "Product not found" });
  }

  res.json(product);
});

app.post("/products", async (req, res) => {
  const { name, price } = req.body ?? {};
  if (
    typeof name !== "string" ||
    name.trim() === "" ||
    !Number.isInteger(price)
  ) {
    return res.status(400).json({
      error: "Name must be non-empty and price must be an integer",
    });
  }

  const insertedIds = await db("products").insert({
    name: name.trim(),
    price,
  });

  const createdProduct = await db("products")
    .where({ id: insertedIds[0] })
    .first();

  res.status(201).json(createdProduct);
});

app.put("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Product not found" });
  }

  const { name, price } = req.body ?? {};
  if (
    typeof name !== "string" ||
    name.trim() === "" ||
    !Number.isInteger(price)
  ) {
    return res.status(400).json({
      error: "Name must be non-empty and price must be an integer",
    });
  }

  const updatedCount = await db("products")
    .where({ id })
    .update({ name: name.trim(), price });

  if (updatedCount === 0) {
    return res.status(404).json({ error: "Product not found" });
  }

  const updatedProduct = await db("products").where({ id }).first();
  res.json(updatedProduct);
});

app.delete("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Product not found" });
  }

  const deletedCount = await db("products").where({ id }).del();
  if (deletedCount === 0) {
    return res.status(404).json({ error: "Product not found" });
  }

  res.status(204).send();
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
```

---

## End of handbook / Fin du manuel
