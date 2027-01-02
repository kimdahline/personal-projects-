(() => {
  const button = document.getElementById("pInstallApp");
  const status = document.getElementById("pInstallStatus");
  const guide = document.getElementById("pInstallGuide");
  const toolbar = document.getElementById("pInstallToolbar");
  const quickInstall = document.getElementById("pQuickInstall");
  let prompt;
  const installed = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true;
  function update() {
    if (installed()) {
      button.hidden = true;
      toolbar.hidden = true;
      status.textContent = "Planner is installed on this device.";
      guide.hidden = true;
    }
  }
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    prompt = event;
    if (!installed()) button.hidden = false;
  });
  window.addEventListener("appinstalled", () => {
    prompt = null;
    button.hidden = true;
    toolbar.hidden = true;
    status.textContent = "Planner was installed successfully.";
  });
  async function install(fromToolbar) {
    if (!prompt) {
      if (fromToolbar) {
        document
          .querySelector('#pNav button[aria-label="Settings and backup"]')
          ?.click();
      }
      guide.hidden = false;
      guide.open = true;
      guide.querySelector("summary")?.focus();
      return;
    }
    const current = prompt;
    prompt = null;
    try {
      await current.prompt();
      await current.userChoice;
    } catch {
      guide.open = true;
    }
  }
  button.addEventListener("click", () => install(false));
  quickInstall.addEventListener("click", () => install(true));
  update();
  if (
    "serviceWorker" in navigator &&
    (location.protocol === "https:" ||
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1")
  ) {
    navigator.serviceWorker
      .register("./service-worker.js")
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        if (!installed())
          status.textContent = "Offline files are ready on this device.";
      })
      .catch((error) => {
        console.warn("Planner offline setup:", error);
        if (!installed())
          status.textContent =
            "Offline setup could not finish. Check your connection and reload.";
      });
  } else if (!installed()) {
    status.textContent =
      "Open the published HTTPS website to install and use offline.";
  }
})();
