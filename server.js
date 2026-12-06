// Sports Facility Booking System — Phase 5: Node.js + Express + MySQL
// Serves the Phase 2 website from /public and gives it a JSON API that runs
// SELECT, INSERT, UPDATE and DELETE commands on the Phase 3 database.
const express = require("express");
const path = require("path");
const crypto = require("crypto");
const session = require("express-session");
const db = require("./db");

const app = express();
const PORT = 3000;
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex"),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", maxAge: 8 * 60 * 60 * 1000 },   // 8 hours
}));
app.use(express.static(path.join(__dirname, "public")));

// Lets every route use async/await; any database error becomes a JSON error message.
const route = fn => (req, res) => fn(req, res).catch(err => {
  if (err.status) return res.status(err.status).json({ error: err.message });
  const message = dbProblem(err);
  console.error(message);
  res.status(500).json({ error: message });
});

// Plain-language explanation of the common setup problems
function dbProblem(err) {
  if (err.code === "ECONNREFUSED") return "Cannot connect to MySQL. Start MySQL in the XAMPP Control Panel, then reload the page.";
  if (err.code === "ER_BAD_DB_ERROR") return "The sports_booking database does not exist. Import sports_booking.sql in phpMyAdmin.";
  if (err.code === "ER_ACCESS_DENIED_ERROR") return "MySQL refused the login. Check the user and password in db.js.";
  return "Database error: " + (err.message || err.code);
}
const fail = (status, message) => Object.assign(new Error(message), { status });


/* =====================================================================
   ACCOUNTS (Phase 5): passwords are stored as salt:hash, never as plain text
   ===================================================================== */

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  return salt + ":" + crypto.scryptSync(password, salt, 64).toString("hex");
}
function passwordMatches(password, stored) {
  const [salt, hash] = stored.split(":");
  if (!hash) return false;
  const given = Buffer.from(hashPassword(password, salt).split(":")[1], "hex");
  return crypto.timingSafeEqual(given, Buffer.from(hash, "hex"));
}
const publicUser = u => ({ user_id: u.user_id, full_name: u.full_name, email: u.email, phone: u.phone, role: u.role });

// Route guards: the role is read from the server-side session, so a user cannot fake it
function requireLogin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: "Please log in first" });
  next();
}
function requireAdmin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: "Please log in first" });
  if (req.session.user.role !== "admin") return res.status(403).json({ error: "Only an administrator can do this" });
  next();
}
// A booking may be changed only by its owner or an administrator
function checkOwner(req, booking) {
  if (req.session.user.role !== "admin" && booking.user_id !== req.session.user.user_id) throw fail(403, "This is not your booking");
}

app.post("/api/register", route(async (req, res) => {
  const full_name = String(req.body.full_name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const { password, phone } = req.body;
  if (!full_name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw fail(400, "Please enter your name and a valid email");
  if (String(password || "").length < 8) throw fail(400, "The password must have at least 8 characters");
  try {
    const [r] = await db.query(
      "INSERT INTO users (full_name, email, phone, password_hash) VALUES (?, ?, ?, ?)",
      [full_name, email, phone || null, hashPassword(password)]);
    req.session.user = { user_id: r.insertId, full_name, email, phone: phone || null, role: "member" };
    res.status(201).json(req.session.user);
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") throw fail(409, "An account with this email already exists. Please log in.");
    throw err;
  }
}));

app.post("/api/login", route(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const [[user]] = await db.query("SELECT * FROM users WHERE email = ?", [email]);
  // Same message for both cases, so the form does not reveal which emails have accounts
  if (!user || !passwordMatches(String(req.body.password || ""), user.password_hash)) throw fail(400, "Wrong email or password");
  req.session.user = publicUser(user);
  res.json(req.session.user);
}));

app.post("/api/logout", (req, res) => req.session.destroy(() => res.json({ message: "Logged out" })));

app.get("/api/me", (req, res) => res.json({ user: req.session.user || null }));

// Profile: change name and phone, and the password if the current one is given
app.put("/api/me", requireLogin, route(async (req, res) => {
  const me = req.session.user;
  const full_name = String(req.body.full_name || "").trim();
  if (!full_name) throw fail(400, "Please enter your name");
  const { phone, current_password, new_password } = req.body;
  if (new_password) {
    if (new_password.length < 8) throw fail(400, "The new password must have at least 8 characters");
    const [[row]] = await db.query("SELECT password_hash FROM users WHERE user_id = ?", [me.user_id]);
    if (!passwordMatches(String(current_password || ""), row.password_hash)) throw fail(400, "The current password is not correct");
    await db.query("UPDATE users SET password_hash = ? WHERE user_id = ?", [hashPassword(new_password), me.user_id]);
  }
  await db.query("UPDATE users SET full_name = ?, phone = ? WHERE user_id = ?", [full_name, phone || null, me.user_id]);
  req.session.user = { ...me, full_name, phone: phone || null };
  res.json(req.session.user);
}));


/* =====================================================================
   SELECT
   ===================================================================== */

// All sports (fills the "Sport Type" filter)
app.get("/api/sports", route(async (req, res) => {
  const [rows] = await db.query("SELECT sport_id, sport_name FROM sports ORDER BY sport_name");
  res.json(rows);
}));

// Facilities with optional filters: ?q=name&sport=1&location=North Wing&maxPrice=30&all=1
app.get("/api/facilities", route(async (req, res) => {
  const { q, sport, location, maxPrice, all } = req.query;
  let sql = `SELECT f.facility_id, f.facility_name, f.location, f.capacity, f.price_per_hour,
                    f.is_indoor, f.status, s.sport_id, s.sport_name,
                    ROUND(AVG(r.rating), 1) AS avg_rating, COUNT(r.review_id) AS review_count
             FROM facilities f
             JOIN sports s ON s.sport_id = f.sport_id
             LEFT JOIN reviews r ON r.facility_id = f.facility_id
             WHERE 1 = 1`;
  const params = [];
  if (!all) { sql += " AND f.status = 'Active'"; }
  if (q) { sql += " AND f.facility_name LIKE ?"; params.push(`%${q}%`); }
  if (sport) { sql += " AND f.sport_id = ?"; params.push(sport); }
  if (location) { sql += " AND f.location = ?"; params.push(location); }
  if (maxPrice) { sql += " AND f.price_per_hour <= ?"; params.push(maxPrice); }
  sql += " GROUP BY f.facility_id ORDER BY f.facility_id";
  const [rows] = await db.query(sql, params);
  res.json(rows);
}));

// One facility with its reviews (facility-details page)
app.get("/api/facilities/:id", route(async (req, res) => {
  const [[facility]] = await db.query(
    `SELECT f.*, s.sport_name FROM facilities f JOIN sports s ON s.sport_id = f.sport_id
     WHERE f.facility_id = ?`, [req.params.id]);
  if (!facility) throw fail(404, "Facility not found");
  const [reviews] = await db.query(
    `SELECT r.review_id, r.rating, r.comment, r.review_date, u.full_name
     FROM reviews r JOIN users u ON u.user_id = r.user_id
     WHERE r.facility_id = ? ORDER BY r.review_date DESC`, [req.params.id]);
  res.json({ ...facility, reviews });
}));

// Time slots of a facility on a date (?date=2026-11-02).
// The day's one-hour slots (08:00–20:00) are created the first time someone opens that date.
app.get("/api/facilities/:id/slots", route(async (req, res) => {
  const { date } = req.query;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) throw fail(400, "Please choose a date");
  const [[facility]] = await db.query("SELECT status FROM facilities WHERE facility_id = ?", [req.params.id]);
  if (!facility) throw fail(404, "Facility not found");
  if (facility.status === "Active") {
    const hours = [];
    for (let h = 8; h < 20; h++) hours.push([req.params.id, date, `${h}:00`, `${h + 1}:00`]);
    // INSERT IGNORE skips slots that already exist (UNIQUE facility_id + slot_date + start_time)
    await db.query("INSERT IGNORE INTO time_slots (facility_id, slot_date, start_time, end_time) VALUES ?", [hours]);
  }
  const [slots] = await db.query(
    `SELECT slot_id, TIME_FORMAT(start_time, '%H:%i') AS start_time, TIME_FORMAT(end_time, '%H:%i') AS end_time, status
     FROM time_slots WHERE facility_id = ? AND slot_date = ? ORDER BY start_time`, [req.params.id, date]);
  res.json(slots);
}));

// One slot with its facility (order summary on the booking page)
app.get("/api/slots/:id", route(async (req, res) => {
  const [[slot]] = await db.query(
    `SELECT t.slot_id, t.slot_date, TIME_FORMAT(t.start_time, '%H:%i') AS start_time,
            TIME_FORMAT(t.end_time, '%H:%i') AS end_time, t.status,
            f.facility_id, f.facility_name, f.location, f.price_per_hour, s.sport_name
     FROM time_slots t
     JOIN facilities f ON f.facility_id = t.facility_id
     JOIN sports s ON s.sport_id = f.sport_id
     WHERE t.slot_id = ?`, [req.params.id]);
  if (!slot) throw fail(404, "Time slot not found");
  res.json(slot);
}));

// The logged-in user's bookings (my-reservations page)
app.get("/api/bookings", requireLogin, route(async (req, res) => {
  const [rows] = await db.query(
    `SELECT b.booking_id, b.booking_ref, b.num_people, b.total_amount, b.status, b.booked_at,
            t.slot_date, TIME_FORMAT(t.start_time, '%H:%i') AS start_time, TIME_FORMAT(t.end_time, '%H:%i') AS end_time,
            f.facility_name, p.method, p.payment_status, t.slot_date < CURDATE() AS is_past
     FROM bookings b
     JOIN time_slots t ON t.slot_id = b.slot_id
     JOIN facilities f ON f.facility_id = t.facility_id
     LEFT JOIN payments p ON p.booking_id = b.booking_id
     WHERE b.user_id = ?
     ORDER BY t.slot_date DESC, t.start_time DESC`, [req.session.user.user_id]);
  res.json(rows);
}));


/* =====================================================================
   INSERT
   ===================================================================== */

// Make a booking. Runs as one transaction so the slot can never be booked twice:
// INSERT the booking and its payment for the logged-in user, UPDATE the slot to Booked.
app.post("/api/bookings", requireLogin, route(async (req, res) => {
  const { slot_id, num_people, special_requests, method } = req.body;
  if (!slot_id) throw fail(400, "Please choose a time slot");
  const user = req.session.user;
  const payMethod = method === "Card" ? "Card" : "Pay at Venue";

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [[slot]] = await conn.query(
      `SELECT t.slot_id, t.status, t.slot_date, t.slot_date < CURDATE() AS is_past, f.price_per_hour, f.status AS facility_status
       FROM time_slots t JOIN facilities f ON f.facility_id = t.facility_id
       WHERE t.slot_id = ? FOR UPDATE`, [slot_id]);
    if (!slot) throw fail(404, "Time slot not found");
    if (slot.is_past) throw fail(409, "This date has already passed");
    if (slot.status !== "Available") throw fail(409, "Sorry, this time slot has just been booked");
    if (slot.facility_status !== "Active") throw fail(409, "This facility is under maintenance");

    const ref = "BK-" + String(Date.now()).slice(-6);
    const status = payMethod === "Card" ? "Confirmed" : "Pending";
    const [b] = await conn.query(
      `INSERT INTO bookings
         (booking_ref, user_id, slot_id, num_people, special_requests, total_amount, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [ref, user.user_id, slot_id, num_people || 1, special_requests || null, slot.price_per_hour, status]);

    const paid = payMethod === "Card";
    await conn.query(
      `INSERT INTO payments (booking_id, amount, method, payment_status, paid_at)
       VALUES (?, ?, ?, ?, ?)`,
      [b.insertId, slot.price_per_hour, payMethod, paid ? "Paid" : "Unpaid", paid ? new Date() : null]);

    await conn.query("UPDATE time_slots SET status = 'Booked' WHERE slot_id = ?", [slot_id]);

    await conn.commit();
    res.status(201).json({
      booking_id: b.insertId, booking_ref: ref, status: status, total_amount: slot.price_per_hour,
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

// Add a review for a facility (the logged-in user)
app.post("/api/reviews", requireLogin, route(async (req, res) => {
  const { facility_id, rating, comment } = req.body;
  const user = req.session.user;
  if (!(rating >= 1 && rating <= 5)) throw fail(400, "Rating must be between 1 and 5");
  const [r] = await db.query(
    "INSERT INTO reviews (user_id, facility_id, rating, comment, review_date) VALUES (?, ?, ?, ?, CURDATE())",
    [user.user_id, facility_id, rating, comment || null]);
  res.status(201).json({ review_id: r.insertId });
}));

// Admin: add a new facility
app.post("/api/facilities", requireAdmin, route(async (req, res) => {
  const { sport_id, facility_name, location, capacity, price_per_hour, is_indoor } = req.body;
  if (!sport_id || !facility_name || !location) throw fail(400, "Sport, name and location are required");
  if (!(price_per_hour > 0)) throw fail(400, "Price per hour must be more than 0");
  const [r] = await db.query(
    `INSERT INTO facilities (sport_id, facility_name, location, capacity, price_per_hour, is_indoor)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [sport_id, facility_name, location, capacity || 1, price_per_hour, is_indoor ? 1 : 0]);
  res.status(201).json({ facility_id: r.insertId });
}));


/* =====================================================================
   UPDATE
   ===================================================================== */

// Cancel a booking: the booking becomes Cancelled, the slot is free again, a card payment is refunded
app.put("/api/bookings/:id/cancel", requireLogin, route(async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[booking]] = await conn.query(
      "SELECT booking_id, user_id, slot_id, status FROM bookings WHERE booking_id = ? FOR UPDATE", [req.params.id]);
    if (!booking) throw fail(404, "Booking not found");
    checkOwner(req, booking);
    if (!["Confirmed", "Pending"].includes(booking.status)) throw fail(409, `A ${booking.status} booking cannot be cancelled`);

    await conn.query("UPDATE bookings SET status = 'Cancelled', cancelled_at = NOW() WHERE booking_id = ?", [booking.booking_id]);
    await conn.query("UPDATE time_slots SET status = 'Available' WHERE slot_id = ?", [booking.slot_id]);
    await conn.query(
      "UPDATE payments SET payment_status = 'Refunded' WHERE booking_id = ? AND payment_status = 'Paid'", [booking.booking_id]);

    await conn.commit();
    res.json({ message: "Booking cancelled" });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

// Admin: change a facility's price and status (Active / Maintenance)
app.put("/api/facilities/:id", requireAdmin, route(async (req, res) => {
  const { price_per_hour, status } = req.body;
  if (!(price_per_hour > 0)) throw fail(400, "Price per hour must be more than 0");
  if (!["Active", "Maintenance"].includes(status)) throw fail(400, "Status must be Active or Maintenance");
  const [r] = await db.query(
    "UPDATE facilities SET price_per_hour = ?, status = ? WHERE facility_id = ?",
    [price_per_hour, status, req.params.id]);
  if (r.affectedRows === 0) throw fail(404, "Facility not found");
  res.json({ message: "Facility updated" });
}));


/* =====================================================================
   DELETE
   ===================================================================== */

// Remove a cancelled booking from the history (its payment row goes first because of the foreign key)
app.delete("/api/bookings/:id", requireLogin, route(async (req, res) => {
  const [[booking]] = await db.query("SELECT user_id, status FROM bookings WHERE booking_id = ?", [req.params.id]);
  if (!booking) throw fail(404, "Booking not found");
  checkOwner(req, booking);
  if (booking.status !== "Cancelled") throw fail(409, "Only cancelled bookings can be deleted. Cancel it first.");
  await db.query("DELETE FROM payments WHERE booking_id = ?", [req.params.id]);
  await db.query("DELETE FROM bookings WHERE booking_id = ?", [req.params.id]);
  res.json({ message: "Booking deleted" });
}));

// Admin: delete a facility. MySQL refuses if it still has time slots or reviews (foreign keys).
app.delete("/api/facilities/:id", requireAdmin, route(async (req, res) => {
  try {
    const [r] = await db.query("DELETE FROM facilities WHERE facility_id = ?", [req.params.id]);
    if (r.affectedRows === 0) throw fail(404, "Facility not found");
    res.json({ message: "Facility deleted" });
  } catch (err) {
    if (err.code === "ER_ROW_IS_REFERENCED_2") {
      throw fail(409, "This facility has time slots or reviews, so it cannot be deleted. Set it to Maintenance instead.");
    }
    throw err;
  }
}));


/* =====================================================================
   CONTACT MESSAGES AND ADMIN DASHBOARD (Phase 5)
   ===================================================================== */

app.post("/api/messages", route(async (req, res) => {
  const { sender_name, email, subject, message } = req.body;
  if (!sender_name || !email || !message) throw fail(400, "Name, email and message are required");
  const [r] = await db.query(
    "INSERT INTO contact_messages (sender_name, email, subject, message) VALUES (?, ?, ?, ?)",
    [sender_name, email, subject || "General question", message]);
  res.status(201).json({ message_id: r.insertId });
}));

app.get("/api/admin/summary", requireAdmin, route(async (req, res) => {
  const [[totals]] = await db.query(
    `SELECT (SELECT COUNT(*) FROM users WHERE role = 'member') AS members,
            (SELECT COUNT(*) FROM facilities WHERE status = 'Active') AS active_facilities,
            (SELECT COUNT(*) FROM bookings WHERE status IN ('Confirmed', 'Pending')) AS active_bookings,
            (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE payment_status = 'Paid') AS revenue,
            (SELECT COUNT(*) FROM contact_messages WHERE status = 'New') AS new_messages`);
  const [popular] = await db.query(
    `SELECT f.facility_name, COUNT(b.booking_id) AS bookings
     FROM facilities f
     LEFT JOIN time_slots t ON t.facility_id = f.facility_id
     LEFT JOIN bookings b ON b.slot_id = t.slot_id AND b.status <> 'Cancelled'
     GROUP BY f.facility_id ORDER BY bookings DESC, f.facility_name LIMIT 5`);
  res.json({ ...totals, popular });
}));

app.get("/api/admin/bookings", requireAdmin, route(async (req, res) => {
  const [rows] = await db.query(
    `SELECT b.booking_id, b.booking_ref, b.status, b.total_amount, u.full_name, u.email, f.facility_name, t.slot_date,
            TIME_FORMAT(t.start_time, '%H:%i') AS start_time, p.payment_status
     FROM bookings b
     JOIN users u ON u.user_id = b.user_id
     JOIN time_slots t ON t.slot_id = b.slot_id
     JOIN facilities f ON f.facility_id = t.facility_id
     LEFT JOIN payments p ON p.booking_id = b.booking_id
     ORDER BY t.slot_date DESC, t.start_time DESC`);
  res.json(rows);
}));

// Admin: confirm a pending booking (its payment is received at the venue) or mark a booking as completed
app.put("/api/admin/bookings/:id/status", requireAdmin, route(async (req, res) => {
  const { status } = req.body;
  if (!["Confirmed", "Completed"].includes(status)) throw fail(400, "Status must be Confirmed or Completed");
  const [r] = await db.query(
    "UPDATE bookings SET status = ? WHERE booking_id = ? AND status IN ('Pending', 'Confirmed')", [status, req.params.id]);
  if (r.affectedRows === 0) throw fail(409, "This booking cannot be changed");
  await db.query(
    "UPDATE payments SET payment_status = 'Paid', paid_at = NOW() WHERE booking_id = ? AND payment_status = 'Unpaid'", [req.params.id]);
  res.json({ message: "Booking updated" });
}));

app.get("/api/messages", requireAdmin, route(async (req, res) => {
  const [rows] = await db.query("SELECT * FROM contact_messages ORDER BY sent_at DESC");
  res.json(rows);
}));
app.put("/api/messages/:id/read", requireAdmin, route(async (req, res) => {
  await db.query("UPDATE contact_messages SET status = 'Read' WHERE message_id = ?", [req.params.id]);
  res.json({ message: "Marked as read" });
}));
app.delete("/api/messages/:id", requireAdmin, route(async (req, res) => {
  await db.query("DELETE FROM contact_messages WHERE message_id = ?", [req.params.id]);
  res.json({ message: "Message deleted" });
}));


app.listen(PORT, () => console.log(`SportsBook running at http://localhost:${PORT}`));
