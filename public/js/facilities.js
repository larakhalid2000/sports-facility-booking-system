/* facilities.html — SELECT facilities from the database, with filters and pagination */
const PER_PAGE = 4;
let facilities = [];
let page = 1;

document.addEventListener("DOMContentLoaded", async function () {
  document.getElementById("date").value = today();

  // Fill the Sport and Location filters from the database
  const sports = await api("GET", "/api/sports");
  document.getElementById("sport").innerHTML += sports
    .map(s => `<option value="${s.sport_id}">${esc(s.sport_name)}</option>`).join("");
  const all = await api("GET", "/api/facilities");
  const locations = [...new Set(all.map(f => f.location))];
  document.getElementById("location").innerHTML += locations
    .map(l => `<option>${esc(l)}</option>`).join("");

  // Filters sent by the search form on the home page
  const params = new URLSearchParams(location.search);
  ["sport", "q", "date"].forEach(k => { if (params.get(k)) document.getElementById(k).value = params.get(k); });

  document.getElementById("filterForm").addEventListener("submit", function (e) {
    e.preventDefault();
    load();
  });
  load();
});

async function load() {
  const params = new URLSearchParams({
    q: document.getElementById("q").value,
    sport: document.getElementById("sport").value,
    location: document.getElementById("location").value,
    maxPrice: document.getElementById("priceRange").value,
  });
  facilities = await api("GET", "/api/facilities?" + params);
  page = 1;
  render();
}

function render() {
  const list = document.getElementById("facilityList");
  const date = document.getElementById("date").value;
  document.getElementById("countText").textContent =
    `Showing ${facilities.length} facilit${facilities.length === 1 ? "y" : "ies"} available for booking`;

  const shown = facilities.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  list.innerHTML = shown.length ? shown.map(f => `
    <div class="col-md-6 mb-4"><div class="card facility-card">
      <div class="facility-thumb ${THUMB_CLASS[f.sport_name] || ""}">${icon(f.sport_name)}</div>
      <div class="card-body">
        <div class="d-flex justify-content-between"><h5 class="card-title mb-1">${esc(f.facility_name)}</h5><span class="badge badge-sport">${esc(f.sport_name)}</span></div>
        <p class="text-muted small mb-3">${esc(f.location)} · up to ${f.capacity} people ·
          ${f.review_count ? `<span class="text-warning">&#9733;</span> ${f.avg_rating} (${f.review_count})` : "no reviews yet"}</p>
        <div class="d-flex justify-content-between align-items-center">
          <span class="font-weight-bold text-brand">${money(f.price_per_hour)} / hr</span>
          <a href="facility-details.html?id=${f.facility_id}&date=${date}" class="btn btn-sm btn-brand">View &amp; Book</a></div>
      </div></div></div>`).join("")
    : `<div class="col-12"><div class="alert alert-info">No facilities match these filters.</div></div>`;

  // Pagination: Prev, page numbers, Next
  const pages = Math.max(1, Math.ceil(facilities.length / PER_PAGE));
  let html = `<li class="page-item ${page === 1 ? "disabled" : ""}"><a class="page-link" href="#" data-p="${page - 1}">&laquo; Prev</a></li>`;
  for (let i = 1; i <= pages; i++) {
    html += `<li class="page-item ${i === page ? "active" : ""}"><a class="page-link" href="#" data-p="${i}">${i}</a></li>`;
  }
  html += `<li class="page-item ${page === pages ? "disabled" : ""}"><a class="page-link" href="#" data-p="${page + 1}">Next &raquo;</a></li>`;
  const pager = document.getElementById("pager");
  pager.innerHTML = html;
  pager.querySelectorAll("a").forEach(a => a.addEventListener("click", function (e) {
    e.preventDefault();
    const p = Number(a.dataset.p);
    if (p >= 1 && p <= pages) { page = p; render(); }
  }));
}
