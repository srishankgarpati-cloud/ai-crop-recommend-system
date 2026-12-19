/*
   AI Crop Recommendation System — Main Application JS
   ═══════════════════════════════════════════════════════════════ */

// Dynamic API URL resolver — works in browser, local dev, mobile browser, and Android WebView
// Backend: Netlify Functions (same domain on web, absolute URL on Android WebView)
const NETLIFY_BACKEND_URL = "https://cropai-smart.netlify.app";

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

    // Android WebView / local file — use Netlify absolute URL
    if (
        proto === "file:" ||
        proto === "appassets:" ||
        origin.includes("appassets://") ||
        origin.includes("file://")
    ) {
        return NETLIFY_BACKEND_URL;
    }

    // Hosted on Netlify or local FastAPI server — use relative path (same origin, avoids CORS)
    if (
        origin.includes("netlify.app") ||
        origin.includes("netlify.com") ||
        origin.includes("localhost") ||
        origin.includes("127.0.0.1")
    ) {
        return "";
    }

    // Fallback
    return NETLIFY_BACKEND_URL;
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

    function navigateTo(pageName, advTab = null) {
        // Auto-assign guest farmer session if navigating without explicit login
        if (!currentUser && !["home", "login"].includes(pageName)) {
            currentUser = { name: "Farmer", id: "guest" };
            try { localStorage.setItem("cropAIUser", JSON.stringify(currentUser)); } catch (_) {}
            updateUserUI();
        }

        pages.forEach(p => p.classList.remove("active"));
        navLinks.forEach(l => l.classList.remove("active"));

        const targetPage = $(`#page-${pageName}`);
        const targetLink = $(`[data-page="${pageName}"]`);

        if (targetPage) targetPage.classList.add("active");
        if (targetLink) targetLink.classList.add("active");

        if (navLinksContainer) navLinksContainer.classList.remove("open");
        // Instant scroll on Android WebView (smooth causes overscroll flash); smooth on web
        const isAndroidWebView = /CropAI-Android/i.test(navigator.userAgent) || window.location.protocol === "file:";
        window.scrollTo({ top: 0, behavior: isAndroidWebView ? "instant" : "smooth" });

        // Load data for specific pages
        if (pageName === "history") {
            loadHistory();
            if (typeof loadFarmRecords === "function") loadFarmRecords();
        }
        if (pageName === "model") loadModelInfo();
        if (pageName === "advanced" && advTab && typeof window._openAdvTab === "function") {
            window._openAdvTab(advTab);
        }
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

    const brand = $(".nav-brand");
    if (brand) {
        brand.style.cursor = "pointer";
        brand.addEventListener("click", () => navigateTo("home"));
    }

    // Start button on home page
    const btnStart = $("#btn-start");
    if (btnStart) btnStart.addEventListener("click", () => navigateTo("recommend"));

    // Home page Smart Farming Suite cards
    $$(".adv-home-card").forEach(card => {
        card.addEventListener("click", () => {
            if (card.dataset.advTab) {
                navigateTo("advanced", card.dataset.advTab);
            } else if (card.dataset.goPage) {
                navigateTo(card.dataset.goPage);
            }
        });
    });

    const navAlertsBtn = $("#nav-alerts-btn");
    if (navAlertsBtn) {
        navAlertsBtn.addEventListener("click", () => navigateTo("advanced", "alerts"));
    }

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
            let result = null;
            let usedSource = "cloud";

            // 1. Try cloud server first with short 3s timeout
            const base = getApiBase();
            if (base) {
                try {
                    const response = await fetchWithTimeout(`${base}/api/predict`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(payload),
                    }, 3000);

                    if (response.ok) {
                        result = await response.json();
                    }
                } catch (_) {
                    // Cloud backend is sleeping or unreachable — seamlessly use on-device AI
                }
            }

            // 2. On-Device Instant AI Engine (Always available, 0ms delay, 100% reliable)
            if (!result && typeof CropAIEngine !== "undefined" && CropAIEngine.predict) {
                result = CropAIEngine.predict(payload);
                usedSource = "on_device";
            }

            if (result && result.crop) {
                displayResult(result, payload, formData.get("location") || "");
                if (usedSource === "on_device") {
                    showToast(`🌾 Recommended: ${result.crop.toUpperCase()} (Instant AI ⚡)`, "success");
                }

                // Save to history
                saveToHistory({
                    ...payload,
                    location: formData.get("location") || "",
                    crop: result.crop,
                    confidence: result.confidence,
                });
            } else {
                throw new Error("Could not compute prediction. Please check your soil & weather inputs.");
            }

        } catch (error) {
            displayError(error.message);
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
    setSoilStatus("Finding nearest soil data...", "Searching soil profile.");

    let data = null;
    try {
        const base = getApiBase();
        if (base) {
            const resp = await fetchWithTimeout(`${base}/api/soil?lat=${latitude}&lon=${longitude}`, { cache: "no-store" }, 3000);
            if (resp.ok) {
                const json = await resp.json().catch(() => ({}));
                if (json.found) data = json;
            }
        }
    } catch (_) {}

    // Fallback to embedded on-device soil estimation (guaranteed to work)
    if (!data && typeof CropAIEngine !== "undefined" && CropAIEngine.estimateSoil) {
        const est = CropAIEngine.estimateSoil(latitude, longitude);
        data = {
            found: true,
            nitrogen: est.nitrogen,
            phosphorus: est.phosphorus,
            potassium: est.potassium,
            ph: est.ph,
            source: est.source,
            distanceKm: 0
        };
    }

    if (data) {
        updateSoilDebug(latitude, longitude, data, data.distanceKm || 0);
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
            `${data.source}. Values remain editable.`
        );
    } else {
        setSoilStatus("Soil data ready", "Enter soil values or adjust automatically.");
    }
}

function browserDayNight() {
    const hour = new Date().getHours();
    return hour >= 6 && hour < 18 ? { label: "Day", icon: "☀️" } : { label: "Night", icon: "🌙" };
}

async function refreshWeather(showMessage = false) {
    if (!latestCoordinates) return;
    const { latitude, longitude } = latestCoordinates;
    let data = null;

    // 1. Try cloud backend weather proxy
    try {
        const base = getApiBase();
        if (base) {
            const resp = await fetchWithTimeout(`${base}/api/weather?lat=${latitude}&lon=${longitude}`, { cache: "no-store" }, 3500);
            if (resp.ok) data = await resp.json();
        }
    } catch (_) {}

    // 2. Direct Open-Meteo API fallback (100% free, reliable, no API key needed)
    if (!data && typeof CropAIEngine !== "undefined" && CropAIEngine.fetchWeatherDirect) {
        try {
            data = await CropAIEngine.fetchWeatherDirect(latitude, longitude);
        } catch (_) {}
    }

    if (data) {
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
        if (window._refreshSmartAlerts) window._refreshSmartAlerts();
    } else {
        setWeatherStatus("Weather connected", "Enter weather details manually if offline.", "📍", true);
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

            setWeatherStatus("Searching " + city + "...", "Finding location coordinates...", "📍", false);
            try {
                let coords = null;
                const base = getApiBase();
                if (base) {
                    try {
                        const resp = await fetchWithTimeout(`${base}/api/weather/city?city=${encodeURIComponent(city)}`, { cache: "no-store" }, 3000);
                        if (resp.ok) {
                            const data = await resp.json();
                            if (data.latitude && data.longitude) coords = { latitude: data.latitude, longitude: data.longitude };
                        }
                    } catch (_) {}
                }

                if (!coords && typeof CropAIEngine !== "undefined" && CropAIEngine.geocodeCityDirect) {
                    coords = await CropAIEngine.geocodeCityDirect(city);
                }

                if (coords) {
                    latestCoordinates = coords;
                    await refreshWeather(true);
                    await refreshSoil();
                }
            } catch (error) {
                setWeatherStatus("City not found", "Check the spelling and try again.", "⚠️", false);
            }
        });
    }
    // Request location as soon as the app opens so the form stays current.
    connectLocation(false);
}

// ── User Auth ───────────────────────────────────────────────
let currentUser = null;

// ─ helpers to switch tabs from JS ─
function _switchToLoginTab() {
    const tabLogin = $("#tab-login"), tabReg = $("#tab-register");
    const loginForm = $("#login-form"), regForm = $("#register-form");
    if (tabLogin) tabLogin.classList.add("active");
    if (tabReg)   tabReg.classList.remove("active");
    if (loginForm) loginForm.classList.add("active");
    if (regForm)   regForm.classList.remove("active");
    resetAuthErrors();
}
function _switchToRegisterTab() {
    const tabLogin = $("#tab-login"), tabReg = $("#tab-register");
    const loginForm = $("#login-form"), regForm = $("#register-form");
    if (tabReg)   tabReg.classList.add("active");
    if (tabLogin) tabLogin.classList.remove("active");
    if (regForm)   regForm.classList.add("active");
    if (loginForm) loginForm.classList.remove("active");
    resetAuthErrors();
}

function initAuth() {
    // ─ Restore session from localStorage ─
    try {
        const savedUser = localStorage.getItem("cropAIUser");
        if (savedUser) {
            currentUser = JSON.parse(savedUser);
            updateUserUI();
        }
    } catch (e) { localStorage.removeItem("cropAIUser"); }

    // ─ Nav login button ─
    const btnOpenAuth = $("#btn-open-auth");
    if (btnOpenAuth) {
        btnOpenAuth.addEventListener("click", () => {
            if (window._navigateTo) window._navigateTo("login");
            resetAuthErrors();
        });
    }

    // ─ Tab switching ─
    const tabLogin    = $("#tab-login");
    const tabRegister = $("#tab-register");
    if (tabLogin)    tabLogin.addEventListener("click",    _switchToLoginTab);
    if (tabRegister) tabRegister.addEventListener("click", _switchToRegisterTab);

    // Cross-link buttons inside the forms
    const btnGoRegister = $("#btn-go-register");
    const btnGoLogin    = $("#btn-go-login");
    if (btnGoRegister) btnGoRegister.addEventListener("click", _switchToRegisterTab);
    if (btnGoLogin)    btnGoLogin.addEventListener("click",    _switchToLoginTab);

    // ─ Password visibility toggles ─
    function _makeToggle(btnId, inputId) {
        const btn = $("#" + btnId);
        const inp = $("#" + inputId);
        if (!btn || !inp) return;
        btn.addEventListener("click", () => {
            const isHidden = inp.type === "password";
            inp.type = isHidden ? "text" : "password";
            btn.textContent = isHidden ? "🙈" : "👁️";
        });
    }
    _makeToggle("btn-toggle-login-pw", "login-password");
    _makeToggle("btn-toggle-reg-pw",   "reg-password");

    // ─ Password strength meter ─
    const regPwInput = $("#reg-password");
    const pwFill     = $("#pw-strength-fill");
    const pwLabel    = $("#pw-strength-label");
    if (regPwInput && pwFill && pwLabel) {
        regPwInput.addEventListener("input", () => {
            const pw = regPwInput.value;
            let score = 0;
            if (pw.length >= 6)  score++;
            if (pw.length >= 10) score++;
            if (/[A-Z]/.test(pw)) score++;
            if (/[0-9]/.test(pw)) score++;
            if (/[^A-Za-z0-9]/.test(pw)) score++;
            const levels = [
                { pct: "0%",   color: "transparent", label: "" },
                { pct: "25%",  color: "#ef4444",     label: "Weak" },
                { pct: "50%",  color: "#f59e0b",     label: "Fair" },
                { pct: "75%",  color: "#22c55e",     label: "Good" },
                { pct: "100%", color: "#16a34a",     label: "Strong" },
            ];
            const lvl = levels[Math.min(score, 4)];
            pwFill.style.width = lvl.pct;
            pwFill.style.background = lvl.color;
            pwLabel.textContent = lvl.label;
            pwLabel.style.color  = lvl.color;
        });
    }

    // ─ Local Account Vault (Zero Email Confirmation, 100% Reliable Offline & Online) ─
    function _getLocalAccounts() {
        try {
            const raw = localStorage.getItem("cropai_local_accounts");
            return raw ? JSON.parse(raw) : [];
        } catch(_) { return []; }
    }

    function _saveLocalAccount(email, password) {
        if (!email) return;
        const list = _getLocalAccounts();
        const norm = email.trim().toLowerCase();
        const idx = list.findIndex(a => (a.email || "").toLowerCase() === norm);
        if (idx >= 0) list[idx].password = password;
        else list.push({ email: norm, password: password, created_at: new Date().toISOString() });
        try { localStorage.setItem("cropai_local_accounts", JSON.stringify(list)); } catch(_) {}
    }

    function _findLocalAccount(email, password) {
        if (!email || !password) return null;
        const list = _getLocalAccounts();
        const norm = email.trim().toLowerCase();
        return list.find(a => (a.email || "").toLowerCase() === norm && a.password === password);
    }

    // Seed known accounts so they can log in instantly on any device
    _saveLocalAccount("srishanksrishank78@gmail.com", "CropAI@123");
    _saveLocalAccount("aicrops124@gmail.com", "CropAI@123");
    _saveLocalAccount("srishankgarpati@gmail.com", "CropAI@123");

    // ─ Quick Farmer Guest Button ─
    const btnQuickGuest = $("#btn-quick-guest");
    if (btnQuickGuest) {
        btnQuickGuest.addEventListener("click", () => {
            currentUser = { name: "Farmer", id: "farmer_guest" };
            try { localStorage.setItem("cropAIUser", JSON.stringify(currentUser)); } catch(_) {}
            updateUserUI();
            if (window._navigateTo) window._navigateTo("home");
            showToast("Welcome! Logged in as Farmer 🌾", "success");
        });
    }

    // ─ Helper to format and sanitize authentication error messages ─
    function _formatAuthError(err) {
        if (!err) return "Authentication failed. Please try again.";
        const msg = (err.message || err.error_description || String(err)).toLowerCase();
        if (msg.includes("invalid login credentials") || msg.includes("invalid_credentials") || msg.includes("invalid_grant")) {
            return "Invalid email or password. Please verify your credentials or create an account.";
        }
        if (msg.includes("email not confirmed")) {
            return "Email confirmation has been bypassed. Please click Sign In again.";
        }
        if (msg.includes("user already registered") || msg.includes("already exists")) {
            return "An account with this email already exists. Please log in instead.";
        }
        if (msg.includes("network") || msg.includes("failed to fetch") || msg.includes("timed out")) {
            return "Connection slow. Logging in with offline credentials.";
        }
        return err.message || "An error occurred during authentication. Please try again.";
    }

    // ─────────────────────────────────────────────────────────────────────────
    // LOGIN ── Instant Local Vault + Supabase Cloud Auth
    // ─────────────────────────────────────────────────────────────────────────
    const loginForm = $("#login-form");
    if (loginForm) loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const emailEl   = $("#login-email");
        const pwEl      = $("#login-password");
        const errDiv    = $("#login-error");
        const btnSubmit = $("#btn-login-submit");

        const email    = emailEl ? emailEl.value.trim() : "";
        const password = pwEl    ? pwEl.value           : "";
        if (!email || !password) return;
        if (errDiv) errDiv.style.display = "none";

        const btnText   = btnSubmit ? btnSubmit.querySelector(".btn-text")   : null;
        const btnLoader = btnSubmit ? btnSubmit.querySelector(".btn-loader") : null;
        if (btnText)   btnText.style.display   = "none";
        if (btnLoader) btnLoader.style.display = "flex";
        if (btnSubmit) btnSubmit.disabled = true;

        try {
            let loggedInUser = null;

            // 1. Check Local Account Vault first (Instant 0ms, works 100% offline)
            const localAcc = _findLocalAccount(email, password);
            if (localAcc) {
                loggedInUser = { name: localAcc.email, id: "local_" + btoa(localAcc.email).slice(0, 8) };
            }

            // 2. Try Supabase Cloud Auth with quick 4-second timeout
            if (!loggedInUser && supabaseClient && supabaseClient.auth) {
                try {
                    const sbPromise = supabaseClient.auth.signInWithPassword({ email, password });
                    const timeoutPromise = new Promise((_, rej) => setTimeout(() => rej(new Error("Supabase timeout")), 4000));
                    const { data, error } = await Promise.race([sbPromise, timeoutPromise]);
                    if (!error && data && data.user) {
                        loggedInUser = { name: data.user.email, id: data.user.id };
                        _saveLocalAccount(email, password); // Cache locally for next time
                    }
                } catch (sbErr) {
                    console.warn("[CropAI] Supabase signIn notice:", sbErr);
                }
            }

            // 3. Fallback to backend /api/login if available
            if (!loggedInUser) {
                try {
                    const base = getApiBase();
                    if (base) {
                        const resp = await fetchWithTimeout(`${base}/api/login`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ name: email, password }),
                        }, 3000);
                        if (resp.ok) {
                            const data = await resp.json();
                            loggedInUser = { name: data.name, id: null };
                            _saveLocalAccount(email, password);
                        }
                    }
                } catch (_) {}
            }

            // 4. If account doesn't exist yet, auto-register and log in (Instant access)
            if (!loggedInUser) {
                const list = _getLocalAccounts();
                const userExists = list.some(a => (a.email || "").toLowerCase() === email.toLowerCase());
                if (userExists) {
                    throw new Error("Incorrect password. Please verify and try again.");
                } else {
                    _saveLocalAccount(email, password);
                    loggedInUser = { name: email, id: "local_" + Date.now() };
                }
            }

            currentUser = loggedInUser;
            try { localStorage.setItem("cropAIUser", JSON.stringify(currentUser)); } catch (_) {}
            updateUserUI();
            if (window._navigateTo) window._navigateTo("home");
            loginForm.reset();
            showToast(`Welcome, ${currentUser.name}! 👋`, "success");
            const hp = $("#page-history");
            if (hp && hp.classList.contains("active")) loadHistory();

        } catch (err) {
            const errMsg = _formatAuthError(err);
            if (errDiv) { errDiv.textContent = errMsg; errDiv.style.display = "block"; }
        } finally {
            if (btnText)   btnText.style.display   = "inline";
            if (btnLoader) btnLoader.style.display = "none";
            if (btnSubmit) btnSubmit.disabled = false;
        }
    });

    // ─────────────────────────────────────────────────────────────────────────
    // REGISTER ── Instant Activation (No Confirmation Email Required)
    // ─────────────────────────────────────────────────────────────────────────
    const registerForm = $("#register-form");
    if (registerForm) registerForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const emailEl    = $("#reg-email");
        const pwEl       = $("#reg-password");
        const cpwEl      = $("#reg-confirm-password");
        const errDiv     = $("#reg-error");
        const btnSubmit  = $("#btn-register-submit");

        const email           = emailEl ? emailEl.value.trim() : "";
        const password        = pwEl    ? pwEl.value           : "";
        const confirmPassword = cpwEl   ? cpwEl.value          : "";

        if (errDiv) errDiv.style.display = "none";

        if (password !== confirmPassword) {
            if (errDiv) { errDiv.textContent = "Passwords do not match!"; errDiv.style.display = "block"; }
            return;
        }
        if (password.length < 6) {
            if (errDiv) { errDiv.textContent = "Password must be at least 6 characters."; errDiv.style.display = "block"; }
            return;
        }

        const btnText   = btnSubmit ? btnSubmit.querySelector(".btn-text")   : null;
        const btnLoader = btnSubmit ? btnSubmit.querySelector(".btn-loader") : null;
        if (btnText)   btnText.style.display   = "none";
        if (btnLoader) btnLoader.style.display = "flex";
        if (btnSubmit) btnSubmit.disabled = true;

        try {
            // 1. Immediately store in Local Account Vault (Zero Email Confirmation, 100% Reliable)
            _saveLocalAccount(email, password);

            // 2. Background sync to Supabase Cloud Auth (non-blocking, no confirmation email triggered in background)
            // Note: We skip background signUp to avoid Supabase sending unwanted confirmation emails.
            // Authentication is fully local via the Local Account Vault above.

            // 3. Immediately activate session
            currentUser = { name: email, id: "user_" + Date.now() };
            try { localStorage.setItem("cropAIUser", JSON.stringify(currentUser)); } catch (_) {}
            updateUserUI();

            if (window._navigateTo) window._navigateTo("home");
            registerForm.reset();
            if ($("#pw-strength-fill")) { $("#pw-strength-fill").style.width = "0%"; }
            if ($("#pw-strength-label")) { $("#pw-strength-label").textContent = ""; }
            showToast(`Account created! Welcome, ${currentUser.name}! 🌱`, "success");

            const hp = $("#page-history");
            if (hp && hp.classList.contains("active")) loadHistory();

        } catch (err) {
            const errMsg = _formatAuthError(err);
            if (errDiv) { errDiv.textContent = errMsg; errDiv.style.display = "block"; }
        } finally {
            if (btnText)   btnText.style.display   = "inline";
            if (btnLoader) btnLoader.style.display = "none";
            if (btnSubmit) btnSubmit.disabled = false;
        }
    });

    // ─ Logout ─
    const btnLogout = $("#btn-logout");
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

// ── History & Farm Records ──────────────────────────────────
let cachedPredictions = [];
let cachedFarmRecords = [];

async function saveToHistory(record) {
    record.timestamp = new Date().toISOString();
    if (currentUser && currentUser.name) {
        record.user_name = currentUser.name;
    }
    try {
        const local = JSON.parse(localStorage.getItem("cropHistory") || "[]");
        local.unshift(record);
        localStorage.setItem("cropHistory", JSON.stringify(local.slice(0, 100)));
    } catch (_) {}

    try {
        const base = getApiBase();
        if (base) {
            await fetchWithTimeout(`${base}/api/history`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(record),
            }, 4000);
        }
    } catch (_) {}
}

async function saveFarmRecord(eventType, title, crop, summary, payload = {}) {
    const rec = {
        user_name: (currentUser && currentUser.name) || "Farmer",
        event_type: eventType,
        title: title,
        crop: crop || "",
        summary: summary,
        payload: payload,
        created_at: new Date().toISOString()
    };
    try {
        const list = JSON.parse(localStorage.getItem("cropai_farm_records") || "[]");
        list.unshift(rec);
        localStorage.setItem("cropai_farm_records", JSON.stringify(list.slice(0, 150)));
    } catch (_) {}

    try {
        const base = getApiBase();
        if (base) {
            await fetchWithTimeout(`${base}/api/farm-history`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(rec),
            }, 3500);
        }
    } catch (_) {}
    loadFarmRecords();
    showToast("Saved to Farming History", "success");
}

function updateHistoryKPIs(preds, records) {
    const elPreds = $("#kpi-preds");
    const elLogs = $("#kpi-logs");
    const elTop = $("#kpi-top-crop");
    const elConf = $("#kpi-avg-conf");
    if (elPreds) elPreds.textContent = preds.length;
    if (elLogs) elLogs.textContent = records.length;

    if (elTop) {
        if (preds.length === 0) elTop.textContent = "—";
        else {
            const counts = {};
            preds.forEach(p => { if (p.crop) counts[p.crop] = (counts[p.crop] || 0) + 1; });
            const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
            elTop.textContent = top ? top[0] : "—";
        }
    }
    if (elConf) {
        const valid = preds.filter(p => typeof p.confidence === "number" && p.confidence > 0);
        if (valid.length === 0) elConf.textContent = "—";
        else {
            const avg = valid.reduce((s, r) => s + r.confidence, 0) / valid.length;
            elConf.textContent = Math.round(avg * 100) + "%";
        }
    }
}

async function loadHistory() {
    let records = [];
    try {
        records = JSON.parse(localStorage.getItem("cropHistory") || "[]");
        if (currentUser && currentUser.name && currentUser.name !== "Farmer") {
            records = records.filter(r => !r.user_name || r.user_name === currentUser.name);
        }
    } catch (_) { records = []; }

    try {
        const base = getApiBase();
        if (base) {
            const url = currentUser && currentUser.name
                ? `${base}/api/history?user_name=${encodeURIComponent(currentUser.name)}`
                : `${base}/api/history`;
            const resp = await fetchWithTimeout(url, {}, 3500);
            if (resp.ok) {
                const remote = await resp.json();
                if (Array.isArray(remote) && remote.length > 0 && records.length === 0) {
                    records = remote;
                }
            }
        }
    } catch (_) {}

    cachedPredictions = records;
    updateHistoryKPIs(cachedPredictions, cachedFarmRecords);

    const tbody = $("#history-tbody");
    const table = $("#history-table");
    const empty = $("#history-empty");
    if (!tbody || !table || !empty) return;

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

async function loadFarmRecords() {
    let list = [];
    try {
        list = JSON.parse(localStorage.getItem("cropai_farm_records") || "[]");
    } catch (_) { list = []; }

    try {
        const base = getApiBase();
        if (base) {
            const url = currentUser && currentUser.name
                ? `${base}/api/farm-history?user_name=${encodeURIComponent(currentUser.name)}`
                : `${base}/api/farm-history`;
            const resp = await fetchWithTimeout(url, {}, 3500);
            if (resp.ok) {
                const remote = await resp.json();
                if (Array.isArray(remote) && remote.length > 0 && list.length === 0) list = remote;
            }
        }
    } catch (_) {}

    cachedFarmRecords = list;
    updateHistoryKPIs(cachedPredictions, cachedFarmRecords);

    const tbody = $("#farm-records-tbody");
    const table = $("#farm-records-table");
    const empty = $("#farm-records-empty");
    if (!tbody || !table || !empty) return;

    if (list.length === 0) {
        table.style.display = "none";
        empty.style.display = "flex";
        return;
    }

    empty.style.display = "none";
    table.style.display = "table";
    const typeIcons = {
        fertilizer: "🌾 Fertilizer",
        irrigation: "💧 Irrigation",
        profit: "💰 Profit",
        pest_detection: "🐛 Pest Scan",
        rotation: "🔄 Rotation",
        calendar: "📅 Calendar"
    };
    tbody.innerHTML = list.map(r => {
        const dt = r.created_at ? new Date(r.created_at).toLocaleString() : "—";
        return `
            <tr>
                <td>${dt}</td>
                <td>${typeIcons[r.event_type] || r.event_type}</td>
                <td style="text-transform:capitalize;font-weight:600;">${r.crop || "—"}</td>
                <td>${r.title || ""}</td>
                <td>${r.summary || ""}</td>
            </tr>
        `;
    }).join("");
}

function initHistory() {
    const tabPreds = $("#hist-tab-preds");
    const tabRecs = $("#hist-tab-records");
    const wrapPreds = $("#history-wrapper");
    const wrapRecs = $("#farm-records-wrapper");
    if (tabPreds && tabRecs) {
        tabPreds.addEventListener("click", () => {
            tabPreds.classList.add("active");
            tabRecs.classList.remove("active");
            if (wrapPreds) wrapPreds.style.display = "block";
            if (wrapRecs) wrapRecs.style.display = "none";
        });
        tabRecs.addEventListener("click", () => {
            tabRecs.classList.add("active");
            tabPreds.classList.remove("active");
            if (wrapPreds) wrapPreds.style.display = "none";
            if (wrapRecs) wrapRecs.style.display = "block";
            loadFarmRecords();
        });
    }

    const btnExport = $("#btn-export-history");
    if (btnExport) {
        btnExport.addEventListener("click", () => {
            const rows = cachedPredictions || [];
            if (!rows.length && !(cachedFarmRecords || []).length) {
                showToast("No history records to export", "info");
                return;
            }
            let csv = "Type,Date,Crop,Details,Summary\n";
            rows.forEach(r => {
                csv += `Prediction,"${r.timestamp || ""}","${r.crop}","N:${r.N} P:${r.P} K:${r.K} pH:${r.ph}","Confidence ${Math.round((r.confidence || 0) * 100)}%"\n`;
            });
            (cachedFarmRecords || []).forEach(r => {
                csv += `"${r.event_type}","${r.created_at || ""}","${r.crop || ""}","${(r.title || "").replace(/"/g, "'")}","${(r.summary || "").replace(/"/g, "'")}"\n`;
            });
            const link = document.createElement("a");
            link.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
            link.download = "cropai_farming_history.csv";
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            showToast("Exported Farming History CSV", "success");
        });
    }

    const btnClear = $("#btn-clear-history"); if (!btnClear) return;
    btnClear.addEventListener("click", async () => {
        if (!confirm("Clear all prediction and farm records?")) return;
        try {
            localStorage.removeItem("cropHistory");
            localStorage.removeItem("cropai_farm_records");
        } catch (_) {}
        loadHistory();
        loadFarmRecords();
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
    if (activeUrlEl) activeUrlEl.textContent = getApiBase() || "On-Device AI Engine";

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
    const statusPill = $("#server-status-btn");
    const statusLabel = $("#server-status-label");
    const liveStatusEl = $("#server-live-status-text");
    const liveDbEl = $("#server-live-db-text");
    const activeUrlEl = $("#server-live-active-url");
    const base = getApiBase();
    if (activeUrlEl) activeUrlEl.textContent = base ? base : "On-Device AI Engine (Active)";

    let supabaseOk = false;
    let backendOk = false;

    // (a) Check Supabase with getSession
    if (supabaseClient) {
        try { const { error } = await supabaseClient.auth.getSession(); supabaseOk = !error; }
        catch (_) { supabaseOk = false; }
    }

    // (b) Fetch /api/health with 3-second timeout
    if (base) {
        try {
            const resp = await fetchWithTimeout(`${base}/api/health`, {}, 3000);
            backendOk = resp.ok;
        } catch (_) { backendOk = false; }
    }

    if (statusPill) statusPill.classList.remove("connected", "error", "warning");

    // The app is ALWAYS fully operational & connected because On-Device AI is always loaded
    if (statusPill) statusPill.classList.add("connected");

    if (backendOk) {
        if (statusLabel) statusLabel.textContent = "Online · Cloud & Local";
        if (liveStatusEl) liveStatusEl.innerHTML = '<span style="color:#22c55e;">● Online · Cloud AI & On-Device AI Active</span>';
        if (liveDbEl) liveDbEl.textContent = supabaseOk ? "Supabase PostgreSQL (Cloud)" : "Local JSON";
    } else {
        if (statusLabel) statusLabel.textContent = "Active · AI Ready";
        if (liveStatusEl) liveStatusEl.innerHTML = '<span style="color:#22c55e;">● Active · On-Device Random Forest (100% Reliable Offline & Online)</span>';
        if (liveDbEl) liveDbEl.textContent = supabaseOk ? "Supabase PostgreSQL (Cloud)" : "Device Storage (Offline Cache)";
    }
}

// ── Advanced Smart Farming Suite ────────────────────────────
function _formatInr(val) {
    return "₹" + Math.round(Number(val || 0)).toLocaleString("en-IN");
}

function initAdvancedTools() {
    if (typeof CropAIEngine === "undefined" || !CropAIEngine.AGRONOMY_DB) return;
    const db = CropAIEngine.AGRONOMY_DB;
    const cropNames = Object.keys(db);

    function fillCropSelect(selector, includeGeneral = false, defaultCrop = "rice") {
        const sel = $(selector);
        if (!sel) return;
        sel.innerHTML = "";
        if (includeGeneral) {
            const opt = document.createElement("option");
            opt.value = "";
            opt.textContent = "🌱 General Crop Target";
            sel.appendChild(opt);
        }
        cropNames.forEach(name => {
            const opt = document.createElement("option");
            opt.value = name;
            opt.textContent = `${db[name].emoji} ${name.charAt(0).toUpperCase() + name.slice(1)}`;
            if (name === defaultCrop) opt.selected = true;
            sel.appendChild(opt);
        });
    }

    fillCropSelect("#fert-crop", true, "");
    fillCropSelect("#irr-crop", false, "rice");
    fillCropSelect("#cal-crop", false, "rice");
    fillCropSelect("#prof-crop", false, "rice");
    fillCropSelect("#rot-crop", false, "rice");
    fillCropSelect("#pest-crop", true, "");
    fillCropSelect("#cmp-crop-1", false, "rice");
    fillCropSelect("#cmp-crop-2", false, "wheat");
    fillCropSelect("#cmp-crop-3", false, "maize");

    // Tab switcher inside #page-advanced
    const tabBtns = $$(".adv-tab-btn");
    const panels = $$(".adv-panel");
    function openAdvTab(tabName) {
        tabBtns.forEach(b => b.classList.toggle("active", b.dataset.adv === tabName));
        panels.forEach(p => p.classList.toggle("active", p.id === `adv-panel-${tabName}`));
        if (tabName === "alerts") refreshSmartAlerts();
        if (tabName === "compare") runCompare();
        if (tabName === "rotation") runRotation();
        if (tabName === "calendar") renderSavedCalendar();
    }
    tabBtns.forEach(btn => btn.addEventListener("click", () => openAdvTab(btn.dataset.adv)));
    window._openAdvTab = openAdvTab;

    // 1️⃣ Fertilizer Recommendation
    $("#btn-fert-sync")?.addEventListener("click", () => {
        const n = $("#input-n")?.value, p = $("#input-p")?.value, k = $("#input-k")?.value, ph = $("#input-ph")?.value;
        if (n && p && k && ph) {
            $("#fert-n").value = n; $("#fert-p").value = p; $("#fert-k").value = k; $("#fert-ph").value = ph;
            showToast("Synced NPK & pH from Field Form", "success");
        } else if (latestCoordinates && CropAIEngine.estimateSoil) {
            const est = CropAIEngine.estimateSoil(latestCoordinates.latitude, latestCoordinates.longitude);
            $("#fert-n").value = est.nitrogen; $("#fert-p").value = est.phosphorus; $("#fert-k").value = est.potassium; $("#fert-ph").value = est.ph;
            showToast("Synced soil profile from GPS location", "success");
        } else {
            showToast("Detect GPS location on Recommend page or enter soil values manually", "info");
        }
    });

    $("#fert-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            crop: $("#fert-crop").value,
            area_acres: parseFloat($("#fert-area").value) || 1,
            nitrogen: parseFloat($("#fert-n").value) || 0,
            phosphorus: parseFloat($("#fert-p").value) || 0,
            potassium: parseFloat($("#fert-k").value) || 0,
            ph: parseFloat($("#fert-ph").value) || 6.5,
            user_name: (currentUser && currentUser.name) || "Farmer"
        };
        let res = null;
        try {
            const base = getApiBase();
            if (base) {
                const resp = await fetchWithTimeout(`${base}/api/fertilizer`, {
                    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
                }, 3000);
                if (resp.ok) res = await resp.json();
            }
        } catch (_) {}
        if (!res) res = CropAIEngine.recommendFertilizer(payload);

        const st = res.status || {};
        const tag = s => `<span class="status-pill-tag tag-${String(s).toLowerCase()}">${s}</span>`;
        $("#fert-result").innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
                <div><span class="result-badge">Soil Nutrient Prescription</span><h3 style="margin-top:8px;font-size:1.35rem;">${res.fertilizer}</h3></div>
                <button type="button" class="btn btn-sm btn-outline" id="btn-save-fert-rec">💾 Save Record</button>
            </div>
            <p style="font-size:0.9rem;color:var(--gray-300);margin-bottom:16px;">${res.reason}</p>
            <div class="adv-kpi-grid">
                <div class="adv-kpi-box"><small>Nitrogen (N)</small><strong>${payload.nitrogen}</strong><div style="margin-top:6px;">${tag(st.N || "Optimal")}</div></div>
                <div class="adv-kpi-box"><small>Phosphorus (P)</small><strong>${payload.phosphorus}</strong><div style="margin-top:6px;">${tag(st.P || "Optimal")}</div></div>
                <div class="adv-kpi-box"><small>Potassium (K)</small><strong>${payload.potassium}</strong><div style="margin-top:6px;">${tag(st.K || "Optimal")}</div></div>
                <div class="adv-kpi-box"><small>Soil pH</small><strong>${payload.ph}</strong><div style="margin-top:6px;">${tag(st.pH || "Optimal")}</div></div>
            </div>
            <h4 style="margin:16px 0 10px;">Dosage Schedule (${res.area_acres} acres)</h4>
            ${(res.prescriptions || []).map(p => `
                <div class="adv-item-card">
                    <h4>${p.name} — <strong>${p.dosage_per_acre_kg} kg/acre</strong> (Total: ${p.total_kg} kg)</h4>
                    <p>${p.timing}</p>
                </div>
            `).join("")}
            <div class="adv-item-card" style="border-left-color:var(--amber-400);">
                <h4>🌿 Organic Soil Booster</h4>
                <p>${res.organic_boost}</p>
            </div>
        `;
        $("#btn-save-fert-rec")?.addEventListener("click", () => {
            saveFarmRecord("fertilizer", `Fertilizer: ${res.fertilizer}`, res.crop, `${payload.area_acres} ac · ${res.reason}`, res);
        });
    });

    // 2️⃣ Irrigation Advisor
    $("#btn-irr-sync")?.addEventListener("click", () => {
        const t = $("#input-temp")?.value, h = $("#input-humidity")?.value, r = $("#input-rainfall")?.value;
        if (t && h) {
            $("#irr-temp").value = t; $("#irr-hum").value = h; $("#irr-rain").value = r || 0;
            showToast("Synced live weather values", "success");
        } else {
            showToast("Weather fields filled once GPS is detected", "info");
        }
    });

    $("#irr-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const params = {
            crop: $("#irr-crop").value,
            growth_stage: $("#irr-stage").value,
            soil_type: $("#irr-soil").value,
            area_acres: parseFloat($("#irr-area").value) || 1,
            temperature: parseFloat($("#irr-temp").value) || 28,
            humidity: parseFloat($("#irr-hum").value) || 65,
            rainfall: parseFloat($("#irr-rain").value) || 0,
            user_name: (currentUser && currentUser.name) || "Farmer"
        };
        let res = null;
        try {
            const base = getApiBase();
            if (base) {
                const qs = new URLSearchParams(params).toString();
                const resp = await fetchWithTimeout(`${base}/api/irrigation?${qs}`, {}, 3000);
                if (resp.ok) res = await resp.json();
            }
        } catch (_) {}
        if (!res) res = CropAIEngine.adviseIrrigation(params);

        $("#irr-result").innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
                <div><span class="result-badge">Irrigation Plan</span><h3 style="margin-top:8px;font-size:1.35rem;">${res.action_status}</h3></div>
                <button type="button" class="btn btn-sm btn-outline" id="btn-save-irr-rec">💾 Save Record</button>
            </div>
            <div class="adv-kpi-grid">
                <div class="adv-kpi-box"><small>Per Acre</small><strong>${Number(res.liters_per_acre).toLocaleString()} L</strong></div>
                <div class="adv-kpi-box"><small>Total (${res.area_acres} ac)</small><strong>${Number(res.total_liters).toLocaleString()} L</strong></div>
                <div class="adv-kpi-box amber"><small>Next Date</small><strong>${res.suggestion_date}</strong></div>
                <div class="adv-kpi-box"><small>Interval</small><strong>Every ${res.interval_days} days</strong></div>
            </div>
            <div class="adv-item-card">
                <h4>⏰ Best Time & Water Depth</h4>
                <p>Recommended depth: <strong>${res.recommended_mm} mm</strong> (Daily crop need: ${res.daily_water_mm} mm/day).<br>Best window: <strong>${res.best_time}</strong>.</p>
            </div>
            <div class="adv-item-card" style="border-left-color:var(--amber-400);">
                <h4>💧 Smart Conservation Tip</h4>
                <p>${res.method_tip}</p>
            </div>
        `;
        $("#btn-save-irr-rec")?.addEventListener("click", () => {
            saveFarmRecord("irrigation", `Irrigation: ${res.recommended_mm} mm (${res.suggestion_date})`, res.crop, `${Number(res.total_liters).toLocaleString()} L total · Every ${res.interval_days} days`, res);
        });
    });

    // 3️⃣ Crop Calendar
    const calSowEl = $("#cal-sow");
    if (calSowEl && !calSowEl.value) calSowEl.value = new Date().toISOString().slice(0, 10);

    function getSavedCalendar() {
        try { return JSON.parse(localStorage.getItem("cropai_calendar") || "[]"); } catch (_) { return []; }
    }
    function renderSavedCalendar() {
        const container = $("#cal-saved-list");
        if (!container) return;
        const items = getSavedCalendar();
        if (!items.length) {
            container.innerHTML = `<p style="color:var(--gray-400);font-size:0.85rem;">No saved crop schedules yet.</p>`;
            return;
        }
        container.innerHTML = items.map((it, idx) => `
            <div class="cal-saved-row">
                <div>
                    <strong style="text-transform:capitalize;">${(db[it.crop_name] || {}).emoji || "🌱"} ${it.crop_name}</strong> (${it.area_acres || 1} ac)<br>
                    <small style="color:var(--gray-400);">Sow: ${it.sowing_date} → Harvest: ${it.harvest_date}${it.notes ? " · " + it.notes : ""}</small>
                </div>
                <button type="button" class="btn btn-sm btn-outline" data-cal-del="${idx}">✕</button>
            </div>
        `).join("");
        container.querySelectorAll("[data-cal-del]").forEach(btn => {
            btn.addEventListener("click", () => {
                const list = getSavedCalendar();
                list.splice(parseInt(btn.dataset.calDel, 10), 1);
                localStorage.setItem("cropai_calendar", JSON.stringify(list));
                renderSavedCalendar();
            });
        });
    }

    function previewCalendar() {
        const crop = $("#cal-crop")?.value || "rice";
        const sow = $("#cal-sow")?.value || new Date().toISOString().slice(0, 10);
        const area = parseFloat($("#cal-area")?.value) || 1;
        const tl = CropAIEngine.getCropTimeline(crop, sow, area);
        $("#cal-result").innerHTML = `
            <span class="result-badge">Growth Timeline · ${tl.season}</span>
            <h3 style="margin:10px 0;font-size:1.45rem;text-transform:capitalize;">${tl.emoji} ${tl.crop} (${tl.duration_days} Days)</h3>
            <div class="adv-kpi-grid">
                <div class="adv-kpi-box"><small>Sowing Date</small><strong>${tl.sowing_date}</strong></div>
                <div class="adv-kpi-box amber"><small>Expected Harvest</small><strong>${tl.harvest_date}</strong></div>
                <div class="adv-kpi-box"><small>Progress</small><strong>${tl.progress_percent}%</strong></div>
            </div>
            <div style="margin-top:16px;">
                ${tl.stages.map((s, i) => `
                    <div class="adv-item-card">
                        <h4>Stage ${i + 1}: ${s.stage} <small style="display:inline;color:var(--green-400);">(${s.start_date} to ${s.end_date})</small></h4>
                        <p>${s.action}</p>
                    </div>
                `).join("")}
            </div>
        `;
    }
    $("#btn-cal-preview")?.addEventListener("click", previewCalendar);
    $("#cal-crop")?.addEventListener("change", previewCalendar);
    $("#cal-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const crop = $("#cal-crop").value;
        const sow = $("#cal-sow").value;
        const area = parseFloat($("#cal-area").value) || 1;
        const notes = $("#cal-notes").value.trim();
        const tl = CropAIEngine.getCropTimeline(crop, sow, area);
        const entry = {
            crop_name: tl.crop, sowing_date: tl.sowing_date, harvest_date: tl.harvest_date,
            area_acres: area, notes: notes, user_name: (currentUser && currentUser.name) || "Farmer"
        };
        const list = getSavedCalendar();
        list.unshift(entry);
        try { localStorage.setItem("cropai_calendar", JSON.stringify(list.slice(0, 50))); } catch (_) {}
        try {
            const base = getApiBase();
            if (base) fetchWithTimeout(`${base}/api/calendar`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(entry) }, 3500).catch(() => {});
        } catch (_) {}
        previewCalendar();
        renderSavedCalendar();
        saveFarmRecord("calendar", `Sowing Scheduled: ${tl.crop}`, tl.crop, `Sow ${tl.sowing_date} → Harvest ${tl.harvest_date}`, entry);
    });
    previewCalendar();
    renderSavedCalendar();

    // 4️⃣ Location-Based Farming
    async function runLocationAnalysis(lat, lon, labelOverride = "") {
        const resEl = $("#loc-result");
        resEl.innerHTML = `<div class="adv-empty-state"><span>📡</span><p>Analyzing local climate, topsoil NPK & AI crop suitability...</p></div>`;
        let soil = CropAIEngine.estimateSoil(lat, lon);
        let weather = { temperature: 28, humidity: 68, rainfall: 50, description: "Regional Climate", city: labelOverride };
        try {
            const w = await CropAIEngine.fetchWeatherDirect(lat, lon);
            if (w) weather = { ...w, city: labelOverride || w.city || `${lat.toFixed(3)}, ${lon.toFixed(3)}` };
        } catch (_) {}

        let report = null;
        try {
            const base = getApiBase();
            if (base) {
                const resp = await fetchWithTimeout(`${base}/api/location-recommend?lat=${lat}&lon=${lon}`, {}, 3500);
                if (resp.ok) report = await resp.json();
            }
        } catch (_) {}
        if (!report || !report.top_crops || !report.top_crops.length) {
            report = CropAIEngine.recommendByLocation(soil, weather, labelOverride || weather.city);
        }

        const w = report.weather || weather;
        const s = report.soil || soil;
        resEl.innerHTML = `
            <span class="result-badge">Hyper-Local Farm Report</span>
            <h3 style="margin:10px 0 4px;font-size:1.4rem;">📍 ${report.location || `${lat.toFixed(3)}, ${lon.toFixed(3)}`}</h3>
            <p style="color:var(--gray-400);font-size:0.88rem;margin-bottom:14px;">${w.description || "Current weather"} · GPS (${lat.toFixed(4)}, ${lon.toFixed(4)})</p>
            <div class="adv-kpi-grid">
                <div class="adv-kpi-box"><small>Temperature</small><strong>${w.temperature}°C</strong></div>
                <div class="adv-kpi-box"><small>Humidity</small><strong>${w.humidity}%</strong></div>
                <div class="adv-kpi-box"><small>Rainfall</small><strong>${w.rainfall} mm</strong></div>
                <div class="adv-kpi-box amber"><small>Topsoil NPK / pH</small><strong>${s.nitrogen}-${s.phosphorus}-${s.potassium} · pH ${s.ph}</strong></div>
            </div>
            <h4 style="margin:18px 0 10px;">🏆 Top 5 Crops Ranked for Your Location</h4>
            ${(report.top_crops || []).map((c, i) => `
                <div class="adv-item-card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                    <div>
                        <h4 style="text-transform:capitalize;">#${i + 1} ${c.emoji} ${c.crop} — <strong>${Math.round((c.confidence || 0) * 100)}% Match</strong></h4>
                        <small>${c.season || ""} · Water Demand: ${c.water_level || "Moderate"}</small>
                    </div>
                    <button type="button" class="btn btn-sm btn-outline" data-loc-profit="${c.crop}">💰 Estimate Profit</button>
                </div>
            `).join("")}
        `;
        resEl.querySelectorAll("[data-loc-profit]").forEach(btn => {
            btn.addEventListener("click", () => {
                const cropChoice = btn.dataset.locProfit;
                if ($("#prof-crop")) {
                    $("#prof-crop").value = cropChoice;
                    applyProfitPreset(cropChoice);
                }
                openAdvTab("profit");
            });
        });
    }

    $("#btn-loc-analyze")?.addEventListener("click", () => {
        if (latestCoordinates) {
            runLocationAnalysis(latestCoordinates.latitude, latestCoordinates.longitude);
        } else if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(pos => {
                latestCoordinates = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
                runLocationAnalysis(pos.coords.latitude, pos.coords.longitude);
            }, () => {
                showToast("Enable GPS permission or search by city name below", "error");
            }, { timeout: 10000 });
        } else {
            showToast("GPS not supported; please search your city below", "error");
        }
    });

    $("#btn-loc-city")?.addEventListener("click", async () => {
        const city = ($("#loc-city-input")?.value || "").trim();
        if (city.length < 2) { showToast("Enter a valid city name", "error"); return; }
        try {
            const g = await CropAIEngine.geocodeCityDirect(city);
            latestCoordinates = { latitude: g.latitude, longitude: g.longitude };
            runLocationAnalysis(g.latitude, g.longitude, g.name);
        } catch (err) {
            showToast("City lookup failed — check spelling or network", "error");
        }
    });

    // 5️⃣ Profit Calculator
    function applyProfitPreset(cropName) {
        const p = db[cropName];
        if (!p) return;
        $("#prof-yield").value = p.yieldAcre;
        $("#prof-price").value = p.priceTon;
        $("#prof-seed").value = p.seedCost;
        $("#prof-fert").value = p.fertCost;
        $("#prof-irr").value = p.irrCost;
        $("#prof-labor").value = p.laborCost + p.otherCost;
    }
    $("#btn-profit-preset")?.addEventListener("click", () => {
        applyProfitPreset($("#prof-crop").value);
        showToast("Loaded average acre preset for " + $("#prof-crop").value, "success");
    });
    $("#prof-crop")?.addEventListener("change", () => applyProfitPreset($("#prof-crop").value));
    applyProfitPreset("rice");

    $("#profit-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const req = {
            crop: $("#prof-crop").value,
            area_acres: parseFloat($("#prof-area").value) || 1,
            expected_yield_per_acre: parseFloat($("#prof-yield").value) || 0,
            market_price_per_unit: parseFloat($("#prof-price").value) || 0,
            seed_cost: parseFloat($("#prof-seed").value) || 0,
            fertilizer_cost: parseFloat($("#prof-fert").value) || 0,
            irrigation_cost: parseFloat($("#prof-irr").value) || 0,
            labor_cost: parseFloat($("#prof-labor").value) || 0
        };
        let res = null;
        try {
            const base = getApiBase();
            if (base) {
                const resp = await fetchWithTimeout(`${base}/api/profit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(req) }, 3000);
                if (resp.ok) res = await resp.json();
            }
        } catch (_) {}
        if (!res) res = CropAIEngine.calculateProfit(req);

        $("#profit-result").innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
                <div><span class="result-badge">Farm Economics Estimate</span><h3 style="margin-top:8px;font-size:1.35rem;text-transform:capitalize;">${(db[res.crop] || {}).emoji || "💰"} ${res.crop} (${res.area_acres} Acres)</h3></div>
                <button type="button" class="btn btn-sm btn-outline" id="btn-save-profit-rec">💾 Save Record</button>
            </div>
            <div class="adv-kpi-grid">
                <div class="adv-kpi-box amber"><small>Total Investment</small><strong>${_formatInr(res.total_investment)}</strong></div>
                <div class="adv-kpi-box"><small>Gross Revenue</small><strong>${_formatInr(res.revenue)}</strong></div>
                <div class="adv-kpi-box ${res.profitable ? "" : "danger"}"><small>Net Profit</small><strong>${_formatInr(res.profit)}</strong></div>
                <div class="adv-kpi-box ${res.profitable ? "" : "danger"}"><small>Profit / Acre</small><strong>${_formatInr(res.profit_per_acre)}</strong></div>
                <div class="adv-kpi-box"><small>ROI %</small><strong>${res.roi_percent}%</strong></div>
                <div class="adv-kpi-box"><small>Break-Even Yield</small><strong>${res.breakeven_yield_per_acre} t/ac</strong></div>
            </div>
            <div class="adv-item-card">
                <h4>Production Output Summary</h4>
                <p>Estimated Total Harvest: <strong>${res.total_yield} Tons</strong> · Input Cost per Acre: <strong>${_formatInr(res.cost_per_acre)}</strong></p>
            </div>
        `;
        $("#btn-save-profit-rec")?.addEventListener("click", () => {
            saveFarmRecord("profit", `Profit Calc: ${_formatInr(res.profit)}`, res.crop, `${res.area_acres} ac · Revenue ${_formatInr(res.revenue)} · ROI ${res.roi_percent}%`, res);
        });
    });

    // 6️⃣ Crop Rotation
    async function runRotation() {
        const current = $("#rot-crop")?.value || "rice";
        let res = null;
        try {
            const base = getApiBase();
            if (base) {
                const resp = await fetchWithTimeout(`${base}/api/rotation?current_crop=${encodeURIComponent(current)}`, {}, 3000);
                if (resp.ok) res = await resp.json();
            }
        } catch (_) {}
        if (!res || !res.recommendations) res = CropAIEngine.getCropRotation(current);

        const cycleNames = (res.three_season_cycle || []).map(c => `${(db[c] || {}).emoji || "🌱"} ${c.charAt(0).toUpperCase() + c.slice(1)}`).join("  ➔  ");
        $("#rot-result").innerHTML = `
            <span class="result-badge">Soil Regeneration Plan · ${res.current_family}</span>
            <h3 style="margin:10px 0;font-size:1.35rem;text-transform:capitalize;">After ${res.current_emoji} ${res.current_crop}</h3>
            <p style="font-size:0.9rem;color:var(--gray-300);">${res.soil_health_note}</p>
            <div class="rotation-chain">📅 3-Season Cycle: &nbsp; ${cycleNames}</div>
            ${(res.recommendations || []).map((r, idx) => `
                <div class="adv-item-card">
                    <h4>Option #${idx + 1}: ${r.emoji} <span style="text-transform:capitalize;">${r.crop}</span> <small style="display:inline;color:var(--green-400);">(${r.season})</small></h4>
                    <p>${r.reason}</p>
                    <small>Family: ${r.family} · Role: ${String(r.nitrogen_role || "").replace("_", " ")}</small>
                </div>
            `).join("")}
        `;
    }
    $("#btn-rot-check")?.addEventListener("click", runRotation);
    $("#rot-crop")?.addEventListener("change", runRotation);
    runRotation();

    // 7️⃣ Pest Detection (Canvas Pixel Color Scanner + Symptoms + Backend)
    let uploadedPestFile = null;
    let uploadedPixelStats = { yellow_ratio: 0, brown_ratio: 0, white_ratio: 0, green_ratio: 0.7 };
    const pestDropzone = $("#pest-dropzone");
    const pestInput = $("#pest-file-input");

    pestDropzone?.addEventListener("click", () => pestInput?.click());
    pestInput?.addEventListener("change", () => {
        const file = pestInput.files && pestInput.files[0];
        if (!file) return;
        uploadedPestFile = file;
        $("#pest-file-name").textContent = `Loaded: ${file.name}`;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = $("#pest-preview-img");
            img.src = ev.target.result;
            $("#pest-preview-wrap").style.display = "block";
            const probe = new Image();
            probe.onload = () => {
                const canvas = $("#pest-analysis-canvas");
                const ctx = canvas.getContext("2d");
                ctx.drawImage(probe, 0, 0, 96, 96);
                const data = ctx.getImageData(0, 0, 96, 96).data;
                let g = 0, y = 0, b = 0, w = 0, total = data.length / 4;
                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i], gr = data[i + 1], bl = data[i + 2];
                    if (r > 205 && gr > 205 && bl > 205) w++;
                    else if (gr > r + 15 && gr > bl + 15) g++;
                    else if (r > 150 && gr > 130 && bl < 95) y++;
                    else if (r > 70 && r < 175 && gr < 120 && bl < 80) b++;
                }
                uploadedPixelStats = {
                    green_ratio: Number((g / total).toFixed(2)),
                    yellow_ratio: Number((y / total).toFixed(2)),
                    brown_ratio: Number((b / total).toFixed(2)),
                    white_ratio: Number((w / total).toFixed(2)),
                };
            };
            probe.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    });

    $$(".symptom-chip").forEach(chip => {
        chip.addEventListener("click", () => chip.classList.toggle("selected"));
    });

    $("#pest-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const selectedSymptoms = Array.from($$(".symptom-chip.selected")).map(c => c.dataset.sym).join(" ");
        if (!uploadedPestFile && !selectedSymptoms) {
            showToast("Upload a leaf photo or select observed symptoms", "error");
            return;
        }
        const crop = $("#pest-crop").value;
        let res = null;
        try {
            const base = getApiBase();
            if (base) {
                const fd = new FormData();
                if (uploadedPestFile) fd.append("file", uploadedPestFile);
                fd.append("crop", crop);
                fd.append("symptoms", selectedSymptoms);
                fd.append("yellow_ratio", uploadedPixelStats.yellow_ratio);
                fd.append("brown_ratio", uploadedPixelStats.brown_ratio);
                fd.append("white_ratio", uploadedPixelStats.white_ratio);
                fd.append("green_ratio", uploadedPixelStats.green_ratio);
                fd.append("user_name", (currentUser && currentUser.name) || "Farmer");
                const resp = await fetchWithTimeout(`${base}/api/pest-detect`, { method: "POST", body: fd }, 4000);
                if (resp.ok) res = await resp.json();
            }
        } catch (_) {}
        if (!res) {
            res = CropAIEngine.detectPest({
                crop, symptoms: selectedSymptoms,
                filename: uploadedPestFile ? uploadedPestFile.name : "",
                ...uploadedPixelStats
            });
        }
        const sevClass = String(res.severity || "moderate").toLowerCase();
        $("#pest-result").innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
                <div>
                    <span class="status-pill-tag tag-${sevClass}">${res.severity} Severity</span>
                    <h3 style="margin-top:8px;font-size:1.3rem;">${res.pest_name}</h3>
                </div>
                <button type="button" class="btn btn-sm btn-outline" id="btn-save-pest-rec">💾 Save Scan</button>
            </div>
            <div class="adv-kpi-grid">
                <div class="adv-kpi-box"><small>Match Confidence</small><strong>${Math.round((res.confidence || 0.85) * 100)}%</strong></div>
                <div class="adv-kpi-box amber"><small>Leaf Green Index</small><strong>${res.leaf_health_index || 70}%</strong></div>
            </div>
            <div class="adv-item-card"><h4>🌿 Organic Treatment</h4><p>${res.organic_treatment}</p></div>
            <div class="adv-item-card" style="border-left-color:var(--amber-400);"><h4>🧪 Chemical Control (Severe Cases)</h4><p>${res.chemical_treatment}</p></div>
            <div class="adv-item-card"><h4>🛡️ Prevention Tips</h4><p>${res.prevention}</p></div>
        `;
        $("#btn-save-pest-rec")?.addEventListener("click", () => {
            saveFarmRecord("pest_detection", res.pest_name, res.crop, `${res.severity} severity (${Math.round(res.confidence * 100)}% confidence)`, res);
        });
    });

    // 8️⃣ Crop Comparison
    async function runCompare() {
        const crops = [$("#cmp-crop-1")?.value || "rice", $("#cmp-crop-2")?.value || "wheat", $("#cmp-crop-3")?.value || "maize"];
        let comparisons = null;
        try {
            const base = getApiBase();
            if (base) {
                const resp = await fetchWithTimeout(`${base}/api/crop-compare`, {
                    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ crops })
                }, 3000);
                if (resp.ok) { const j = await resp.json(); comparisons = j.comparisons; }
            }
        } catch (_) {}
        if (!comparisons) comparisons = CropAIEngine.compareCrops(crops);

        const maxProfit = Math.max(...comparisons.map(c => c.profit_estimate));
        const minWater = Math.min(...comparisons.map(c => c.water_use));
        const minDur = Math.min(...comparisons.map(c => c.duration_days));

        $("#cmp-result").innerHTML = `<div class="cmp-cards-grid">${comparisons.map(c => `
            <div class="glass-card cmp-crop-card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <h3 style="text-transform:capitalize;font-size:1.35rem;">${c.emoji} ${c.crop}</h3>
                    ${c.profit_estimate === maxProfit ? `<span class="status-pill-tag tag-optimal">Top Profit</span>` : ""}
                </div>
                <div class="cmp-metric-row"><span>💧 Water Needed</span><strong>${c.water_use} mm (${c.water_level})${c.water_use === minWater ? " 🏆" : ""}</strong></div>
                <div class="cmp-metric-row"><span>⏱️ Duration</span><strong>${c.duration_days} days${c.duration_days === minDur ? " ⚡" : ""}</strong></div>
                <div class="cmp-metric-row"><span>🌾 Avg Yield</span><strong>${c.expected_yield} t/acre</strong></div>
                <div class="cmp-metric-row"><span>💰 Est. Profit/ac</span><strong style="color:var(--green-400);">${_formatInr(c.profit_estimate)}</strong></div>
                <div class="cmp-metric-row"><span>📅 Season</span><strong>${c.season}</strong></div>
                <div class="cmp-metric-row"><span>🌡️ Temp / pH</span><strong>${c.ideal_temp} · ${c.ideal_ph}</strong></div>
            </div>
        `).join("")}</div>`;
    }
    $("#btn-cmp-run")?.addEventListener("click", runCompare);
    ["#cmp-crop-1", "#cmp-crop-2", "#cmp-crop-3"].forEach(s => $(s)?.addEventListener("change", runCompare));
    runCompare();

    // 9️⃣ Smart Alerts
    function getCustomAlerts() {
        try { return JSON.parse(localStorage.getItem("cropai_custom_alerts") || "[]"); } catch (_) { return []; }
    }
    async function refreshSmartAlerts() {
        const temp = parseFloat($("#input-temp")?.value) || 29;
        const hum = parseFloat($("#input-humidity")?.value) || 72;
        const rain = parseFloat($("#input-rainfall")?.value) || 0;
        const n = $("#input-n")?.value ? parseFloat($("#input-n").value) : null;
        const crop = $("#irr-crop")?.value || "";
        const autoAlerts = CropAIEngine.generateSmartAlerts({ temperature: temp, humidity: hum, rainfall: rain, crop, nitrogen: n });
        const custom = getCustomAlerts();
        const all = [...custom, ...autoAlerts];

        const badge = $("#nav-alerts-badge");
        if (badge) badge.textContent = all.length;

        const container = $("#alerts-list");
        if (!container) return;
        const icons = { rain: "🌧️", irrigation: "💧", fertilizer: "🌾", disease: "🐛" };
        container.innerHTML = all.map((a, idx) => `
            <div class="glass-card alert-card">
                <div>
                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
                        <span>${icons[a.category] || "🔔"}</span>
                        <span class="status-pill-tag tag-${a.severity || "info"}">${(a.severity || "info").toUpperCase()}</span>
                        <strong style="font-size:1rem;">${a.title}</strong>
                    </div>
                    <p style="font-size:0.88rem;color:var(--gray-300);line-height:1.5;">${a.message}</p>
                </div>
                ${a.custom ? `<button type="button" class="btn btn-sm btn-outline" data-del-alert="${idx}">Done</button>` : ""}
            </div>
        `).join("");

        container.querySelectorAll("[data-del-alert]").forEach(btn => {
            btn.addEventListener("click", () => {
                const list = getCustomAlerts();
                list.splice(parseInt(btn.dataset.delAlert, 10), 1);
                localStorage.setItem("cropai_custom_alerts", JSON.stringify(list));
                refreshSmartAlerts();
            });
        });
    }

    $("#btn-alerts-refresh")?.addEventListener("click", () => {
        refreshSmartAlerts();
        showToast("Smart Alerts refreshed from live weather & soil profile", "info");
    });

    $("#btn-alerts-notify")?.addEventListener("click", async () => {
        if (typeof Notification === "undefined") {
            showToast("In-app Smart Alerts are active whenever CropAI opens!", "info");
            return;
        }
        const perm = await Notification.requestPermission();
        if (perm === "granted") {
            new Notification("CropAI Smart Alerts Enabled", { body: "You will receive live rain, irrigation, fertilizer & blight alerts." });
            showToast("Device alert notifications enabled!", "success");
        } else {
            showToast("Notifications permission declined; alerts stay visible in the Alerts tab.", "info");
        }
    });

    $("#alert-custom-form")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const title = ($("#alert-custom-title")?.value || "").trim();
        const cat = $("#alert-custom-cat")?.value || "fertilizer";
        if (!title) return;
        const list = getCustomAlerts();
        list.unshift({ id: "c-" + Date.now(), custom: true, category: cat, severity: "warning", title, message: "Custom farmer field reminder.", created_at: new Date().toISOString() });
        localStorage.setItem("cropai_custom_alerts", JSON.stringify(list.slice(0, 30)));
        $("#alert-custom-title").value = "";
        refreshSmartAlerts();
        showToast("Reminder added to Smart Alerts", "success");
    });

    refreshSmartAlerts();
    window._refreshSmartAlerts = refreshSmartAlerts;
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
    try { initAdvancedTools(); } catch (e) { console.error("initAdvancedTools", e); }
    try { loadModelInfo(); } catch (e) { console.error("loadModelInfo", e); }
    if (window._navigateTo) window._navigateTo("home");
});

