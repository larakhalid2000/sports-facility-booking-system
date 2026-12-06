/* contact.html — INSERT the message into contact_messages */
document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("contactForm");
  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const msg = document.getElementById("contactMsg");
    const value = id => document.getElementById(id).value.trim();
    try {
      await api("POST", "/api/messages", { sender_name: value("cName"), email: value("cEmail"), subject: value("cSubject"), message: value("cMessage") });
      form.reset();
      showAlert(msg, "success", "Thank you! Your message has been sent.");
    } catch (err) {
      showAlert(msg, "danger", err.message);
    }
  });
});
