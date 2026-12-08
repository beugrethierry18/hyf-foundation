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
