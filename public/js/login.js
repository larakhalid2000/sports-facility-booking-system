/* login.html — log in (SELECT + password check) or create an account (INSERT) */
const val = id => document.getElementById(id).value;

// Only go back to a page of this site after logging in
function nextPage(user) {
  const next = new URLSearchParams(location.search).get("next") || "";
  if (/^[a-z-]+\.html(\?[^/]*)?$/.test(next)) return next;
  return user.role === "admin" ? "admin.html" : "facilities.html";
}

document.addEventListener("DOMContentLoaded", async function () {
  const user = await currentUser();
  if (user) { location.href = nextPage(user); return; }
  if (location.hash === "#register") jQuery('a[href="#register"]').tab("show");
  const msg = document.getElementById("loginMsg");
  const submit = (id, url, body) => document.getElementById(id).addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      location.href = nextPage(await api("POST", url, body()));
    } catch (err) {
      showAlert(msg, "danger", err.message);
    }
  });
  submit("loginForm", "/api/login", () => ({ email: val("loginEmail"), password: val("loginPassword") }));
  submit("registerForm", "/api/register", () => ({ full_name: val("regName"), email: val("regEmail"), phone: val("regPhone"), password: val("regPassword") }));
});
