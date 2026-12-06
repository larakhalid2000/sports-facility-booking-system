/* Sports Facility Booking System — small front-end interactions
   IS 311 Web Development · Phase 2 (the database-driven parts are in the page scripts since Phase 4) */

document.addEventListener('DOMContentLoaded', function () {

  /* --- price range label (facilities filter) --- */
  var range = document.getElementById('priceRange');
  var priceVal = document.getElementById('priceVal');
  if (range && priceVal) {
    range.addEventListener('input', function () { priceVal.textContent = '$' + range.value; });
  }
});
