/* booking.html — SELECT the chosen slot for the order summary, then INSERT the booking */
const slotId = new URLSearchParams(location.search).get("slot");

document.addEventListener("DOMContentLoaded", async function () {
  const user = await requireUser();
  const form = document.getElementById("bookingForm");
  const msg = document.getElementById("okMsg");
  document.getElementById("fullName").value = user.full_name;
  document.getElementById("email").value = user.email;
  document.getElementById("phone").value = user.phone || "";

  if (!slotId) {
    showAlert(msg, "warning", "Please choose a facility and a time slot first.");
    document.getElementById("confirmBtn").disabled = true;
    return;
  }

  try {
    const slot = await api("GET", "/api/slots/" + slotId);
    document.getElementById("sumThumb").innerHTML = icon(slot.sport_name);
    document.getElementById("sumName").textContent = slot.facility_name;
    document.getElementById("sumDate").textContent = niceDate(slot.slot_date, true);
    document.getElementById("sumTime").textContent = slot.start_time + " – " + slot.end_time;
    document.getElementById("sumTotal").textContent = money(slot.price_per_hour);
    document.getElementById("backBtn").href = `facility-details.html?id=${slot.facility_id}&date=${slot.slot_date}`;
    if (slot.status !== "Available") {
      showAlert(msg, "warning", "This time slot is already booked. Please go back and choose another one.");
      document.getElementById("confirmBtn").disabled = true;
    }
  } catch (err) {
    showAlert(msg, "danger", err.message);
    return;
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!form.checkValidity()) { form.classList.add("was-validated"); return; }
    try {
      const result = await api("POST", "/api/bookings", {
        slot_id: slotId,
        num_people: Number(document.getElementById("numPeople").value),
        special_requests: document.getElementById("notes").value,
        method: document.getElementById("method").value,
      });
      document.getElementById("confirmBtn").disabled = true;
      document.getElementById("step3").classList.remove("text-muted");
      document.querySelector("#step3 .step-badge").classList.add("on");
      msg.className = "alert alert-success mt-3";
      msg.innerHTML = `Booking <strong>${esc(result.booking_ref)}</strong> saved (${esc(result.status)}, ${money(result.total_amount)}).
        <a href="my-reservations.html" class="alert-link">View my reservations &raquo;</a>`;
    } catch (err) {
      showAlert(msg, "danger", err.message);
    }
  });
});
