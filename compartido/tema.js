(function () {
  try {
    if (localStorage.getItem("conectaja_tema") === "oscuro") {
      document.documentElement.setAttribute("data-tema", "oscuro");
    }
  } catch (e) {}
})();
