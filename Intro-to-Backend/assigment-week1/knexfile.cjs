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
