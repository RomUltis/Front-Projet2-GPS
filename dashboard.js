const API_URL = "http://82.224.194.195:33003";

document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");
    const username = localStorage.getItem("username");

    if (!token || !username) {
        window.location.href = "index.html";
        return;
    }

    document.getElementById("userInfo").textContent = `Connecté en tant que ${username}`;
    document.getElementById("logoutBtn").addEventListener("click", () => {
        localStorage.removeItem("token");
        localStorage.removeItem("username");
        localStorage.removeItem("role");
        window.location.href = "index.html";
    });

    setupTabs();

    document.getElementById("refreshTramesBtn").addEventListener("click", loadTrames);
    document.getElementById("refreshBoatsBtn").addEventListener("click", loadBoats);
    document.getElementById("addTrameForm").addEventListener("submit", handleAddTrame);
    document.getElementById("addBoatForm").addEventListener("submit", handleAddBoat);
    loadBoats();
    initMap();
});

/*Tabs*/

function setupTabs() {
    const tabs = document.querySelectorAll(".tab");
    const contents = document.querySelectorAll(".tab-content");

    tabs.forEach(tab => {
        tab.addEventListener("click", () => {
            const targetId = tab.dataset.tab;

            tabs.forEach(t => t.classList.remove("active"));
            contents.forEach(c => c.classList.remove("active"));

            tab.classList.add("active");
            document.getElementById(targetId).classList.add("active");
        });
    });
}

/*Trames GPS*/

async function loadTrames() {
    const tbody = document.getElementById("tramesTableBody");
    tbody.innerHTML = `<tr><td colspan="7">Chargement...</td></tr>`;

    try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_URL}/gps`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!res.ok) {
            throw new Error("Erreur HTTP");
        }

        const data = await res.json();
        if (!Array.isArray(data)) {
            tbody.innerHTML = `<tr><td colspan="7">Format de données inattendu.</td></tr>`;
            return;
        }

        if (data.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7">Aucune trame en base pour le moment.</td></tr>`;
            return;
        }

        tbody.innerHTML = "";
        data.forEach(trame => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${trame.id}</td>
                <td>${trame.boat_name || "-"}</td>
                <td>${formatDateTime(trame.timestamp || trame.created_at)}</td>
                <td>${trame.latitude ?? "-"}</td>
                <td>${trame.longitude ?? "-"}</td>
                <td>${truncate(trame.raw_frame || "", 60)}</td>
                <td>
                    <button class="btn btn-small" data-action="delete" data-id="${trame.id}">Supprimer</button>
                </td>
            `;
            tbody.appendChild(tr);
        });

        tbody.querySelectorAll("button[data-action='delete']").forEach(btn => {
            btn.addEventListener("click", () => deleteTrame(btn.dataset.id));
        });

        // Mettre à jour la carte avec les positions
        updateMapMarkers(data);
    } catch (err) {
        console.error(err);
        tbody.innerHTML = `<tr><td colspan="7">Erreur lors de la récupération des trames.</td></tr>`;
    }
}

async function handleAddTrame(e) {
    e.preventDefault();

    const boatName = document.getElementById("boatName").value.trim();
    const latitude = document.getElementById("latitude").value.trim();
    const longitude = document.getElementById("longitude").value.trim();
    const rawFrame = document.getElementById("rawFrame").value.trim();
    const msg = document.getElementById("addTrameMessage");
    msg.textContent = "";

    if (!boatName || !latitude || !longitude) {
        msg.textContent = "Merci de remplir au minimum bateau, latitude et longitude.";
        msg.style.color = "#dc2626";
        return;
    }

    try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_URL}/gps`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                boat_name: boatName,
                latitude,
                longitude,
                raw_frame: rawFrame
            })
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || "Erreur");
        }

        msg.textContent = "Trame enregistrée avec succès.";
        msg.style.color = "#059669";
        e.target.reset();
        loadTrames();
    } catch (err) {
        console.error(err);
        msg.textContent = "Erreur lors de l'enregistrement de la trame.";
        msg.style.color = "#dc2626";
    }
}

async function deleteTrame(id) {
    if (!confirm(`Supprimer la trame #${id} ?`)) return;

    try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_URL}/gps/${id}`, {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!res.ok) {
            throw new Error("Erreur HTTP");
        }

        loadTrames();
    } catch (err) {
        console.error(err);
        alert("Erreur lors de la suppression.");
    }
}

/*Bateaux*/

async function loadBoats() {
    const tbody = document.getElementById("boatsTableBody");
    tbody.innerHTML = `<tr><td colspan="4">Chargement...</td></tr>`;

    try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_URL}/boats`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!res.ok) throw new Error("Erreur HTTP");

        const data = await res.json();
        if (!Array.isArray(data)) {
            tbody.innerHTML = `<tr><td colspan="4">Format de données inattendu.</td></tr>`;
            return;
        }

        if (data.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4">Aucun bateau enregistré.</td></tr>`;
            return;
        }

        tbody.innerHTML = "";
        data.forEach(boat => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${boat.id}</td>
                <td>${boat.name}</td>
                <td>${boat.type || "-"}</td>
                <td>
                    <button class="btn btn-small" data-action="delete-boat" data-id="${boat.id}">Supprimer</button>
                </td>
            `;
            tbody.appendChild(tr);
        });

        tbody.querySelectorAll("button[data-action='delete-boat']").forEach(btn => {
            btn.addEventListener("click", () => deleteBoat(btn.dataset.id));
        });
    } catch (err) {
        console.error(err);
        tbody.innerHTML = `<tr><td colspan="4">Erreur lors de la récupération des bateaux.</td></tr>`;
    }
}

async function handleAddBoat(e) {
    e.preventDefault();

    const name = document.getElementById("boatLabel").value.trim();
    const type = document.getElementById("boatType").value.trim();
    const msg = document.getElementById("addBoatMessage");
    msg.textContent = "";

    if (!name) {
        msg.textContent = "Merci de renseigner un nom de bateau.";
        msg.style.color = "#dc2626";
        return;
    }

    try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_URL}/boats`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ name, type })
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || "Erreur");
        }

        msg.textContent = "Bateau ajouté avec succès.";
        msg.style.color = "#059669";
        e.target.reset();
        loadBoats();
    } catch (err) {
        console.error(err);
        msg.textContent = "Erreur lors de l'ajout du bateau.";
        msg.style.color = "#dc2626";
    }
}

async function deleteBoat(id) {
    if (!confirm(`Supprimer le bateau #${id} ?`)) return;

    try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_URL}/boats/${id}`, {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!res.ok) throw new Error("Erreur HTTP");

        loadBoats();
    } catch (err) {
        console.error(err);
        alert("Erreur lors de la suppression du bateau.");
    }
}

/* Carte Leaflet*/

let map;        // instance Leaflet
let markers = [];

// Initialisation de la carte
function initMap() {
    const mapDiv = document.getElementById("map");
    map = L.map(mapDiv).setView([46.8, 2.0], 5);

    // Tuiles OpenStreetMap
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a> contributors'
    }).addTo(map);

    loadTrames();
}

function updateMapMarkers(trames) {
    if (!map) return;

    markers.forEach(m => map.removeLayer(m));
    markers = [];

    const boundsPoints = [];

    trames.forEach(trame => {
        const lat = parseFloat(trame.latitude);
        const lng = parseFloat(trame.longitude);

        if (isNaN(lat) || isNaN(lng)) {
            return;
        }

        const pos = [lat, lng];
        const boatName = trame.boat_name || "Bateau";

        const marker = L.marker(pos).addTo(map);
        marker.bindPopup(`
            <div style="font-size:0.85rem;">
                <strong>${boatName}</strong><br>
                ID trame : ${trame.id}<br>
                Lat : ${lat.toFixed(5)}<br>
                Lng : ${lng.toFixed(5)}<br>
                ${trame.timestamp || trame.created_at || ""}
            </div>
        `);

        markers.push(marker);
        boundsPoints.push(pos);
    });

    if (boundsPoints.length > 0) {
        const bounds = L.latLngBounds(boundsPoints);
        map.fitBounds(bounds, { padding: [30, 30] });
    }
}

/*Utils*/

function formatDateTime(dateString) {
    if (!dateString) return "-";
    const d = new Date(dateString);
    if (isNaN(d)) return dateString;
    return d.toLocaleString("fr-FR");
}

function truncate(str, max) {
    if (!str) return "";
    return str.length > max ? str.slice(0, max) + "…" : str;
}
