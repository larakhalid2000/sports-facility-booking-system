/* my-reservations.html — SELECT the user's bookings, UPDATE (cancel) and DELETE (remove from history) */
let selected = null;   // booking chosen in a modal

const BADGE = { Confirmed: "success", Pending: "warning", Completed: "secondary", Cancelled: "danger" };
const badge = status => `<span class="badge badge-${BADGE[status]}">${status}</span>`;
const empty = (cols, text) => `<tr><td colspan="${cols}" class="text-muted text-center py-3">${text}</td></tr>`;

document.addEventListener("DOMContentLoaded", async function () {
  await requireUser();
  document.getElementById("confirmCancel").addEventListener("click", cancelBooking);
  document.getElementById("confirmDelete").addEventListener("click", deleteBooking);
  load();
});

async function load() {
  const rows = await api("GET", "/api/bookings");
  const upcoming = rows.filter(b => (b.status === "Confirmed" || b.status === "Pending") && !b.is_past);
  const past = rows.filter(b => b.status === "Completed" || (b.status !== "Cancelled" && b.is_past));
  const cancelled = rows.filter(b => b.status === "Cancelled");
  document.getElementById("nUpcoming").textContent = upcoming.length;
  document.getElementById("nPast").textContent = past.length;
  document.getElementById("nCancelled").textContent = cancelled.length;

  document.getElementById("upcomingRows").innerHTML = upcoming.map(b => `
    <tr>
      <td>${esc(b.booking_ref)}</td><td>${esc(b.facility_name)}</td><td>${niceDate(b.slot_date)}</td>
      <td>${b.start_time}–${b.end_time}</td><td>${money(b.total_amount)}</td>
      <td class="small">${esc(b.method)} · ${esc(b.payment_status)}</td><td>${badge(b.status)}</td>
      <td class="text-right"><button class="btn btn-sm btn-outline-danger" data-action="cancel" data-id="${b.booking_id}"
          data-ref="${esc(b.booking_ref)}" data-name="${esc(b.facility_name)} · ${niceDate(b.slot_date)}, ${b.start_time}">Cancel</button></td>
    </tr>`).join("") || empty(8, "No upcoming bookings. <a href='facilities.html'>Book a facility</a>.");

  document.getElementById("pastRows").innerHTML = past.map(b => `
    <tr><td>${esc(b.booking_ref)}</td><td>${esc(b.facility_name)}</td><td>${niceDate(b.slot_date)}</td>
      <td>${b.start_time}–${b.end_time}</td><td>${money(b.total_amount)}</td><td>${badge(b.status)}</td></tr>`).join("")
    || empty(6, "No past bookings.");

  document.getElementById("cancelledRows").innerHTML = cancelled.map(b => `
    <tr><td>${esc(b.booking_ref)}</td><td>${esc(b.facility_name)}</td><td>${niceDate(b.slot_date)}</td>
      <td class="small">${esc(b.payment_status)}</td><td>${badge(b.status)}</td>
      <td class="text-right"><button class="btn btn-sm btn-outline-dark" data-action="delete" data-id="${b.booking_id}"
          data-ref="${esc(b.booking_ref)}">Delete</button></td></tr>`).join("")
    || empty(6, "No cancelled bookings.");

  // Buttons open the matching confirm dialog
  document.querySelectorAll("[data-action]").forEach(btn => btn.addEventListener("click", function () {
    selected = { id: btn.dataset.id, ref: btn.dataset.ref };
    if (btn.dataset.action === "cancel") {
      document.getElementById("modalRef").textContent = btn.dataset.ref;
      document.getElementById("modalName").textContent = btn.dataset.name;
      jQuery("#cancelModal").modal("show");
    } else {
      document.getElementById("delRef").textContent = btn.dataset.ref;
      jQuery("#deleteModal").modal("show");
    }
  }));
}

async function cancelBooking() {
  jQuery("#cancelModal").modal("hide");
  const msg = document.getElementById("resMsg");
  try {
    await api("PUT", `/api/bookings/${selected.id}/cancel`);
    showAlert(msg, "success", `Booking ${selected.ref} has been cancelled.`);
    load();
  } catch (err) {
    showAlert(msg, "danger", err.message);
  }
}

async function deleteBooking() {
  jQuery("#deleteModal").modal("hide");
  const msg = document.getElementById("resMsg");
  try {
    await api("DELETE", `/api/bookings/${selected.id}`);
    showAlert(msg, "success", `Booking ${selected.ref} has been deleted.`);
    load();
  } catch (err) {
    showAlert(msg, "danger", err.message);
  }
}
