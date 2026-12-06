/* facility-details.html — SELECT the facility, its reviews and its time slots; INSERT a new review */
const params = new URLSearchParams(location.search);
const facilityId = params.get("id") || 1;
let facility = null;

document.addEventListener("DOMContentLoaded", async function () {
  const dateInput = document.getElementById("slotDate");
  dateInput.value = params.get("date") || today();
  dateInput.addEventListener("change", loadSlots);
  if (!(await currentUser())) {
    document.getElementById("reviewForm").classList.add("d-none");
    document.getElementById("revLogin").classList.remove("d-none");
    document.getElementById("revLogin").firstElementChild.href = "login.html?next=" + encodeURIComponent(location.pathname.slice(1) + location.search);
  }
  document.getElementById("reviewForm").addEventListener("submit", postReview);

  try {
    await loadFacility();
    await loadSlots();
  } catch (err) {
    const msg = document.getElementById("pageMsg");
    msg.textContent = err.message;
    msg.classList.remove("d-none");
  }
});

async function loadFacility() {
  facility = await api("GET", "/api/facilities/" + facilityId);
  document.title = "SportsBook — " + facility.facility_name;
  document.getElementById("crumbSport").textContent = facility.sport_name;
  document.getElementById("crumbName").textContent = facility.facility_name;
  const thumb = document.getElementById("thumb");
  thumb.innerHTML = icon(facility.sport_name);
  thumb.className = "facility-thumb rounded " + (THUMB_CLASS[facility.sport_name] || "");
  document.getElementById("facName").textContent = facility.facility_name;
  document.getElementById("facInfo").textContent =
    money(facility.price_per_hour) + " / hour · " + facility.location + (facility.status !== "Active" ? " · under maintenance" : "");
  document.getElementById("aboutText").textContent =
    `${facility.is_indoor ? "An indoor" : "An outdoor"} ${facility.sport_name.toLowerCase()} facility at ${facility.location}, ` +
    `for up to ${facility.capacity} people. Bookable in one-hour slots from 8:00 AM to 8:00 PM.`;
  renderReviews();
}

function renderReviews() {
  const list = document.getElementById("reviewList");
  document.getElementById("revCount").textContent = facility.reviews.length;
  list.innerHTML = facility.reviews.length ? facility.reviews.map(r => `
    <div class="d-flex align-items-start mb-3">
      <div class="avatar-sm mr-3">${esc(r.full_name.charAt(0))}</div>
      <div><strong>${esc(r.full_name)}</strong> <span class="text-warning">${stars(r.rating)}</span>
        <span class="small text-muted ml-1">${niceDate(r.review_date)}</span>
        <p class="text-muted small mb-0">${esc(r.comment)}</p></div>
    </div>`).join("") : `<p class="text-muted small">No reviews yet — be the first.</p>`;
}

// Slots for the chosen date, laid out as Morning (08–11) / Afternoon (12–15) / Evening (16–19)
async function loadSlots() {
  const date = document.getElementById("slotDate").value;
  const slots = await api("GET", `/api/facilities/${facilityId}/slots?date=${date}`);
  const byHour = {};
  slots.forEach(s => { byHour[parseInt(s.start_time, 10)] = s; });

  let rows = "";
  for (let r = 0; r < 4; r++) {
    rows += "<tr>";
    [8, 12, 16].forEach(start => {
      const s = byHour[start + r];
      if (!s) { rows += `<td class="text-muted">—</td>`; return; }
      const past = date < today();
      const cls = s.status === "Booked" || past ? "slot booked" : "slot";
      rows += `<td class="${cls}" data-id="${s.slot_id}" data-time="${s.start_time} – ${s.end_time}">${s.start_time}</td>`;
    });
    rows += "</tr>";
  }
  document.getElementById("slotTable").innerHTML = slots.length ? rows
    : `<tr><td colspan="3" class="text-muted">No slots — this facility is under maintenance.</td></tr>`;

  document.getElementById("selLabel").textContent = "none";
  document.getElementById("totalLabel").textContent = "";
  const btn = document.getElementById("proceedBtn");
  btn.classList.add("disabled");
  btn.href = "#";

  document.querySelectorAll("#slotTable .slot:not(.booked)").forEach(td => td.addEventListener("click", function () {
    document.querySelectorAll("#slotTable .slot.selected").forEach(x => x.classList.remove("selected"));
    td.classList.add("selected");
    document.getElementById("selLabel").textContent = td.dataset.time;
    document.getElementById("totalLabel").textContent = "Total: " + money(facility.price_per_hour);
    btn.classList.remove("disabled");
    btn.href = "booking.html?slot=" + td.dataset.id;
  }));
}

async function postReview(e) {
  e.preventDefault();
  const msg = document.getElementById("revMsg");
  try {
    await api("POST", "/api/reviews", {
      facility_id: facilityId,
      rating: Number(document.getElementById("revRating").value),
      comment: document.getElementById("revComment").value,
    });
    document.getElementById("revComment").value = "";
    showAlert(msg, "success", "Thank you! Your review has been saved.");
    await loadFacility();
  } catch (err) {
    showAlert(msg, "danger", err.message);
  }
}
