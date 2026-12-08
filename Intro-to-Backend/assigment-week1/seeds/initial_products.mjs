export const seed = async (knex) => {
  await knex("products").del();

  await knex("products").insert([
    { name: "Clavier", price: 49 },
    { name: "Souris", price: 25 },
  ]);
};
