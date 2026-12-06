# Sports Facility Booking System

A full-stack web application that lets members of a sports complex check real-time availability, book a time slot online and manage their reservations — replacing paper diaries and phone bookings that cause double-bookings and lost staff time.

**Course:** IS311 Web Development — Prince Sultan University (Fall 2026)
**Team:** Maha Ibrahim bin Askar · Lara AlKahtani · Rana Yousef

---

## Screenshots

| Home | Facilities |
|---|---|
| ![Home page](screenshots/home.png) | ![Facilities with filters](screenshots/facilities.png) |

| Facility details and live time slots | Admin dashboard |
|---|---|
| ![Facility details](screenshots/facility-details.png) | ![Admin dashboard](screenshots/admin-dashboard.png) |

*Shown with the sample data from `sports_booking.sql`.*

## Features

**Members**
- Register, log in and log out (passwords hashed with `scrypt` + salt, server-side sessions)
- Browse and filter facilities by sport, date, location and price
- Colour-coded time-slot grid (available / booked / selected) and instant booking with payment method
- *My Reservations*: view, cancel and review bookings · *My Profile*: update name, phone and password

**Administrators**
- Role-protected dashboard (roles are checked on the server, so they cannot be faked from the browser)
- Live statistics and most-booked facilities
- Manage all bookings (confirm / complete / cancel) and add, edit or remove facilities
- Read messages sent through the contact form

## Tech stack

| Layer | Technologies |
|---|---|
| Front end | HTML5, CSS3, Bootstrap, JavaScript (fetch API) |
| Back end | Node.js, Express, express-session |
| Database | MySQL (via XAMPP), mysql2 |
| Tools | Visual Studio Code, XAMPP, phpMyAdmin |

**Database:** 8 related tables — `users`, `sports`, `facilities`, `time_slots`, `bookings`, `payments`, `reviews`, `contact_messages`.
**API:** ~25 REST endpoints covering SELECT, INSERT, UPDATE and DELETE operations.

## Project phases

1. Website description, sitemap and full wireframes
2. Static responsive pages (HTML, CSS, Bootstrap)
3. Relational database design in MySQL
4. Node.js / Express API connecting the pages to the database
5. Complete website: accounts, roles, profile, admin dashboard and contact messages

## How to run

1. Start **MySQL** in the XAMPP Control Panel.
2. In phpMyAdmin → SQL tab, run `sports_booking.sql` (creates the database with sample data).
3. In this folder run `npm install`, then `npm start`.
4. Open http://localhost:3000

Demo accounts (sample data only):
- Member: `sara@example.com` / `Member@123`
- Admin: `admin@sportsbook.com` / `Admin@123`

If your MySQL root user has a password, set it in `db.js`. Optional: `node dml-demo.js` runs one SELECT, INSERT, UPDATE and DELETE in the terminal.

## Structure

```
server.js            Express routes and SQL
db.js                MySQL connection settings
sports_booking.sql   database schema + sample data
dml-demo.js          stand-alone DML demo
public/              website pages, css/, js/ (one script per page), vendor/ (Bootstrap)
```
