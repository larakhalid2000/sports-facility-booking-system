/* index.html — live sport list for the search form and the three best-rated facilities */
document.addEventListener("DOMContentLoaded", async function () {
  const sports = await api("GET", "/api/sports");
  document.getElementById("sport").innerHTML += sports.map(s => `<option value="${s.sport_id}">${esc(s.sport_name)}</option>`).join("");
  const rows = await api("GET", "/api/facilities");
  const best = rows.sort((a, b) => (b.avg_rating || 0) - (a.avg_rating || 0)).slice(0, 3);
  document.getElementById("popular").innerHTML = best.map(f => `
    <div class="col-md-4 mb-4"><div class="card facility-card animate-up">
      <div class="facility-thumb ${THUMB_CLASS[f.sport_name] || ""}">${icon(f.sport_name)}</div>
      <div class="card-body">
        <h5 class="card-title mb-1">${esc(f.facility_name)}</h5>
        <p class="text-muted small mb-3">${esc(f.location)}${f.avg_rating ? " · &#9733; " + f.avg_rating : ""}</p>
        <div class="d-flex justify-content-between align-items-center">
          <span class="font-weight-bold text-brand">${money(f.price_per_hour)}/hr</span>
          <a href="facility-details.html?id=${f.facility_id}" class="btn btn-sm btn-brand">Book</a></div>
      </div></div></div>`).join("");
});
