// Connection to the Phase 3 MySQL database (XAMPP defaults: user root, no password).
const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "",
  database: "sports_booking",
  dateStrings: true,        // return DATE/DATETIME as plain text, e.g. "2026-09-28"
  connectionLimit: 10,
});

module.exports = pool;
