// Comportements du site : liste d'attente (formulaire Brevo) et page de parrainage /r/CODE.
(function () {
  // Liste d'attente : envoi au formulaire Brevo sans quitter la page (Brevo envoie l'email de confirmation).
  var form = document.querySelector("[data-waitlist]");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var done = form.querySelector(".waitlist-done");
      var error = form.querySelector(".waitlist-error");
      var button = form.querySelector("button");
      button.disabled = true;
      error.hidden = true;
      fetch(form.action, { method: "POST", body: new FormData(form), mode: "no-cors" })
        .then(function () {
          form.querySelector(".waitlist-row").hidden = true;
          form.querySelector(".consent").hidden = true;
          done.hidden = false;
        })
        .catch(function () {
          error.hidden = false;
          button.disabled = false;
        });
    });
  }

  // Parrainage : skalzy.app/r/ABC123 -> code affiché, copiable, et lien direct vers l'app.
  var referral = document.querySelector("[data-referral]");
  if (referral) {
    var match = location.pathname.match(/^\/r\/([A-Za-z0-9]{4,12})\/?$/);
    if (match) {
      var code = match[1].toUpperCase();
      referral.querySelector("[data-code]").textContent = code;
      referral.querySelector(".code-box").hidden = false;
      referral.querySelector("[data-open-app]").href = "skalzy://r/" + code;
      document.title = "Invitation " + code + " · Skalzy";
      var copy = referral.querySelector("[data-copy]");
      copy.addEventListener("click", function () {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(code).then(function () {
          copy.textContent = "Code copié !";
          setTimeout(function () {
            copy.textContent = "Copier le code";
          }, 2000);
        });
      });
    }
  }
})();
