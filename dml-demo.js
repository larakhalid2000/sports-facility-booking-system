// Phase 4 — the four DML commands on their own, printed in the terminal.
// Run:  node dml-demo.js     (adds a test sport, changes it, shows it, then deletes it again)
const db = require("./db");

async function main() {
  // 1. INSERT — add a new sport
  const [ins] = await db.query(
    "INSERT INTO sports (sport_name, description) VALUES (?, ?)", ["Volleyball", "Indoor volleyball court"]);
  console.log(`\n1) INSERT  -> new sport_id = ${ins.insertId}, rows affected = ${ins.affectedRows}`);

  // 2. SELECT — read the sports table
  const [rows] = await db.query("SELECT sport_id, sport_name, description FROM sports ORDER BY sport_id");
  console.log("\n2) SELECT  -> all sports");
  console.table(rows);

  // 3. UPDATE — change the new sport's description
  const [upd] = await db.query(
    "UPDATE sports SET description = ? WHERE sport_id = ?", ["Indoor and beach volleyball", ins.insertId]);
  const [[after]] = await db.query("SELECT * FROM sports WHERE sport_id = ?", [ins.insertId]);
  console.log(`\n3) UPDATE  -> rows changed = ${upd.changedRows}, description is now "${after.description}"`);

  // 4. DELETE — remove the test sport again
  const [del] = await db.query("DELETE FROM sports WHERE sport_id = ?", [ins.insertId]);
  const [[count]] = await db.query("SELECT COUNT(*) AS total FROM sports");
  console.log(`\n4) DELETE  -> rows deleted = ${del.affectedRows}, sports left = ${count.total}\n`);

  await db.end();
}

main().catch(err => { console.error("Error:", err.message); process.exit(1); });
