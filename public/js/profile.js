/* profile.html — UPDATE the logged-in user's details and password */
document.addEventListener("DOMContentLoaded", async function () {
  const user = await requireUser();
  const field = id => document.getElementById(id);
  field("pName").value = user.full_name;
  field("pEmail").value = user.email;
  field("pPhone").value = user.phone || "";
  field("profileForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      await api("PUT", "/api/me", { full_name: field("pName").value, phone: field("pPhone").value,
        current_password: field("pCurrent").value, new_password: field("pNew").value });
      field("pCurrent").value = field("pNew").value = "";
      showAlert(field("profileMsg"), "success", "Your profile has been saved.");
    } catch (err) {
      showAlert(field("profileMsg"), "danger", err.message);
    }
  });
});
