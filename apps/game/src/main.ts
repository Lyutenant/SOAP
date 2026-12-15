/// <reference types="vite/client" />

// The original .soaptrack runner remains available for authors and deep links.
// Its GLB loader and Havok runtime are loaded only when explicitly requested.
const params = new URLSearchParams(location.search);
const load =
  params.has("track") || params.has("lab")
    ? import("./lab")
    : import("./arcade/app");
load.catch((error) => {
  console.error(error);
  const boot = document.getElementById("boot");
  if (boot)
    boot.textContent =
      "Soap Racer couldn’t load. Check your connection and reload the page.";
});
