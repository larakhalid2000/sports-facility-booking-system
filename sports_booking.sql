-- =====================================================================
--  Sports Facility Booking System — Phase 3: Database (MySQL)
--  IS 311 Web Development
--  Creates the database, 7 related tables, and sample data
--  (at least 5 rows per table).
--  Run in phpMyAdmin (SQL tab) or:  mysql -u root < sports_booking.sql
-- =====================================================================

DROP DATABASE IF EXISTS sports_booking;
CREATE DATABASE sports_booking CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE sports_booking;

-- ---------------------------------------------------------------------
-- 1. users — people who book facilities (members) and staff (admins)
-- ---------------------------------------------------------------------
CREATE TABLE users (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  phone         VARCHAR(20),
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('member','admin') NOT NULL DEFAULT 'member',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. sports — the type of sport a facility is used for
-- ---------------------------------------------------------------------
CREATE TABLE sports (
  sport_id    INT AUTO_INCREMENT PRIMARY KEY,
  sport_name  VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. facilities — courts, grounds and pools that can be booked
-- ---------------------------------------------------------------------
CREATE TABLE facilities (
  facility_id    INT AUTO_INCREMENT PRIMARY KEY,
  sport_id       INT NOT NULL,
  facility_name  VARCHAR(100) NOT NULL,
  location       VARCHAR(100) NOT NULL,
  capacity       INT NOT NULL,
  price_per_hour DECIMAL(6,2) NOT NULL,
  is_indoor      BOOLEAN NOT NULL DEFAULT TRUE,
  status         ENUM('Active','Maintenance') NOT NULL DEFAULT 'Active',
  CONSTRAINT fk_facility_sport FOREIGN KEY (sport_id) REFERENCES sports(sport_id),
  CONSTRAINT chk_price CHECK (price_per_hour > 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. time_slots — one-hour slots per facility per date (availability)
-- ---------------------------------------------------------------------
CREATE TABLE time_slots (
  slot_id     INT AUTO_INCREMENT PRIMARY KEY,
  facility_id INT NOT NULL,
  slot_date   DATE NOT NULL,
  start_time  TIME NOT NULL,
  end_time    TIME NOT NULL,
  status      ENUM('Available','Booked') NOT NULL DEFAULT 'Available',
  CONSTRAINT fk_slot_facility FOREIGN KEY (facility_id) REFERENCES facilities(facility_id),
  CONSTRAINT uq_slot UNIQUE (facility_id, slot_date, start_time),  -- no double slots
  CONSTRAINT chk_time CHECK (end_time > start_time)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. bookings — a user's reservation of a time slot
-- ---------------------------------------------------------------------
CREATE TABLE bookings (
  booking_id       INT AUTO_INCREMENT PRIMARY KEY,
  booking_ref      VARCHAR(12) NOT NULL UNIQUE,
  user_id          INT NOT NULL,
  slot_id          INT NOT NULL,
  num_people       INT NOT NULL DEFAULT 1,
  special_requests VARCHAR(255),
  total_amount     DECIMAL(8,2) NOT NULL,
  status           ENUM('Confirmed','Pending','Cancelled','Completed') NOT NULL DEFAULT 'Pending',
  booked_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  cancelled_at     DATETIME NULL,
  CONSTRAINT fk_booking_user FOREIGN KEY (user_id) REFERENCES users(user_id),
  CONSTRAINT fk_booking_slot FOREIGN KEY (slot_id) REFERENCES time_slots(slot_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 6. payments — payment record for each booking (one-to-one)
-- ---------------------------------------------------------------------
CREATE TABLE payments (
  payment_id     INT AUTO_INCREMENT PRIMARY KEY,
  booking_id     INT NOT NULL UNIQUE,
  amount         DECIMAL(8,2) NOT NULL,
  method         ENUM('Pay at Venue','Card') NOT NULL,
  payment_status ENUM('Paid','Unpaid','Refunded') NOT NULL DEFAULT 'Unpaid',
  paid_at        DATETIME NULL,
  CONSTRAINT fk_payment_booking FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 7. reviews — ratings users leave for facilities
-- ---------------------------------------------------------------------
CREATE TABLE reviews (
  review_id   INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  facility_id INT NOT NULL,
  rating      TINYINT NOT NULL,
  comment     VARCHAR(255),
  review_date DATE NOT NULL,
  CONSTRAINT fk_review_user FOREIGN KEY (user_id) REFERENCES users(user_id),
  CONSTRAINT fk_review_facility FOREIGN KEY (facility_id) REFERENCES facilities(facility_id),
  CONSTRAINT chk_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB;

-- =====================================================================
--  SAMPLE DATA
-- =====================================================================

INSERT INTO users (full_name, email, phone, password_hash, role, created_at) VALUES
('Sara Ahmed',   'sara@example.com',   '0551234501', '11d946e72cd92080de58790e00147171:92cece768aa806d2ea76bca5f9096e427b555af43eea508ece16fe135214865cc79993152cf358d620643b9ee74b0bc3bc1dc98397c53fa6461b63b594f256c3', 'member', '2026-08-01 10:15:00'),
('Ali Khan',     'ali@example.com',    '0551234502', '7647cc04df07705ad22a424e6c6166aa:09d49479f16a043444788b6414cc48607342886526aa3e18638ca6c466d62db25dcc368d5f38a7141b37757729facc8f06072b96e613bb4fc35e9307c26519ae', 'member', '2026-08-03 14:20:00'),
('Noura Saleh',  'noura@example.com',  '0551234503', 'a20ee0709c5594af0e671743c27954c8:9ba6d95683d032b319b66f296178aa332ee054f7c8acf0e6ce75ed20eb2799ca6bbf67759f1cd958109f359d7d6133fb3202b4b81cb6f7d6ac7a146cd10556d4', 'member', '2026-08-10 09:05:00'),
('Omar Haddad',  'omar@example.com',   '0551234504', 'f5ec162675bf95903d25097f3e4f6e45:1094a2fab93cfab70e7c1d924e204d813eea337ba34cc91bfcd9df43443ae1f952c2a3e542945a216afbd4b0076d311e7a8680e479678f1d80b825d8a84df6e5', 'member', '2026-08-15 18:40:00'),
('Huda Rashid',  'huda@example.com',   '0551234505', '9ddf8d09935d31b83245a8a9a0072ca4:a0a8d74120931df085541ff330cd560bc4ee8589c20798ecfc2aac4eda8b93ee797a7a0b7e53a3130540427ad05d372e324c891b4f63aba7bc6edcccff83a438', 'member', '2026-08-20 11:30:00'),
('Admin User',   'admin@sportsbook.com','0551234500','d4d80e1a93914601dac581720e0f15a9:ae9699226635648303ce245684c28c020bf1bdd94ffb13ca115b2bf2b6f805c7a43948e926fd60aa620b8bafd14352d5633777dfff035c0728aac3ee0bdd3506', 'admin',  '2026-07-25 08:00:00');

INSERT INTO sports (sport_name, description) VALUES
('Basketball', 'Indoor court games and training'),
('Football',   'Full-size and five-a-side pitches'),
('Tennis',     'Outdoor hard courts'),
('Swimming',   'Lane swimming in the indoor pool'),
('Badminton',  'Indoor badminton courts');

INSERT INTO facilities (sport_id, facility_name, location, capacity, price_per_hour, is_indoor, status) VALUES
(1, 'Indoor Basketball Court', 'Main Sports Complex', 20, 20.00, TRUE,  'Active'),
(2, 'Football Ground A',       'North Wing',          22, 45.00, FALSE, 'Active'),
(3, 'Tennis Court 3',          'Main Sports Complex',  4, 15.00, FALSE, 'Active'),
(4, 'Swimming Pool - Lane 2',  'Aquatic Centre',       6, 10.00, TRUE,  'Active'),
(5, 'Badminton Hall',          'North Wing',           4, 12.00, TRUE,  'Active'),
(2, 'Football Ground B',       'North Wing',          22, 40.00, FALSE, 'Maintenance');

INSERT INTO time_slots (facility_id, slot_date, start_time, end_time, status) VALUES
(1, '2026-09-28', '11:00', '12:00', 'Booked'),     -- 1  BK-10427
(3, '2026-09-30', '17:00', '18:00', 'Booked'),     -- 2  BK-10391
(2, '2026-10-02', '19:00', '20:00', 'Booked'),     -- 3  BK-10355
(1, '2026-09-10', '10:00', '11:00', 'Booked'),     -- 4  BK-10120
(4, '2026-09-05', '08:00', '09:00', 'Booked'),     -- 5  BK-10088
(3, '2026-08-28', '16:00', '17:00', 'Available'),  -- 6  freed by cancelled BK-10041
(5, '2026-10-01', '18:00', '19:00', 'Booked'),     -- 7  BK-10450
(1, '2026-09-28', '08:00', '09:00', 'Available'),
(1, '2026-09-28', '09:00', '10:00', 'Available'),
(1, '2026-09-28', '12:00', '13:00', 'Available'),
(2, '2026-10-02', '17:00', '18:00', 'Available'),
(3, '2026-09-30', '18:00', '19:00', 'Available');

INSERT INTO bookings (booking_ref, user_id, slot_id, num_people, special_requests, total_amount, status, booked_at, cancelled_at) VALUES
('BK-10427', 1, 1, 1, NULL,                  20.00, 'Confirmed', '2026-09-20 12:00:00', NULL),
('BK-10391', 1, 2, 2, 'Need racket rental',  15.00, 'Confirmed', '2026-09-21 09:30:00', NULL),
('BK-10355', 1, 3, 10,'Team practice',       45.00, 'Pending',   '2026-09-22 16:45:00', NULL),
('BK-10120', 1, 4, 1, NULL,                  20.00, 'Completed', '2026-09-01 08:10:00', NULL),
('BK-10088', 1, 5, 1, NULL,                  10.00, 'Completed', '2026-08-30 19:00:00', NULL),
('BK-10041', 1, 6, 2, NULL,                  15.00, 'Cancelled', '2026-08-20 13:25:00', '2026-08-25 10:00:00'),
('BK-10450', 2, 7, 4, 'Bring shuttlecocks',  12.00, 'Confirmed', '2026-09-25 17:05:00', NULL);

INSERT INTO payments (booking_id, amount, method, payment_status, paid_at) VALUES
(1, 20.00, 'Pay at Venue', 'Unpaid',   NULL),
(2, 15.00, 'Card',         'Paid',     '2026-09-21 09:31:00'),
(3, 45.00, 'Pay at Venue', 'Unpaid',   NULL),
(4, 20.00, 'Card',         'Paid',     '2026-09-01 08:11:00'),
(5, 10.00, 'Pay at Venue', 'Paid',     '2026-09-05 08:00:00'),
(6, 15.00, 'Card',         'Refunded', '2026-08-20 13:26:00'),
(7, 12.00, 'Card',         'Paid',     '2026-09-25 17:06:00');

INSERT INTO reviews (user_id, facility_id, rating, comment, review_date) VALUES
(2, 1, 5, 'Great court, clean and well maintained. Booking was easy!', '2026-09-12'),
(1, 4, 4, 'Pool was clean; lane was a bit busy.',                      '2026-09-06'),
(3, 3, 5, 'Excellent surface and lighting.',                           '2026-09-15'),
(4, 2, 4, 'Good pitch, changing rooms could be bigger.',               '2026-09-18'),
(5, 5, 3, 'Nice hall but the nets need replacing.',                    '2026-09-20');

-- ---------------------------------------------------------------------
-- 8. contact_messages — added in Phase 5: messages sent from the Contact page
-- ---------------------------------------------------------------------
CREATE TABLE contact_messages (
  message_id  INT AUTO_INCREMENT PRIMARY KEY,
  sender_name VARCHAR(100) NOT NULL,
  email       VARCHAR(120) NOT NULL,
  subject     VARCHAR(150) NOT NULL,
  message     TEXT NOT NULL,
  status      ENUM('New','Read') NOT NULL DEFAULT 'New',
  sent_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO contact_messages (sender_name, email, subject, message, status, sent_at) VALUES
('Sara Ahmed', 'sara@example.com', 'Opening hours', 'Are the courts open during the holidays?', 'Read', '2026-10-20 10:00:00'),
('Khalid Omar', 'khalid@example.com', 'Team booking', 'Can a team book the football ground every week?', 'New', '2026-10-28 16:30:00');

-- =====================================================================
--  VIEW THE DATA (handy for screenshots in phpMyAdmin)
-- =====================================================================
SELECT * FROM users;
SELECT * FROM sports;
SELECT * FROM facilities;
SELECT * FROM time_slots;
SELECT * FROM bookings;
SELECT * FROM payments;
SELECT * FROM reviews;
SELECT * FROM contact_messages;
