/*
   AI Crop Recommendation System — Main Application JS
   ═══════════════════════════════════════════════════════════════ */

// Dynamic API URL resolver — works in browser, local dev, mobile browser, and Android WebView
function getApiBase() {
    if (window.__CROPAI_BACKEND && typeof window.__CROPAI_BACKEND === "string" && window.__CROPAI_BACKEND.trim() !== "") {
        return window.__CROPAI_BACKEND.replace(/\/+$/, "");
    }
    try {
        const saved = localStorage.getItem("cropai_backend_url");
        if (saved && saved.trim() !== "") return saved.replace(/\/+$/, "");
    } catch (e) {}

    const proto = window.location.protocol;
    const origin = window.location.origin || "";
    if (
        proto === "file:" ||
        proto === "appassets:" ||
        origin.includes("appassets://") ||
        origin.includes("file://")
    ) {
        return "https://cropai-backend.onrender.com";
    }
    return "";
}

var API_BASE = getApiBase();
try {
    Object.defineProperty(window, "API_BASE", {
        get: function() { return getApiBase(); },
        set: function(val) { window.__CROPAI_BACKEND = val; },
        configurable: true
    });
} catch (e) {}

// ── Supabase Configuration ──────────────────────────────────
const SUPABASE_URL = 'https://ssizrwjfuxzdnbxvlgvc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_OpVna3Hw-YT5GxaGEgJb8Q_7aCwchEM';
// supabaseClient is initialised in initSupabase(). Do NOT name it "supabase" —
// that variable name clashes with the window.supabase global from supabase.js.
let supabaseClient = null;
function initSupabase() {
    try {
        if (typeof window.supabase !== 'undefined' && typeof window.supabase.createClient === 'function') {
            supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
            console.log('[CropAI] Supabase client initialized successfully.');
        } else {
            console.error('[CropAI] Supabase JS not loaded correctly. window.supabase:', typeof window.supabase);
        }
    } catch(e) {
        console.error('[CropAI] Supabase init error:', e);
    }
}

// ── Fetch timeout helper (30 s default for Render cold-starts) ────────
function fetchWithTimeout(url, options, timeoutMs) {
    timeoutMs = timeoutMs || 30000;
    const controller = new AbortController();
    const id = setTimeout(function() { controller.abort(); }, timeoutMs);
    return fetch(url, Object.assign({}, options, { signal: controller.signal }))
        .finally(function() { clearTimeout(id); });
}

// ── Crop Data (static info for the Crop Info page) ──────────
const CROP_DATA = {
    rice: {
        emoji: "\u{1F33E}", category: "cereal",
        soil: "Clayey, loamy", temperature: "20-35\u00B0C", rainfall: "150-300 mm",
        season: "Kharif (June-Nov)", ph: "5.5-7.0",
        info: "Rice is a staple food crop grown in tropical and subtropical regions. It requires standing water and high humidity for optimal growth. Major producers include India, China, and Southeast Asia."
    },
    wheat: {
        emoji: "\u{1F33E}", category: "cereal",
        soil: "Well-drained loamy", temperature: "10-25\u00B0C", rainfall: "50-120 mm",
        season: "Rabi (Nov-Apr)", ph: "5.5-7.5",
        info: "Wheat is a cool-season cereal crop and a primary food source worldwide. It thrives in temperate climates with moderate rainfall and well-drained soils."
    },
    maize: {
        emoji: "\u{1F33D}", category: "cereal",
        soil: "Well-drained loamy", temperature: "18-32\u00B0C", rainfall: "60-150 mm",
        season: "Kharif & Rabi", ph: "5.5-7.5",
        info: "Maize (corn) is a versatile crop used for food, feed, and industrial products. It grows well in warm climates with adequate moisture and fertile soil."
    },
    cotton: {
        emoji: "\u{1FAA1}", category: "cash",
        soil: "Black cotton soil", temperature: "22-38\u00B0C", rainfall: "50-110 mm",
        season: "Kharif (Apr-Oct)", ph: "6.0-8.0",
        info: "Cotton is a major cash crop grown for its fiber. It requires a long frost-free period, warm temperatures, and moderate rainfall. India is one of the largest cotton producers."
    },
    sugarcane: {
        emoji: "\u{1FAB4}", category: "cash",
        soil: "Deep loamy", temperature: "20-35\u00B0C", rainfall: "100-250 mm",
        season: "Year-round (12-18 months)", ph: "5.0-8.0",
        info: "Sugarcane is a tropical cash crop grown primarily for sugar production. It requires hot, humid conditions and abundant water throughout its long growing cycle."
    },
    groundnut: {
        emoji: "\u{1F95C}", category: "cash",
        soil: "Sandy loam", temperature: "22-33\u00B0C", rainfall: "40-100 mm",
        season: "Kharif (Jun-Oct)", ph: "5.5-7.5",
        info: "Groundnut (peanut) is an important oilseed and protein-rich crop. It grows well in light, well-drained sandy soils and warm climates with moderate rainfall."
    },
    potato: {
        emoji: "\u{1F954}", category: "vegetable",
        soil: "Sandy loam, well-drained", temperature: "12-22\u00B0C", rainfall: "40-120 mm",
        season: "Rabi (Oct-Mar)", ph: "4.5-6.5",
        info: "Potato is a cool-season vegetable crop and a major food staple. It thrives in cool temperatures, well-drained acidic soils, and requires consistent moisture."
    },
    tomato: {
        emoji: "\u{1F345}", category: "vegetable",
        soil: "Well-drained loamy", temperature: "18-30\u00B0C", rainfall: "40-100 mm",
        season: "Year-round", ph: "6.0-7.5",
        info: "Tomato is a warm-season vegetable rich in vitamins and antioxidants. It requires warm days, cool nights, and consistent moisture for best fruit development."
    },
    banana: {
        emoji: "\u{1F34C}", category: "fruit",
        soil: "Rich loamy", temperature: "25-35\u00B0C", rainfall: "100-250 mm",
        season: "Year-round (12-14 months)", ph: "5.5-7.0",
        info: "Banana is a tropical fruit crop that requires hot, humid conditions and deep, well-drained, nutrient-rich soil. India is the world's largest banana producer."
    },
    mango: {
        emoji: "\u{1F96D}", category: "fruit",
        soil: "Deep, well-drained", temperature: "24-38\u00B0C", rainfall: "40-120 mm",
        season: "Summer (Mar-Jun)", ph: "5.5-7.5",
        info: "Mango is the 'king of fruits' — a tropical/subtropical tree crop. It prefers hot summers, moderate rainfall, and deep alluvial or laterite soils."
    },
    coffee: {
        emoji: "\u2615", category: "cash",
        soil: "Volcanic, well-drained", temperature: "15-28\u00B0C", rainfall: "120-250 mm",
        season: "Year-round (perennial)", ph: "5.0-6.5",
        info: "Coffee is a high-value plantation crop grown in tropical highlands. It requires shade, moderate temperatures, high humidity, and acidic, well-drained soils."
    },
    coconut: {
        emoji: "\u{1F965}", category: "fruit",
        soil: "Sandy, laterite", temperature: "25-35\u00B0C", rainfall: "150-300 mm",
        season: "Year-round (perennial)", ph: "5.0-7.0",
        info: "Coconut is a tropical palm tree grown for its fruit, oil, and fiber. It thrives in coastal areas with high humidity, abundant rainfall, and sandy soils."
    },
    jute: {
        emoji: "\u{1FAB4}", category: "cash",
        soil: "Alluvial, loamy", temperature: "24-36\u00B0C", rainfall: "150-280 mm",
        season: "Kharif (Mar-Jul)", ph: "6.0-7.5",
        info: "Jute is a natural fiber crop known as the 'golden fiber'. It grows best in warm, humid climates with fertile alluvial soil, primarily in the Ganges delta region."
    },
    lentil: {
        emoji: "\u{1FAD8}", category: "pulse",
        soil: "Loamy, well-drained", temperature: "12-25\u00B0C", rainfall: "30-80 mm",
        season: "Rabi (Oct-Mar)", ph: "6.0-8.0",
        info: "Lentil is a cool-season pulse crop rich in protein. It thrives in semi-arid conditions with moderate temperatures and well-drained soils."
    },
    chickpea: {
        emoji: "\u{1FAD8}", category: "pulse",
        soil: "Sandy loam", temperature: "15-28\u00B0C", rainfall: "30-80 mm",
        season: "Rabi (Oct-Mar)", ph: "6.0-8.0",
        info: "Chickpea (gram) is a major pulse crop in South Asia. It is drought-tolerant and prefers cool, dry growing conditions with well-drained soils."
    },
    papaya: {
        emoji: "\u{1F350}", category: "fruit",
        soil: "Rich loamy, well-drained", temperature: "22-35\u00B0C", rainfall: "80-180 mm",
        season: "Year-round", ph: "6.0-7.5",
        info: "Papaya is a fast-growing tropical fruit tree. It requires warm temperatures, protection from wind, and well-drained, nutrient-rich soil."
    },
    orange: {
        emoji: "\u{1F34A}", category: "fruit",
        soil: "Well-drained sandy loam", temperature: "15-30\u00B0C", rainfall: "80-160 mm",
        season: "Winter harvest", ph: "5.5-7.5",
        info: "Orange is a major citrus fruit grown in tropical and subtropical regions. It prefers moderate temperatures, well-drained soils, and consistent moisture."
    },
    apple: {
        emoji: "\u{1F34E}", category: "fruit",
        soil: "Well-drained loamy", temperature: "8-22\u00B0C", rainfall: "100-180 mm",
        season: "Autumn harvest", ph: "5.5-6.5",
        info: "Apple is a temperate fruit crop requiring cold winters (chilling hours) and cool summers. It grows best in hilly regions with well-drained, slightly acidic soil."
    },
    grapes: {
        emoji: "\u{1F347}", category: "fruit",
        soil: "Sandy loam, well-drained", temperature: "15-35\u00B0C", rainfall: "50-100 mm",
        season: "Spring-Summer", ph: "5.5-7.0",
        info: "Grapes are a versatile fruit used for eating fresh, making wine, and drying into raisins. They prefer warm, dry climates and well-drained soils."
    },
    watermelon: {
        emoji: "\u{1F349}", category: "fruit",
        soil: "Sandy loam", temperature: "24-35\u00B0C", rainfall: "30-60 mm",
        season: "Summer (Feb-Jun)", ph: "6.0-7.5",
        info: "Watermelon is a warm-season vine crop. It requires hot temperatures, full sunlight, and well-drained sandy soils with moderate water."
    },
    muskmelon: {
        emoji: "\u{1F348}", category: "fruit",
        soil: "Sandy loam", temperature: "26-36\u00B0C", rainfall: "20-50 mm",
        season: "Summer (Feb-May)", ph: "6.0-7.5",
        info: "Muskmelon (cantaloupe) is a warm-season crop that thrives in hot, dry climates. It requires well-drained sandy soil and plenty of sunlight."
    },
    kidneybeans: {
        emoji: "\u{1FAD8}", category: "pulse",
        soil: "Well-drained loamy", temperature: "12-22\u00B0C", rainfall: "50-120 mm",
        season: "Kharif/Rabi", ph: "5.5-7.0",
        info: "Kidney beans (rajma) are a protein-rich pulse crop. They prefer cool temperatures, moderate rainfall, and well-drained, fertile soils."
    }
};

// ── DOM References ──────────────────────────────────────────
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ── Navigation ──────────────────────────────────────────────
function initNavigation() {
    const navLinks = $$(".nav-link");
    const pages = $$(".page");
    const hamburger = $("#nav-hamburger");
    const navLinksContainer = $(".nav-links");

    function navigateTo(pageName) {
        // Home is public; protect the data and prediction tools.
        if (!currentUser && !["home", "login"].includes(pageName)) {
            pageName = "login";
        }

        pages.forEach(p => p.classList.remove("active"));
        navLinks.forEach(l => l.classList.remove("active"));

        const targetPage = $(`#page-${pageName}`);
        const targetLink = $(`[data-page="${pageName}"]`);

        if (targetPage) targetPage.classList.add("active");
        if (targetLink) targetLink.classList.add("active");

        navLinksContainer.classList.remove("open");
        window.scrollTo({ top: 0, behavior: "smooth" });

        // Load data for specific pages
        if (pageName === "history") loadHistory();
        if (pageName === "model") loadModelInfo();
    }

    navLinks.forEach(link => {
        link.addEventListener("click", (e) => {
            e.preventDefault();
            navigateTo(link.dataset.page);
        });
    });

    if (hamburger) hamburger.addEventListener("click", () => {
        if (navLinksContainer) navLinksContainer.classList.toggle("open");
    });

    const brand = $("#nav-brand");
    if (brand) {
        brand.addEventListener("click", () => navigateTo("home"));
        brand.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") navigateTo("home");
        });
    }

    // Start button on home page
    const btnStart = $("#btn-start");
    if (btnStart) btnStart.addEventListener("click", () => navigateTo("recommend"));

    // Retry button
    const btnRetry = $("#btn-retry");
    if (btnRetry) btnRetry.addEventListener("click", () => {
        const ec = $("#error-card"); const rp = $("#result-placeholder");
        if (ec) ec.style.display = "none"; if (rp) rp.style.display = "flex";
    });

    window._navigateTo = navigateTo;
}

// ── Particles ───────────────────────────────────────────────
function initParticles() {
    const container = $("#hero-particles");
    if (!container) return;

    for (let i = 0; i < 30; i++) {
        const dot = document.createElement("div");
        dot.className = "particle";
        dot.style.left = Math.random() * 100 + "%";
        dot.style.top = (100 + Math.random() * 20) + "%";
        dot.style.animationDuration = (8 + Math.random() * 12) + "s";
        dot.style.animationDelay = Math.random() * 10 + "s";
        dot.style.width = dot.style.height = (2 + Math.random() * 4) + "px";
        container.appendChild(dot);
    }
}

// ── Predict Form ────────────────────────────────────────────
function initPredictForm() {
    const form = $("#predict-form");
    const btnPredict = $("#btn-predict");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const formData = new FormData(form);
        const payload = {
            N: parseFloat(formData.get("N")),
            P: parseFloat(formData.get("P")),
            K: parseFloat(formData.get("K")),
            temperature: parseFloat(formData.get("temperature")),
            humidity: parseFloat(formData.get("humidity")),
            ph: parseFloat(formData.get("ph")),
            rainfall: parseFloat(formData.get("rainfall")),
        };

        const positiveFields = ["N", "P", "K"];
        for (const [key, val] of Object.entries(payload)) {
            if (!Number.isFinite(val) || (positiveFields.includes(key) && val <= 0)) {
                showToast(`${key} must be a valid positive number`, "error");
                return;
            }
        }
        if (payload.ph < 0 || payload.ph > 14) {
            showToast("Soil pH must be between 0 and 14", "error");
            return;
        }
        if (payload.humidity < 0 || payload.humidity > 100 || payload.rainfall < 0) {
            showToast("Check humidity and rainfall values", "error");
            return;
        }

        // Show loading state
        btnPredict.querySelector(".btn-text").style.display = "none";
        btnPredict.querySelector(".btn-loader").style.display = "flex";
        btnPredict.disabled = true;

        try {
            showToast("Server is waking up, please wait...", "info");
            const response = await fetchWithTimeout(`${getApiBase()}/api/predict`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            }, 30000);

            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(err.detail || `Server error (${response.status})`);
            }

            const result = await response.json();
            displayResult(result, payload, formData.get("location") || "");

            // Save to history
            saveToHistory({
                ...payload,
                location: formData.get("location") || "",
                crop: result.crop,
                confidence: result.confidence,
            });

        } catch (error) {
            if (error.name === "AbortError") displayError("Request timed out. The server may still be waking up — please try again.");
            else displayError(error.message);
        } finally {
            btnPredict.querySelector(".btn-text").style.display = "inline";
            btnPredict.querySelector(".btn-loader").style.display = "none";
            btnPredict.disabled = false;
        }
    });
}

function displayResult(result, inputs, location) {
    const cropInfo = CROP_DATA[result.crop] || {};
    const emoji = cropInfo.emoji || "\u{1F33F}";
    const confidence = Math.round(result.confidence * 100);

    // Hide placeholder, show result
    $("#result-placeholder").style.display = "none";
    $("#error-card").style.display = "none";
    const card = $("#result-card");
    card.style.display = "block";

    // Animate in
    card.style.animation = "none";
    void card.offsetWidth;
    card.style.animation = "slideUp 0.5s ease-out";

    // Fill data
    $("#result-emoji").textContent = emoji;
    $("#result-crop-name").textContent = result.crop;
    $("#result-confidence").textContent = confidence + "%";

    // Confidence bar
    setTimeout(() => {
        $("#confidence-fill").style.width = confidence + "%";
    }, 100);

    // Explanation
    const explanation = generateExplanation(result.crop, inputs, cropInfo);
    $("#result-explanation").innerHTML = explanation;

    // Top probabilities
    const probList = $("#prob-list");
    probList.innerHTML = "";
    const probs = result.all_probabilities || {};
    Object.entries(probs).forEach(([crop, prob]) => {
        const pct = Math.round(prob * 100);
        const cEmoji = (CROP_DATA[crop] || {}).emoji || "\u{1F33F}";
        probList.innerHTML += `
            <div class="prob-item">
                <span class="prob-name">${cEmoji} ${crop}</span>
                <div class="prob-bar-bg"><div class="prob-bar-fill" style="width: 0%"></div></div>
                <span class="prob-value">${pct}%</span>
            </div>
        `;
    });

    // Animate probability bars
    setTimeout(() => {
        probList.querySelectorAll(".prob-bar-fill").forEach((bar, i) => {
            const val = Object.values(probs)[i];
            bar.style.width = (val * 100) + "%";
        });
    }, 200);

    showToast(`Recommended: ${result.crop} (${confidence}%)`, "success");
}

function generateExplanation(crop, inputs, info) {
    const name = crop.charAt(0).toUpperCase() + crop.slice(1);
    let text = `<strong>${name}</strong> is recommended because `;
    const reasons = [];

    if (info.temperature) reasons.push(`the temperature of ${inputs.temperature}\u00B0C falls within the suitable range (${info.temperature})`);
    if (info.rainfall) reasons.push(`the rainfall of ${inputs.rainfall}mm matches the requirement (${info.rainfall})`);
    if (info.ph) reasons.push(`the soil pH of ${inputs.ph} is within the ideal range (${info.ph})`);

    if (reasons.length > 0) {
        text += reasons.join(", ") + ".";
    } else {
        text += "the provided soil nutrients, temperature, humidity, and rainfall are suitable for its cultivation.";
    }

    if (info.season) {
        text += ` <br><br><strong>Growing Season:</strong> ${info.season}`;
    }

    return text;
}

function displayError(message) {
    $("#result-placeholder").style.display = "none";
    $("#result-card").style.display = "none";
    const card = $("#error-card");
    card.style.display = "block";
    $("#error-message").textContent = message;
    showToast(message, "error");
}

// ── Location / Weather ──────────────────────────────────────
let locationRefreshTimer = null;
let latestCoordinates = null;

function setWeatherStatus(title, detail, icon = "📍", live = false) {
    const titleEl = $("#weather-status-title");
    const detailEl = $("#weather-status-detail");
    const iconEl = $("#weather-status-icon");
    const liveEl = $("#weather-live-dot");
    if (titleEl) titleEl.textContent = title;
    if (detailEl) detailEl.textContent = detail;
    if (iconEl) iconEl.textContent = icon;
    if (liveEl) {
        liveEl.classList.toggle("is-live", live);
        liveEl.setAttribute("aria-label", live ? "Weather is live" : "Weather is not live");
    }
}

function setSoilStatus(title, detail) {
    const titleEl = $("#soil-status-title");
    const detailEl = $("#soil-status-detail");
    if (titleEl) titleEl.textContent = title;
    if (detailEl) detailEl.textContent = detail;
}

function updateSoilDebug(latitude, longitude, record = null, distanceKm = null) {
    const debug = $("#soil-debug-content");
    if (!debug) return;
    const gps = `GPS: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
    if (!record) {
        debug.innerHTML = `${gps}<br>Nearest soil record: none found within the configured distance.`;
        return;
    }
    debug.innerHTML = `${gps}<br>Nearest soil record: ${record.latitude}, ${record.longitude}`
        + `<br>Distance: ${distanceKm} km`
        + `<br>Soil values: N = ${record.nitrogen}, P = ${record.phosphorus}, K = ${record.potassium}, pH = ${record.ph}`;
}

function setDetectionPlaceholders() {
    const fields = {
        "#input-n": "Finding nearest soil record...",
        "#input-p": "Finding nearest soil record...",
        "#input-k": "Finding nearest soil record...",
        "#input-ph": "Finding nearest soil record...",
        "#input-temp": "Detecting weather...",
        "#input-humidity": "Detecting weather...",
        "#input-rainfall": "Detecting rainfall...",
        "#input-location": "Detecting location...",
    };
    Object.entries(fields).forEach(([selector, placeholder]) => {
        const field = $(selector);
        if (field && !field.value) field.placeholder = placeholder;
    });
}

async function refreshSoil() {
    if (!latestCoordinates) return;
    const { latitude, longitude } = latestCoordinates;
    updateSoilDebug(latitude, longitude);
    setSoilStatus("Finding nearest soil data...", "Searching the local soil dataset.");
    try {
        const resp = await fetchWithTimeout(`${getApiBase()}/api/soil?lat=${latitude}&lon=${longitude}`, { cache: "no-store" }, 30000);
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(data.detail || "Local soil dataset is unavailable");
        if (!data.found) {
            updateSoilDebug(latitude, longitude, data.latitude && data.longitude ? {
                latitude: data.latitude,
                longitude: data.longitude,
            } : null, data.distanceKm);
            setSoilStatus("No nearby soil record", data.message || "Please enter soil values manually.");
            return;
        }

        updateSoilDebug(latitude, longitude, data, data.distanceKm);
        $("#input-n").value = data.nitrogen;
        $("#input-p").value = data.phosphorus;
        $("#input-k").value = data.potassium;
        $("#input-ph").value = data.ph;
        $("label[for='input-n']").textContent = "Nitrogen (N)";
        $("label[for='input-p']").textContent = "Phosphorus (P)";
        $("label[for='input-k']").textContent = "Potassium (K)";
        $("label[for='input-ph']").textContent = "Soil pH";
        setSoilStatus(
            "Local soil data loaded",
            `${data.source} · ${data.distanceKm} km away. Values remain editable.`
        );
    } catch (error) {
        setSoilStatus("Local soil dataset unavailable", "Please enter the soil values manually.");
    }
}

function browserDayNight() {
    const hour = new Date().getHours();
    return hour >= 6 && hour < 18 ? { label: "Day", icon: "☀️" } : { label: "Night", icon: "🌙" };
}

async function refreshWeather(showMessage = false) {
    if (!latestCoordinates) return;
    const { latitude, longitude } = latestCoordinates;
    try {
        const resp = await fetchWithTimeout(`${getApiBase()}/api/weather?lat=${latitude}&lon=${longitude}`, { cache: "no-store" }, 30000);
        if (!resp.ok) {
            const err = await resp.json().catch(() => ({}));
            throw new Error(err.detail || "Weather API error");
        }
        const data = await resp.json();
        const timeState = data.is_day === true ? { label: "Day", icon: "☀️" }
            : data.is_day === false ? { label: "Night", icon: "🌙" } : browserDayNight();
        const updated = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

        $("#input-temp").value = data.temperature ?? "";
        $("#input-humidity").value = data.humidity ?? "";
        $("#input-rainfall").value = data.rainfall ?? 0;
        const locationLabel = data.city || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
        $("#input-location").value = locationLabel;
        setWeatherStatus(
            `${locationLabel} · ${timeState.icon} ${timeState.label}`,
            `${data.description || "Weather updated"} · Updated ${updated} · GPS connected`,
            timeState.icon,
            true
        );
        if (showMessage) showToast(`Location detected: ${locationLabel}`, "success");
    } catch (err) {
        setWeatherStatus("Weather update unavailable", "Location is connected. Retrying automatically.", "⚠️", false);
        if (showMessage) showToast(`Weather: ${err.message}`, "error");
    }
}

function connectLocation(showMessage = false) {
    const btn = $("#btn-use-location");
    if (!navigator.geolocation) {
        setWeatherStatus("Location unavailable", "This browser does not support GPS location.", "⚠️");
        return;
    }

    btn.disabled = true;
    btn.textContent = "📍 Detecting...";
    setDetectionPlaceholders();
    setWeatherStatus("Detecting location...", "Requesting GPS permission and current weather.", "📍", false);
    setSoilStatus("Finding nearest soil data...", "Waiting for GPS coordinates.");
    navigator.geolocation.getCurrentPosition((pos) => {
        latestCoordinates = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        btn.disabled = false;
        btn.textContent = "📍 Detect My Location";
        refreshWeather(showMessage);
        refreshSoil();
        if (locationRefreshTimer) clearInterval(locationRefreshTimer);
        // Keep the status live without hammering weather providers.
        locationRefreshTimer = setInterval(() => refreshWeather(false), 60 * 1000);
    }, () => {
        btn.disabled = false;
        btn.textContent = "📍 Detect My Location";
        setWeatherStatus("Location permission needed", "Allow location access to fill weather automatically.", "📍");
        setSoilStatus("Soil data waiting", "Allow location access or enter soil values manually.");
        if (showMessage) showToast("Location access was not allowed", "error");
    }, { enableHighAccuracy: true, maximumAge: 5 * 60 * 1000, timeout: 10000 });
}

function initLocation() {
    const btn = $("#btn-use-location");
    const locationInput = $("#input-location");
    btn.addEventListener("click", () => connectLocation(true));
    if (locationInput) {
        locationInput.addEventListener("change", async () => {
            const city = locationInput.value.trim();
            if (city.length < 2 || /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(city)) return;
            try {
                const resp = await fetchWithTimeout(`${getApiBase()}/api/weather/city?city=${encodeURIComponent(city)}`, { cache: "no-store" }, 30000);
                const data = await resp.json();
                if (!resp.ok) throw new Error(data.detail || "City not found");
                latestCoordinates = { latitude: data.latitude, longitude: data.longitude };
                await refreshWeather(true);
                await refreshSoil();
            } catch (error) {
                setWeatherStatus("City not found", "Check the spelling and try again.", "⚠️", false);
                showToast(error.message, "error");
            }
        });
    }
    // Request location as soon as the app opens so the form stays current.
    connectLocation(false);
}

// ── User Auth ───────────────────────────────────────────────
let currentUser = null;

function initAuth() {
    try {
        const savedUser = localStorage.getItem("cropAIUser");
        if (savedUser) {
            try {
                currentUser = JSON.parse(savedUser);
                updateUserUI();
            } catch (e) {
                try { localStorage.removeItem("cropAIUser"); } catch (_) {}
            }
        }
    } catch (e) { console.error("initAuth localStorage read:", e); }

    const btnOpenAuth = $("#btn-open-auth");
    const tabLogin = $("#tab-login");
    const tabRegister = $("#tab-register");
    const loginForm = $("#login-form");
    const registerForm = $("#register-form");
    const btnLogout = $("#btn-logout");

    if (btnOpenAuth) {
        btnOpenAuth.addEventListener("click", () => {
            if (window._navigateTo) window._navigateTo("login");
            resetAuthErrors();
        });
    }

    if (tabLogin) tabLogin.addEventListener("click", () => {
        tabLogin.classList.add("active");
        if (tabRegister) tabRegister.classList.remove("active");
        if (loginForm) loginForm.classList.add("active");
        if (registerForm) registerForm.classList.remove("active");
        resetAuthErrors();
    });

    if (tabRegister) tabRegister.addEventListener("click", () => {
        tabRegister.classList.add("active");
        if (tabLogin) tabLogin.classList.remove("active");
        if (registerForm) registerForm.classList.add("active");
        if (loginForm) loginForm.classList.remove("active");
        resetAuthErrors();
    });

    if (loginForm) loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const emailEl = $("#login-email"); const pwEl = $("#login-password");
        const errDiv = $("#login-error"); const btnSubmit = $("#btn-login-submit");
        const email = emailEl ? emailEl.value.trim() : "";
        const password = pwEl ? pwEl.value : "";
        if (!email || !password) return;
        if (errDiv) errDiv.style.display = "none";

        if (!supabaseClient) {
            if (errDiv) { errDiv.textContent = "Could not load login service. Check internet connection."; errDiv.style.display = "block"; }
            return;
        }

        const btnText = btnSubmit ? btnSubmit.querySelector(".btn-text") : null;
        const btnLoader = btnSubmit ? btnSubmit.querySelector(".btn-loader") : null;
        if (btnText) btnText.style.display = "none";
        if (btnLoader) btnLoader.style.display = "flex";
        if (btnSubmit) btnSubmit.disabled = true;

        let timedOut = false;
        const timeoutId = setTimeout(() => {
            timedOut = true;
            if (btnText) btnText.style.display = "inline";
            if (btnLoader) btnLoader.style.display = "none";
            if (btnSubmit) btnSubmit.disabled = false;
            if (errDiv) { errDiv.textContent = "Login timed out. Please check your connection and try again."; errDiv.style.display = "block"; }
        }, 15000);

        try {
            const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
            if (timedOut) return;
            clearTimeout(timeoutId);
            if (error) throw error;
            currentUser = { name: data.user.email, id: data.user.id };
            try { localStorage.setItem("cropAIUser", JSON.stringify(currentUser)); } catch (_) {}
            updateUserUI();
            if (window._navigateTo) window._navigateTo("home");
            loginForm.reset();
            showToast(`Welcome back, ${currentUser.name}!`, "success");
            const hp = $("#page-history"); if (hp && hp.classList.contains("active")) loadHistory();
        } catch (err) {
            if (timedOut) return;
            clearTimeout(timeoutId);
            if (errDiv) { errDiv.textContent = err.message || "Login failed. Please try again."; errDiv.style.display = "block"; }
        } finally {
            if (!timedOut) {
                if (btnText) btnText.style.display = "inline";
                if (btnLoader) btnLoader.style.display = "none";
                if (btnSubmit) btnSubmit.disabled = false;
            }
        }
    });

    if (registerForm) registerForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const emailEl = $("#reg-email"); const pwEl = $("#reg-password"); const cpwEl = $("#reg-confirm-password");
        const errDiv = $("#reg-error"); const btnSubmit = $("#btn-register-submit");
        const email = emailEl ? emailEl.value.trim() : "";
        const password = pwEl ? pwEl.value : "";
        const confirmPassword = cpwEl ? cpwEl.value : "";
        if (errDiv) errDiv.style.display = "none";

        if (password !== confirmPassword) {
            if (errDiv) { errDiv.textContent = "Passwords do not match!"; errDiv.style.display = "block"; } return;
        }
        if (password.length < 6) {
            if (errDiv) { errDiv.textContent = "Password must be at least 6 characters."; errDiv.style.display = "block"; } return;
        }
        if (!supabaseClient) {
            if (errDiv) { errDiv.textContent = "Could not load registration service. Check internet connection."; errDiv.style.display = "block"; } return;
        }

        const btnText = btnSubmit ? btnSubmit.querySelector(".btn-text") : null;
        const btnLoader = btnSubmit ? btnSubmit.querySelector(".btn-loader") : null;
        if (btnText) btnText.style.display = "none";
        if (btnLoader) btnLoader.style.display = "flex";
        if (btnSubmit) btnSubmit.disabled = true;

        try {
            const { data, error } = await supabaseClient.auth.signUp({ email, password });
            if (error) throw error;
            if (data.session == null) {
                showToast("Please check your email to confirm your account before logging in.", "info");
                registerForm.reset(); if (tabLogin) tabLogin.click();
            } else {
                currentUser = { name: data.user.email, id: data.user.id };
                try { localStorage.setItem("cropAIUser", JSON.stringify(currentUser)); } catch (_) {}
                updateUserUI();
                if (window._navigateTo) window._navigateTo("home");
                registerForm.reset();
                showToast(`Account created! Welcome, ${currentUser.name}!`, "success");
                const hp = $("#page-history"); if (hp && hp.classList.contains("active")) loadHistory();
            }
        } catch (err) {
            if (errDiv) { errDiv.textContent = err.message || "Registration failed. Please try again."; errDiv.style.display = "block"; }
        } finally {
            if (btnText) btnText.style.display = "inline";
            if (btnLoader) btnLoader.style.display = "none";
            if (btnSubmit) btnSubmit.disabled = false;
        }
    });

    if (btnLogout) {
        btnLogout.addEventListener("click", () => {
            currentUser = null;
            try { localStorage.removeItem("cropAIUser"); } catch (_) {}
            updateUserUI();
            showToast("Logged out successfully", "info");
            if (window._navigateTo) window._navigateTo("login");
        });
    }
}

function resetAuthErrors() {
    const errLogin = $("#login-error");
    const errReg = $("#reg-error");
    if (errLogin) errLogin.style.display = "none";
    if (errReg) errReg.style.display = "none";
}

function updateUserUI() {
    const btnOpenAuth = $("#btn-open-auth");
    const userBadge = $("#user-badge");
    const userNameDisplay = $("#user-name-display");

    if (currentUser) {
        if (btnOpenAuth) btnOpenAuth.style.display = "none";
        if (userBadge) userBadge.style.display = "flex";
        if (userNameDisplay) userNameDisplay.textContent = currentUser.name;
    } else {
        if (btnOpenAuth) btnOpenAuth.style.display = "inline-flex";
        if (userBadge) userBadge.style.display = "none";
    }
}

// ── History ─────────────────────────────────────────────────
async function saveToHistory(record) {
    record.timestamp = new Date().toISOString();
    if (currentUser && currentUser.name) {
        record.user_name = currentUser.name;
    }
    try {
        await fetchWithTimeout(`${getApiBase()}/api/history`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(record),
        }, 30000);
    } catch (e) {
        try {
            const local = JSON.parse(localStorage.getItem("cropHistory") || "[]");
            local.unshift(record);
            localStorage.setItem("cropHistory", JSON.stringify(local.slice(0, 100)));
        } catch (_) {}
    }
}

async function loadHistory() {
    let records = [];
    try {
        const url = currentUser && currentUser.name
            ? `${getApiBase()}/api/history?user_name=${encodeURIComponent(currentUser.name)}`
            : `${getApiBase()}/api/history`;
        const resp = await fetchWithTimeout(url, {}, 30000);
        if (resp.ok) records = await resp.json();
    } catch (e) {
        try {
            records = JSON.parse(localStorage.getItem("cropHistory") || "[]");
            if (currentUser && currentUser.name) records = records.filter(r => r.user_name === currentUser.name);
        } catch (_) {}
    }

    const tbody = $("#history-tbody");
    const table = $("#history-table");
    const empty = $("#history-empty");

    if (records.length === 0) {
        table.style.display = "none";
        empty.style.display = "flex";
        return;
    }

    empty.style.display = "none";
    table.style.display = "table";

    tbody.innerHTML = records.map(r => {
        const date = r.timestamp ? new Date(r.timestamp).toLocaleString() : "—";
        const conf = r.confidence ? Math.round(r.confidence * 100) + "%" : "—";
        const emoji = (CROP_DATA[r.crop] || {}).emoji || "";
        return `
            <tr>
                <td>${date}</td>
                <td>${r.N}</td>
                <td>${r.P}</td>
                <td>${r.K}</td>
                <td>${r.temperature}\u00B0C</td>
                <td>${r.humidity}%</td>
                <td>${r.ph}</td>
                <td>${r.rainfall}mm</td>
                <td class="history-crop">${emoji} ${r.crop}</td>
                <td class="history-confidence">${conf}</td>
            </tr>
        `;
    }).join("");
}

function initHistory() {
    const btnClear = $("#btn-clear-history"); if (!btnClear) return;
    btnClear.addEventListener("click", async () => {
        if (!confirm("Clear all prediction history?")) return;
        try { localStorage.removeItem("cropHistory"); } catch (_) {}
        loadHistory();
        showToast("History cleared", "info");
    });
}

// ── Crop Info Page ──────────────────────────────────────────
function initCropInfoPage() {
    const grid = $("#crops-grid");

    function renderCrops(filter) {
        grid.innerHTML = "";
        Object.entries(CROP_DATA).forEach(([name, crop]) => {
            if (filter !== "all" && crop.category !== filter) return;

            const card = document.createElement("div");
            card.className = "crop-info-card";
            card.innerHTML = `
                <div class="crop-info-header">
                    <span class="crop-info-emoji">${crop.emoji}</span>
                    <span class="crop-info-name">${name}</span>
                </div>
                <div class="crop-info-details">
                    <div class="crop-detail">
                        <span class="crop-detail-label">Soil</span>
                        <span class="crop-detail-value">${crop.soil}</span>
                    </div>
                    <div class="crop-detail">
                        <span class="crop-detail-label">Temperature</span>
                        <span class="crop-detail-value">${crop.temperature}</span>
                    </div>
                    <div class="crop-detail">
                        <span class="crop-detail-label">Rainfall</span>
                        <span class="crop-detail-value">${crop.rainfall}</span>
                    </div>
                    <div class="crop-detail">
                        <span class="crop-detail-label">pH</span>
                        <span class="crop-detail-value">${crop.ph}</span>
                    </div>
                    <div class="crop-detail">
                        <span class="crop-detail-label">Season</span>
                        <span class="crop-detail-value">${crop.season}</span>
                    </div>
                    <div class="crop-detail">
                        <span class="crop-detail-label">Category</span>
                        <span class="crop-detail-value" style="text-transform:capitalize">${crop.category}</span>
                    </div>
                </div>
                <div class="crop-info-desc">${crop.info}</div>
            `;
            grid.appendChild(card);
        });
    }

    // Filter buttons
    $$(".filter-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            $$(".filter-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            renderCrops(btn.dataset.filter);
        });
    });

    renderCrops("all");
}

// ── Model Info Page ─────────────────────────────────────────
async function loadModelInfo() {
    try {
        const resp = await fetchWithTimeout(`${getApiBase()}/api/model-info`, {}, 30000);
        if (!resp.ok) return;
        const data = await resp.json();

        const accuracy = Math.round((data.accuracy || 0) * 100);
        $("#model-accuracy").textContent = accuracy + "%";
        $("#model-estimators").textContent = data.n_estimators || "—";
        $("#model-classes").textContent = data.n_classes || "—";
        $("#model-split").textContent = data.test_size ? (data.test_size * 100 + "%") : "—";

        // Update hero stat
        const statAcc = $("#stat-accuracy");
        if (statAcc) statAcc.textContent = accuracy + "%";

        // Feature importance
        const chart = $("#importance-chart");
        chart.innerHTML = "";
        if (data.feature_importances) {
            const sorted = Object.entries(data.feature_importances)
                .sort((a, b) => b[1] - a[1]);
            const maxVal = sorted[0][1];

            sorted.forEach(([name, val]) => {
                const pct = Math.round((val / maxVal) * 100);
                chart.innerHTML += `
                    <div class="importance-item">
                        <span class="importance-name">${name}</span>
                        <div class="importance-bar-bg">
                            <div class="importance-bar-fill" style="width: ${pct}%"></div>
                        </div>
                        <span class="importance-value">${(val * 100).toFixed(1)}%</span>
                    </div>
                `;
            });
        }

        // Supported crops
        const cropsContainer = $("#supported-crops");
        cropsContainer.innerHTML = "";
        if (data.classes) {
            data.classes.forEach(c => {
                const emoji = (CROP_DATA[c] || {}).emoji || "\u{1F33F}";
                cropsContainer.innerHTML += `<span class="crop-tag">${emoji} ${c}</span>`;
            });
        }

    } catch (e) {
        console.log("Could not load model info:", e);
    }
}

// ── Toast ───────────────────────────────────────────────────
function showToast(message, type = "info") {
    const container = $("#toast-container");
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;

    const icons = { success: "\u2705", error: "\u26A0\uFE0F", info: "\u2139\uFE0F" };
    toast.innerHTML = `<span>${icons[type] || ""}</span><span>${message}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = "toastOut 0.3s ease-in forwards";
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// ── Bulk CSV Import ─────────────────────────────────────────
let selectedCSVFile = null;
let lastBulkResults = [];

function initBulkCSV() {
    const tabSingle = $("#tab-btn-single");
    const tabBulk = $("#tab-btn-bulk");
    const singleArea = $("#single-recommend-area");
    const bulkArea = $("#bulk-recommend-area");

    if (tabSingle && tabBulk) {
        tabSingle.addEventListener("click", () => {
            tabSingle.classList.add("active");
            tabBulk.classList.remove("active");
            singleArea.style.display = "grid";
            bulkArea.style.display = "none";
        });

        tabBulk.addEventListener("click", () => {
            tabBulk.classList.add("active");
            tabSingle.classList.remove("active");
            singleArea.style.display = "none";
            bulkArea.style.display = "block";
        });
    }

    const dropzone = $("#csv-dropzone");
    const fileInput = $("#csv-file-input");
    const browseLink = $("#browse-csv-link");
    const selectedInfo = $("#selected-file-info");
    const fileNameDisplay = $("#file-name-display");
    const btnRemove = $("#btn-remove-file");
    const btnProcess = $("#btn-process-csv");
    const btnDownload = $("#btn-download-results-csv");

    if (!dropzone || !fileInput) return;

    async function loadFirstRowIntoForm(file) {
        const text = await file.text();
        const lines = text.trim().split(/\r?\n/).filter(Boolean);
        if (lines.length < 2) throw new Error("CSV must contain a header and at least one data row.");

        const headers = lines[0].split(",").map(header => header.trim().toLowerCase());
        const values = lines[1].split(",").map(value => value.trim());
        const row = Object.fromEntries(headers.map((header, index) => [header, values[index]]));
        const required = ["n", "p", "k", "temperature", "humidity", "ph", "rainfall"];
        if (required.some(header => !row[header])) {
            throw new Error("CSV needs N, P, K, temperature, humidity, ph, and rainfall columns.");
        }

        $("#input-n").value = row.n;
        $("#input-p").value = row.p;
        $("#input-k").value = row.k;
        $("#input-temp").value = row.temperature;
        $("#input-humidity").value = row.humidity;
        $("#input-ph").value = row.ph;
        $("#input-rainfall").value = row.rainfall;

        if (tabSingle && tabBulk) {
            tabSingle.classList.add("active");
            tabBulk.classList.remove("active");
            singleArea.style.display = "grid";
            bulkArea.style.display = "none";
        }
        showToast("First CSV row imported into the field parameters", "success");
    }

    async function handleFile(file) {
        if (!file || !file.name.endsWith(".csv")) {
            showToast("Please upload a valid .csv file", "error");
            return;
        }
        selectedCSVFile = file;
        fileNameDisplay.textContent = file.name;
        selectedInfo.style.display = "flex";
        btnProcess.disabled = false;
        try {
            await loadFirstRowIntoForm(file);
        } catch (error) {
            showToast(error.message, "error");
        }
    }

    dropzone.addEventListener("click", (e) => {
        if (e.target !== btnRemove) {
            fileInput.click();
        }
    });

    if (browseLink) {
        browseLink.addEventListener("click", (e) => {
            e.stopPropagation();
            fileInput.click();
        });
    }

    fileInput.addEventListener("change", () => {
        if (fileInput.files.length > 0) {
            handleFile(fileInput.files[0]);
        }
    });

    dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("dragover");
    });

    dropzone.addEventListener("dragleave", () => {
        dropzone.classList.remove("dragover");
    });

    dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("dragover");
        if (e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0]);
        }
    });

    if (btnRemove) {
        btnRemove.addEventListener("click", (e) => {
            e.stopPropagation();
            selectedCSVFile = null;
            fileInput.value = "";
            selectedInfo.style.display = "none";
            btnProcess.disabled = true;
        });
    }

    if (btnProcess) {
        btnProcess.addEventListener("click", async () => {
            if (!selectedCSVFile) return;

            btnProcess.querySelector(".btn-text").style.display = "none";
            btnProcess.querySelector(".btn-loader").style.display = "flex";
            btnProcess.disabled = true;

            const formData = new FormData();
            formData.append("file", selectedCSVFile);

            try {
                const resp = await fetch(`${API_BASE}/api/predict/bulk`, {
                    method: "POST",
                    body: formData,
                });

                if (!resp.ok) {
                    const err = await resp.json().catch(() => ({}));
                    throw new Error(err.detail || `Server error (${resp.status})`);
                }

                const data = await resp.json();
                lastBulkResults = data.results || [];
                renderBulkResults(lastBulkResults);
                showToast(`Successfully processed ${data.total} records!`, "success");
            } catch (err) {
                showToast(err.message, "error");
            } finally {
                btnProcess.querySelector(".btn-text").style.display = "inline";
                btnProcess.querySelector(".btn-loader").style.display = "none";
                btnProcess.disabled = false;
            }
        });
    }

    if (btnDownload) {
        btnDownload.addEventListener("click", () => {
            if (!lastBulkResults.length) return;

            let csvContent = "data:text/csv;charset=utf-8,ID,N,P,K,Temperature,Humidity,pH,Rainfall,Recommended Crop,Confidence\n";
            lastBulkResults.forEach(r => {
                const row = [r.id, r.N, r.P, r.K, r.temperature, r.humidity, r.ph, r.rainfall, `"${r.recommended_crop}"`, (r.confidence * 100).toFixed(1) + "%"].join(",");
                csvContent += row + "\n";
            });

            const encodedUri = encodeURI(csvContent);
            const link = document.createElement("a");
            link.setAttribute("href", encodedUri);
            link.setAttribute("download", "crop_recommendations_results.csv");
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        });
    }
}

function renderBulkResults(results) {
    const area = $("#bulk-results-area");
    const count = $("#bulk-count");
    const tbody = $("#bulk-results-tbody");

    if (!area || !tbody) return;

    if (!results.length) {
        area.style.display = "none";
        return;
    }

    count.textContent = results.length;
    tbody.innerHTML = results.map(r => {
        const emoji = (CROP_DATA[r.recommended_crop] || {}).emoji || "🌿";
        const confPct = Math.round(r.confidence * 100) + "%";
        return `
            <tr>
                <td>${r.id}</td>
                <td>${r.N}</td>
                <td>${r.P}</td>
                <td>${r.K}</td>
                <td>${r.temperature}°C</td>
                <td>${r.humidity}%</td>
                <td>${r.ph}</td>
                <td>${r.rainfall}mm</td>
                <td style="font-weight:600;">${emoji} ${r.recommended_crop}</td>
                <td style="color:var(--accent); font-weight:600;">${confPct}</td>
            </tr>
        `;
    }).join("");

    area.style.display = "block";
}

// ── Server Status & Configuration Modal ─────────────────────
function initServerStatusModal() {
    const btnStatus = $("#server-status-btn");
    const modal = $("#server-modal-overlay");
    const btnClose = $("#btn-close-server-modal");
    const btnSave = $("#btn-save-server-url");
    const btnReset = $("#btn-reset-server-url");
    const inputUrl = $("#server-url-input");
    const activeUrlEl = $("#server-live-active-url");
    const liveStatusEl = $("#server-live-status-text");
    const liveDbEl = $("#server-live-db-text");
    const statusPill = $("#server-status-btn");
    const statusLabel = $("#server-status-label");

    if (!btnStatus || !modal) return;

    // Load saved or current URL into input
    if (inputUrl) { try { inputUrl.value = localStorage.getItem("cropai_backend_url") || (window.__CROPAI_BACKEND || ""); } catch (_) {} }
    if (activeUrlEl) activeUrlEl.textContent = currentBase || "http://127.0.0.1:8000";

    btnStatus.addEventListener("click", () => {
        modal.style.display = "flex";
        checkServerHealth();
    });

    btnClose.addEventListener("click", () => {
        modal.style.display = "none";
    });

    modal.addEventListener("click", (e) => {
        if (e.target === modal) modal.style.display = "none";
    });

    if (btnSave) btnSave.addEventListener("click", () => {
        const val = inputUrl ? inputUrl.value.trim() : "";
        if (val) {
            try { localStorage.setItem("cropai_backend_url", val); } catch (_) {}
            window.__CROPAI_BACKEND = val;
            window.API_BASE = val;
            showToast("Backend URL updated: " + val, "success");
        } else {
            try { localStorage.removeItem("cropai_backend_url"); } catch (_) {}
            window.__CROPAI_BACKEND = undefined;
            showToast("Reset to default URL", "info");
        }
        checkServerHealth();
        modal.style.display = "none";
    });

    if (btnReset) btnReset.addEventListener("click", () => {
        try { localStorage.removeItem("cropai_backend_url"); } catch (_) {}
        window.__CROPAI_BACKEND = undefined;
        if (inputUrl) inputUrl.value = "";
        checkServerHealth();
        showToast("Reset to default backend host", "info");
    });

    // Check health immediately and repeat every 20 s
    checkServerHealth();
    setInterval(checkServerHealth, 20000);
}

async function checkServerHealth() {
    const statusPill = $("#server-status-btn"); const statusLabel = $("#server-status-label");
    const liveStatusEl = $("#server-live-status-text"); const liveDbEl = $("#server-live-db-text");
    const activeUrlEl = $("#server-live-active-url");
    const base = getApiBase();
    if (activeUrlEl) activeUrlEl.textContent = base || window.location.origin;

    let supabaseOk = false;
    let backendOk = false;

    // (a) Check Supabase with getSession — no DB table query needed
    if (supabaseClient) {
        try { const { error } = await supabaseClient.auth.getSession(); supabaseOk = !error; }
        catch (_) { supabaseOk = false; }
    }

    // (b) Fetch /api/health with 8-second timeout
    try {
        const resp = await fetchWithTimeout(`${base || window.location.origin}/api/health`, {}, 8000);
        backendOk = resp.ok;
    } catch (_) { backendOk = false; }

    if (statusPill) statusPill.classList.remove("connected", "error", "warning");
    if (backendOk) {
        if (statusPill) statusPill.classList.add("connected");
        if (statusLabel) statusLabel.textContent = "Online";
        if (liveStatusEl) liveStatusEl.innerHTML = '<span style="color:#22c55e;">● Online</span>';
        if (liveDbEl) liveDbEl.textContent = supabaseOk ? "Supabase PostgreSQL (Cloud)" : "Local JSON";
    } else if (supabaseOk) {
        if (statusPill) statusPill.classList.add("warning");
        if (statusLabel) statusLabel.textContent = "Backend offline";
        if (liveStatusEl) liveStatusEl.innerHTML = '<span style="color:#f59e0b;">● Backend offline — Supabase reachable</span>';
        if (liveDbEl) liveDbEl.textContent = "Supabase PostgreSQL (Cloud)";
    } else {
        if (statusPill) statusPill.classList.add("error");
        if (statusLabel) statusLabel.textContent = "Offline";
        if (liveStatusEl) liveStatusEl.innerHTML = '<span style="color:#ef4444;">● Offline</span>';
        if (liveDbEl) liveDbEl.textContent = "Unavailable";
    }
}

// ── Init ────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
    try { initSupabase(); } catch (e) { console.error("initSupabase", e); }
    // initAuth and initNavigation must always run
    try { initNavigation(); } catch (e) { console.error("initNavigation", e); }
    try { initAuth(); } catch (e) { console.error("initAuth", e); }
    try { initServerStatusModal(); } catch (e) { console.error("initServerStatusModal", e); }
    try { initParticles(); } catch (e) { console.error("initParticles", e); }
    try { initPredictForm(); } catch (e) { console.error("initPredictForm", e); }
    try { initBulkCSV(); } catch (e) { console.error("initBulkCSV", e); }
    try { initLocation(); } catch (e) { console.error("initLocation", e); }
    try { initHistory(); } catch (e) { console.error("initHistory", e); }
    try { initCropInfoPage(); } catch (e) { console.error("initCropInfoPage", e); }
    try { loadModelInfo(); } catch (e) { console.error("loadModelInfo", e); }
    if (window._navigateTo) window._navigateTo("home");
});

