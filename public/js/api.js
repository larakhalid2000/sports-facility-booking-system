/* Sports Facility Booking System — shared helpers for talking to the Node.js server (Phase 5) */

// Calls the server and returns the JSON answer; throws the server's error message if something went wrong.
async function api(method, url, body) {
  let res, data;
  try {
    res = await fetch(url, {
      method: method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    data = await res.json();
  } catch (e) {
    throw new Error("Cannot reach the Node.js server. Run  npm start  and open the site at http://localhost:3000");
  }
  if (res.status === 401) { goToLogin(); throw new Error(data.error); }
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

// If loading a page's data fails (server or MySQL not running), show the reason at the top of the page
window.addEventListener("unhandledrejection", function (e) {
  if (document.getElementById("serverError")) return;
  const bar = document.createElement("div");
  bar.id = "serverError";
  bar.className = "alert alert-danger text-center mb-0 rounded-0";
  bar.textContent = e.reason && e.reason.message ? e.reason.message : "Something went wrong while loading data.";
  document.body.prepend(bar);
});

const money = n => "$" + Number(n).toFixed(2);

// "2026-09-28" -> "Mon, 28 Sep 2026"
function niceDate(iso, withDay) {
  const d = new Date(iso.slice(0, 10) + "T00:00:00");
  const opts = { day: "2-digit", month: "short", year: "numeric" };
  if (withDay) opts.weekday = "short";
  return d.toLocaleDateString("en-GB", opts);
}

function today() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

// Escape text from the database before putting it into HTML
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const SPORT_ICON = { Basketball: "&#127936;", Football: "&#9917;", Tennis: "&#127934;", Swimming: "&#127946;", Badminton: "&#127992;" };
const THUMB_CLASS = { Basketball: "", Football: "b", Tennis: "o", Swimming: "p", Badminton: "b" };
const icon = sport => SPORT_ICON[sport] || "&#127941;";

const stars = n => "&#9733;".repeat(n) + "&#9734;".repeat(5 - n);

function showAlert(el, type, text) {
  el.className = "alert alert-" + type + " mt-3";
  el.textContent = text;
}

// ---------- accounts (Phase 5) ----------
function goToLogin() {
  location.href = "login.html?next=" + encodeURIComponent(location.pathname.slice(1) + location.search);
}
const currentUser = async () => (await api("GET", "/api/me")).user;

// For pages that need an account: returns the user, or sends the visitor to the login page
async function requireUser(adminOnly) {
  const user = await currentUser();
  if (!user) { goToLogin(); return new Promise(() => {}); }
  if (adminOnly && user.role !== "admin") { location.href = "index.html"; return new Promise(() => {}); }
  return user;
}

// The Account menu in the navbar depends on who is logged in
document.addEventListener("DOMContentLoaded", async function () {
  const toggle = document.getElementById("acct");
  if (!toggle) return;
  const user = await currentUser();
  if (!user) return;
  toggle.innerHTML = "&#128100; " + esc(user.full_name.split(" ")[0]);
  toggle.parentElement.querySelector(".dropdown-menu").innerHTML =
    `<a class="dropdown-item" href="profile.html">My Profile</a>
     <a class="dropdown-item" href="my-reservations.html">My Reservations</a>
     ${user.role === "admin" ? '<a class="dropdown-item" href="admin.html">Admin Dashboard</a>' : ""}
     <div class="dropdown-divider"></div>
     <a class="dropdown-item" href="#" id="logoutLink">Log Out</a>`;
  document.getElementById("logoutLink").addEventListener("click", async function (e) {
    e.preventDefault();
    await api("POST", "/api/logout");
    location.href = "index.html";
  });
});
