(function () {
  var consulta = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function aplicar() {
    var modo = "claro";
    try {
      modo = localStorage.getItem("conectaja_tema") || "claro";
    } catch (e) {}
    var oscuro = modo === "oscuro" || (modo === "auto" && consulta && consulta.matches);
    if (oscuro) {
      document.documentElement.setAttribute("data-tema", "oscuro");
    } else {
      document.documentElement.removeAttribute("data-tema");
    }
  }

  aplicar();
  if (consulta && consulta.addEventListener) consulta.addEventListener("change", aplicar);
  window.conectaAplicarTema = aplicar;
})();
