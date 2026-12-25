/*
 * Timestamp: 2026-12-16
 * Version: 1.0.0
 * Author & Credits: https://www.alawise.es/1-s
 */

const form_nota = document.querySelector("#notas");
const txt_nota = document.querySelector("#hipotesis");
const msg_nota = document.querySelector("#nota-estado");
const clave_nota = "saga-laberinto:cuaderno:v1";

try {
  txt_nota.value = localStorage.getItem(clave_nota) ?? "";
} catch {
  msg_nota.textContent = "El almacenamiento local está desactivado.";
}

form_nota.addEventListener("submit", (evt) => {
  evt.preventDefault();

  // Keep the notebook on this device so a reader can return without signing in.
  try {
    localStorage.setItem(clave_nota, txt_nota.value);
    msg_nota.textContent = "Anotación guardada.";
  } catch {
    msg_nota.textContent = "El navegador no ha podido guardar la anotación.";
  }
});

txt_nota.addEventListener("input", () => {
  msg_nota.textContent = "";
});
