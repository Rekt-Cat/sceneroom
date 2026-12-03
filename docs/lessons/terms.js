/* The term pop-up and the word list. A page defines TERMS before loading this file. */
if (!window.$) window.$ = (id) => document.getElementById(id);
/* terms: "subscribed" and "schemas" are forms of a listed word */
function lookUp(word) {
  const wanted = word.trim().toLowerCase();
  const forms = [wanted, wanted.replace(/d$/, ""), wanted.replace(/s$/, "")];
  return Object.keys(TERMS).find((k) => forms.includes(k.toLowerCase()));
}
document.addEventListener("click", (event) => {
  const term = event.target.closest(".term");
  const key = term && lookUp(term.textContent);
  if (!key) {
    $("pop").style.display = "none";
    return;
  }
  $("pop").innerHTML =
    `<strong>${key}</strong><br>${TERMS[key][0]}<br><span class="dim">Unity: ${TERMS[key][1]}</span>`;
  $("pop").style.display = "block";
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") $("pop").style.display = "none";
  if (event.key === "Enter" && event.target.classList?.contains("term"))
    event.target.click();
});
new MutationObserver(() =>
  document
    .querySelectorAll(".term:not([tabindex])")
    .forEach((t) => (t.tabIndex = 0)),
).observe(document.body, { childList: true, subtree: true });

function glossary(filter) {
  $("glossary").innerHTML = Object.entries(TERMS)
    .filter(([k, v]) =>
      (k + " " + v.join(" ")).toLowerCase().includes(filter.toLowerCase()),
    )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([k, v]) =>
        `<tr><td><strong>${k}</strong></td><td>${v[0]}</td><td class="dim">${v[1]}</td></tr>`,
    )
    .join("");
}
$("filter").oninput = () => glossary($("filter").value);
glossary("");
