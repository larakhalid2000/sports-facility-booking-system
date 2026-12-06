/* admin.html — facilities CRUD: SELECT (table), INSERT (add form), UPDATE (save row), DELETE (delete row) */
const msg = () => document.getElementById("adminMsg");

document.addEventListener("DOMContentLoaded", async function () {
  await requireUser(true);
  const sports = await api("GET", "/api/sports");
  document.getElementById("newSport").innerHTML = sports
    .map(s => `<option value="${s.sport_id}">${esc(s.sport_name)}</option>`).join("");
  document.getElementById("addForm").addEventListener("submit", addFacility);
  load();
  loadDashboard();
});

async function load() {
  const rows = await api("GET", "/api/facilities?all=1");
  document.getElementById("facilityRows").innerHTML = rows.map(f => `
    <tr data-id="${f.facility_id}">
      <td>${f.facility_id}</td>
      <td>${esc(f.facility_name)}<div class="small text-muted">${esc(f.location)}</div></td>
      <td>${esc(f.sport_name)}</td>
      <td><input type="number" class="form-control form-control-sm price" min="1" step="0.5" value="${f.price_per_hour}"></td>
      <td><select class="form-control form-control-sm status">
            <option ${f.status === "Active" ? "selected" : ""}>Active</option>
            <option ${f.status === "Maintenance" ? "selected" : ""}>Maintenance</option></select></td>
      <td class="text-right text-nowrap">
        <button class="btn btn-sm btn-brand save">Save</button>
        <button class="btn btn-sm btn-outline-danger del">Delete</button></td>
    </tr>`).join("");

  document.querySelectorAll("#facilityRows tr").forEach(tr => {
    const id = tr.dataset.id;
    tr.querySelector(".save").addEventListener("click", () => run(async () => {
      await api("PUT", "/api/facilities/" + id, {
        price_per_hour: Number(tr.querySelector(".price").value),
        status: tr.querySelector(".status").value,
      });
      return `Facility #${id} updated.`;
    }));
    tr.querySelector(".del").addEventListener("click", () => {
      if (!confirm(`Delete facility #${id}? This cannot be undone.`)) return;
      run(async () => {
        await api("DELETE", "/api/facilities/" + id);
        return `Facility #${id} deleted.`;
      });
    });
  });
}

async function addFacility(e) {
  e.preventDefault();
  run(async () => {
    const r = await api("POST", "/api/facilities", {
      facility_name: document.getElementById("newName").value,
      sport_id: Number(document.getElementById("newSport").value),
      location: document.getElementById("newLocation").value,
      capacity: Number(document.getElementById("newCapacity").value),
      price_per_hour: Number(document.getElementById("newPrice").value),
      is_indoor: document.getElementById("newIndoor").checked,
    });
    document.getElementById("newName").value = "";
    return `Facility #${r.facility_id} added.`;
  });
}

// Runs one action, shows its result message, then reloads the table from the database
async function run(action) {
  try {
    showAlert(msg(), "success", await action());
  } catch (err) {
    showAlert(msg(), "danger", err.message);
  }
  load();
}

/* ---------- dashboard (Phase 5): numbers, all bookings, contact messages ---------- */
const STATUS_BADGE = { Confirmed: "success", Pending: "warning", Completed: "secondary", Cancelled: "danger" };

async function loadDashboard() {
  const [s, bookings, messages] = await Promise.all([api("GET", "/api/admin/summary"), api("GET", "/api/admin/bookings"), api("GET", "/api/messages")]);
  const set = (id, v) => { document.getElementById(id).textContent = v; };
  set("kMembers", s.members); set("kFacilities", s.active_facilities); set("kBookings", s.active_bookings);
  set("kRevenue", money(s.revenue)); set("kMessages", s.new_messages);
  document.getElementById("popularRows").innerHTML = s.popular.map(p =>
    `<tr><td>${esc(p.facility_name)}</td><td class="text-right font-weight-bold">${p.bookings}</td></tr>`).join("");

  document.getElementById("bookingRows").innerHTML = bookings.map(b => {
    const active = b.status === "Pending" || b.status === "Confirmed";
    return `<tr>
      <td>${esc(b.booking_ref)}</td><td class="small">${esc(b.full_name)}<br><span class="text-muted">${esc(b.email)}</span></td>
      <td class="small">${esc(b.facility_name)}</td><td class="small">${niceDate(b.slot_date)} ${b.start_time}</td>
      <td>${money(b.total_amount)}</td><td class="small">${esc(b.payment_status || "–")}</td>
      <td><span class="badge badge-${STATUS_BADGE[b.status]}">${b.status}</span></td>
      <td class="text-right text-nowrap">${b.status === "Pending" ? `<button class="btn btn-sm btn-outline-success" data-set="Confirmed" data-id="${b.booking_id}">Confirm</button>` : ""}
        ${active ? `<button class="btn btn-sm btn-outline-secondary" data-set="Completed" data-id="${b.booking_id}">Complete</button>
        <button class="btn btn-sm btn-outline-danger" data-cancel="${b.booking_id}">Cancel</button>` : ""}</td>
    </tr>`;
  }).join("");

  document.getElementById("messageRows").innerHTML = messages.map(m => `<tr>
      <td class="small">${esc(m.sender_name)}<br><span class="text-muted">${esc(m.email)}</span></td>
      <td class="small"><strong>${esc(m.subject)}</strong><br>${esc(m.message)}</td>
      <td><span class="badge badge-${m.status === "New" ? "warning" : "secondary"}">${m.status}</span></td>
      <td class="text-right text-nowrap">${m.status === "New" ? `<button class="btn btn-sm btn-outline-brand" data-read="${m.message_id}">Mark read</button>` : ""}
        <button class="btn btn-sm btn-outline-dark" data-delmsg="${m.message_id}">Delete</button></td>
    </tr>`).join("") || `<tr><td colspan="4" class="text-muted text-center">No messages.</td></tr>`;

  const act = (selector, fn) => document.querySelectorAll(selector).forEach(btn => btn.addEventListener("click", async function () {
    try { await fn(btn.dataset); loadDashboard(); } catch (err) { showAlert(msg(), "danger", err.message); }
  }));
  act("[data-set]", d => api("PUT", `/api/admin/bookings/${d.id}/status`, { status: d.set }));
  act("[data-cancel]", d => api("PUT", `/api/bookings/${d.cancel}/cancel`));
  act("[data-read]", d => api("PUT", `/api/messages/${d.read}/read`));
  act("[data-delmsg]", d => api("DELETE", `/api/messages/${d.delmsg}`));
}
