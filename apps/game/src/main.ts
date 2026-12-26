/// <reference types="vite/client" />

import("./arcade/app").catch((error) => {
  console.error(error);
  const boot = document.getElementById("boot");
  if (boot)
    boot.textContent =
      "Soap Racer couldn’t load. Check your connection and reload the page.";
});
