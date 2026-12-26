const site = new URLSearchParams(location.search).get("site");
if (site) document.getElementById("title").textContent = `${site} is blocked`;
