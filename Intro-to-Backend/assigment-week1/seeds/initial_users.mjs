export const seed = async (knex) => {
  // Deletes ALL existing entries
  await knex("users").del();

  // Inserts seed entries
  await knex("users").insert([
    { name: "Alice" },
    { name: "Bob" },
    { name: "Charlie" },
    { name: "Morten" },
    { name: "Thierry" },
    { name: "Javara" },
  ]);
};
