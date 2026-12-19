"""
Agronomic knowledge base and deterministic advisors for CropAI advanced features.

Covers all 22 crops supported by the trained ML model:
rice, wheat, maize, cotton, sugarcane, groundnut, potato, tomato, banana, mango,
coffee, coconut, jute, lentil, chickpea, papaya, orange, apple, grapes,
watermelon, muskmelon, kidneybeans.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

# Complete 22-crop agronomic knowledge base aligned with dataset/generate_dataset.py
CROP_PROFILES: dict[str, dict[str, Any]] = {
    "rice": {
        "emoji": "🌾",
        "category": "cereal",
        "season": "Kharif (June - Nov)",
        "soil": "Clayey / Clay-loam",
        "N": (60, 120), "P": (35, 60), "K": (35, 55),
        "temperature": (20, 35), "humidity": (75, 95), "ph": (5.5, 7.0), "rainfall": (150, 300),
        "duration_days": 125,
        "water_mm": 1200,
        "water_level": "High",
        "kc": 1.15,
        "yield_tons_per_acre": 2.4,
        "price_per_ton_inr": 23000,
        "seed_cost_inr": 1800,
        "fert_cost_inr": 3800,
        "irrigation_cost_inr": 2500,
        "labor_cost_inr": 9500,
        "other_cost_inr": 2400,
        "family": "Poaceae (Grass)",
        "nitrogen_role": "heavy_feeder",
        "rotation_next": [
            {"crop": "chickpea", "reason": "Fixes atmospheric nitrogen depleted by flooded rice and breaks paddy stem-borer cycles."},
            {"crop": "lentil", "reason": "Thrives on residual paddy moisture during Rabi while restoring soil organic nitrogen."},
            {"crop": "wheat", "reason": "Classic Indo-Gangetic Rice-Wheat sequence using cool winter temperatures."},
        ],
        "stages": [
            {"stage": "Nursery & Transplanting", "days": "Day 1 - 25", "action": "Prepare puddled seedbed; transplant 21-day seedlings at 20x15 cm spacing; apply basal DAP & Potash."},
            {"stage": "Active Tillering", "days": "Day 26 - 60", "action": "Maintain 2-5 cm shallow standing water; split top-dress Urea at day 30 and weed management."},
            {"stage": "Panicle Initiation & Flowering", "days": "Day 61 - 95", "action": "Critical water stage; monitor for Brown Planthopper and Rice Blast; final Nitrogen top-dress."},
            {"stage": "Grain Filling & Harvest", "days": "Day 96 - 125", "action": "Drain field 10-12 days before harvest when 80% grains turn golden straw."},
        ],
    },
    "wheat": {
        "emoji": "🌾",
        "category": "cereal",
        "season": "Rabi (Nov - Apr)",
        "soil": "Well-drained loamy",
        "N": (60, 120), "P": (25, 55), "K": (15, 35),
        "temperature": (10, 25), "humidity": (50, 75), "ph": (5.5, 7.5), "rainfall": (50, 120),
        "duration_days": 120,
        "water_mm": 480,
        "water_level": "Moderate",
        "kc": 1.05,
        "yield_tons_per_acre": 2.1,
        "price_per_ton_inr": 24250,
        "seed_cost_inr": 1900,
        "fert_cost_inr": 3400,
        "irrigation_cost_inr": 2200,
        "labor_cost_inr": 7200,
        "other_cost_inr": 2300,
        "family": "Poaceae (Grass)",
        "nitrogen_role": "heavy_feeder",
        "rotation_next": [
            {"crop": "groundnut", "reason": "Summer/Kharif legume replenishes nitrogen and improves soil friability after wheat."},
            {"crop": "maize", "reason": "Utilizes monsoon rainfall cleanly and diversifies weed control chemistry."},
            {"crop": "rice", "reason": "Ideal Kharif partner crop where monsoon irrigation is plentiful."},
        ],
        "stages": [
            {"stage": "Crown Root Initiation (CRI)", "days": "Day 1 - 25", "action": "Sow treated seed 4-5 cm deep; give critical first irrigation at 21 days after sowing."},
            {"stage": "Tillering & Jointing", "days": "Day 26 - 60", "action": "Top-dress remaining Urea after irrigation; scout for aphids and yellow rust."},
            {"stage": "Flowering & Milking", "days": "Day 61 - 95", "action": "Irrigate at flowering and milking stages; avoid waterlogging during windy days."},
            {"stage": "Dough & Harvest", "days": "Day 96 - 120", "action": "Harvest when grain moisture drops below 14% and straw turns dry golden."},
        ],
    },
    "maize": {
        "emoji": "🌽",
        "category": "cereal",
        "season": "Kharif & Rabi",
        "soil": "Well-drained fertile loam",
        "N": (60, 120), "P": (35, 60), "K": (20, 45),
        "temperature": (18, 32), "humidity": (55, 80), "ph": (5.5, 7.5), "rainfall": (60, 150),
        "duration_days": 105,
        "water_mm": 550,
        "water_level": "Moderate",
        "kc": 1.1,
        "yield_tons_per_acre": 2.8,
        "price_per_ton_inr": 22250,
        "seed_cost_inr": 2400,
        "fert_cost_inr": 3600,
        "irrigation_cost_inr": 1900,
        "labor_cost_inr": 7800,
        "other_cost_inr": 2300,
        "family": "Poaceae (Grass)",
        "nitrogen_role": "heavy_feeder",
        "rotation_next": [
            {"crop": "kidneybeans", "reason": "Legume builds soil nitrogen rapidly and interrupts maize rootworm/armyworm cycles."},
            {"crop": "potato", "reason": "High-value winter tuber thrives in loose ridges after Kharif maize."},
            {"crop": "chickpea", "reason": "Low-water pulse stabilizes farm income and rebuilds top-soil fertility."},
        ],
        "stages": [
            {"stage": "Emergence & Seedling", "days": "Day 1 - 20", "action": "Sow on ridges 60x20 cm apart; protect seedlings from Fall Armyworm whorls early."},
            {"stage": "Knee-High Vegetative", "days": "Day 21 - 50", "action": "Side-dress Nitrogen + earth up ridges to prevent lodging; keep soil weed-free."},
            {"stage": "Tasseling & Silking", "days": "Day 51 - 80", "action": "Most moisture-sensitive stage; ensure consistent irrigation so cob pollination stays high."},
            {"stage": "Dent Maturity & Harvest", "days": "Day 81 - 105", "action": "Harvest when husks dry brown and black layer forms at kernel base."},
        ],
    },
    "cotton": {
        "emoji": "🧵",
        "category": "cash",
        "season": "Kharif (Apr - Oct)",
        "soil": "Black cotton / Deep loamy",
        "N": (80, 140), "P": (40, 65), "K": (15, 35),
        "temperature": (22, 38), "humidity": (40, 70), "ph": (6.0, 8.0), "rainfall": (50, 110),
        "duration_days": 165,
        "water_mm": 750,
        "water_level": "Moderate-High",
        "kc": 1.15,
        "yield_tons_per_acre": 1.1,
        "price_per_ton_inr": 71000,
        "seed_cost_inr": 2600,
        "fert_cost_inr": 4500,
        "irrigation_cost_inr": 3200,
        "labor_cost_inr": 14500,
        "other_cost_inr": 4200,
        "family": "Malvaceae",
        "nitrogen_role": "heavy_feeder",
        "rotation_next": [
            {"crop": "chickpea", "reason": "Deep taproot breaks hardpan and fixes nitrogen after long-duration cotton."},
            {"crop": "groundnut", "reason": "Suppresses cotton whitefly and bollworm carryover while enriching soil."},
            {"crop": "wheat", "reason": "Efficient winter cereal in irrigated northern cotton belts."},
        ],
        "stages": [
            {"stage": "Sowing & Establishment", "days": "Day 1 - 35", "action": "Ensure good drainage; gap-fill weak stands and monitor early sucking pests."},
            {"stage": "Square Formation", "days": "Day 36 - 75", "action": "Apply balanced NPK + foliar micronutrients; install pheromone traps for bollworms."},
            {"stage": "Flowering & Boll Development", "days": "Day 76 - 125", "action": "Critical drip irrigation stage; supplement Potassium for boll weight."},
            {"stage": "Boll Opening & Picking", "days": "Day 126 - 165", "action": "Stop irrigation before picking; harvest dry, clean open bolls in 2-3 pickings."},
        ],
    },
    "sugarcane": {
        "emoji": "🎋",
        "category": "cash",
        "season": "Year-round (12 months)",
        "soil": "Deep rich loamy",
        "N": (80, 150), "P": (20, 50), "K": (25, 55),
        "temperature": (20, 35), "humidity": (70, 92), "ph": (5.0, 8.0), "rainfall": (100, 250),
        "duration_days": 330,
        "water_mm": 1800,
        "water_level": "Very High",
        "kc": 1.25,
        "yield_tons_per_acre": 42.0,
        "price_per_ton_inr": 3400,
        "seed_cost_inr": 12000,
        "fert_cost_inr": 8500,
        "irrigation_cost_inr": 9500,
        "labor_cost_inr": 26000,
        "other_cost_inr": 6000,
        "family": "Poaceae (Grass)",
        "nitrogen_role": "heavy_feeder",
        "rotation_next": [
            {"crop": "groundnut", "reason": "Restores nitrogen & organic carbon after exhausting sugarcane ratoon cycles."},
            {"crop": "lentil", "reason": "Quick legume rejuvenates soil microflora and breaks red-rot disease persistence."},
            {"crop": "chickpea", "reason": "Low-water restorative pulse ideal before planting fresh cane."},
        ],
        "stages": [
            {"stage": "Sett Planting & Germination", "days": "Day 1 - 45", "action": "Treat 3-bud setts with fungicide; keep furrow soil moist for uniform sprouting."},
            {"stage": "Tillering & Formative", "days": "Day 46 - 135", "action": "Trash mulching saves 30% water; apply split Nitrogen & Potassium doses + earthing-up."},
            {"stage": "Grand Growth", "days": "Day 136 - 260", "action": "Peak water demand; prop canes together to prevent cyclone/wind lodging."},
            {"stage": "Ripening & Harvest", "days": "Day 261 - 330", "action": "Withhold irrigation 25 days before harvest to boost sucrose Brix %."},
        ],
    },
    "groundnut": {
        "emoji": "🥜",
        "category": "cash",
        "season": "Kharif (Jun - Oct)",
        "soil": "Light sandy loam",
        "N": (10, 40), "P": (35, 65), "K": (15, 35),
        "temperature": (22, 33), "humidity": (55, 80), "ph": (5.5, 7.5), "rainfall": (40, 100),
        "duration_days": 115,
        "water_mm": 450,
        "water_level": "Low-Moderate",
        "kc": 0.95,
        "yield_tons_per_acre": 1.0,
        "price_per_ton_inr": 67000,
        "seed_cost_inr": 4800,
        "fert_cost_inr": 2600,
        "irrigation_cost_inr": 1800,
        "labor_cost_inr": 8800,
        "other_cost_inr": 2200,
        "family": "Fabaceae (Legume)",
        "nitrogen_role": "nitrogen_fixer",
        "rotation_next": [
            {"crop": "wheat", "reason": "Captures ~40 kg/ha nitrogen left behind by groundnut root nodules."},
            {"crop": "maize", "reason": "Heavy cereal feeder maximizes yield benefit from legume soil enrichment."},
            {"crop": "cotton", "reason": "Improves lint productivity and breaks Tikka leaf-spot build-up."},
        ],
        "stages": [
            {"stage": "Sowing & Nodulation", "days": "Day 1 - 25", "action": "Inoculate seed with Rhizobium; apply Gypsum/Phosphorus for healthy root nodules."},
            {"stage": "Flowering & Pegging", "days": "Day 26 - 60", "action": "Apply Gypsum (200 kg/acre) at pegging; avoid inter-cultivation once pegs enter soil."},
            {"stage": "Pod Formation", "days": "Day 61 - 95", "action": "Ensure soil moisture without waterlogging; scout for Tikka leaf spot."},
            {"stage": "Maturity & Digging", "days": "Day 96 - 115", "action": "Harvest when inner pod shells darken and 75% pods mature; dry pods below 8% moisture."},
        ],
    },
    "potato": {
        "emoji": "🥔",
        "category": "vegetable",
        "season": "Rabi (Oct - Mar)",
        "soil": "Sandy loam, well-drained",
        "N": (60, 130), "P": (50, 80), "K": (40, 70),
        "temperature": (12, 22), "humidity": (70, 90), "ph": (4.5, 6.5), "rainfall": (40, 120),
        "duration_days": 95,
        "water_mm": 500,
        "water_level": "Moderate",
        "kc": 1.1,
        "yield_tons_per_acre": 10.5,
        "price_per_ton_inr": 12000,
        "seed_cost_inr": 14000,
        "fert_cost_inr": 5200,
        "irrigation_cost_inr": 3000,
        "labor_cost_inr": 11000,
        "other_cost_inr": 3800,
        "family": "Solanaceae",
        "nitrogen_role": "heavy_feeder",
        "rotation_next": [
            {"crop": "maize", "reason": "Absorbs leftover nutrients from heavily fertilized potato beds in Spring/Kharif."},
            {"crop": "watermelon", "reason": "Warm summer cucurbit avoids Solanaceae late-blight and wilt pathogens."},
            {"crop": "lentil", "reason": "Restores soil structure loosened during potato harvesting."},
        ],
        "stages": [
            {"stage": "Sprouting & Emergence", "days": "Day 1 - 20", "action": "Plant disease-free seed tubers on ridges; keep soil lightly moist."},
            {"stage": "Stolonization & Earthing", "days": "Day 21 - 45", "action": "Top-dress Urea and mound soil cleanly over stolons to prevent greening."},
            {"stage": "Tuber Bulking", "days": "Day 46 - 75", "action": "Maintain steady moisture & Potassium nutrition; spray protectant against Late Blight in cool fog."},
            {"stage": "Skin Set & Harvest", "days": "Day 76 - 95", "action": "Cut haulms 10 days prior to digging so tuber skin firms for storage."},
        ],
    },
    "tomato": {
        "emoji": "🍅",
        "category": "vegetable",
        "season": "Year-round",
        "soil": "Well-drained fertile loam",
        "N": (70, 130), "P": (55, 85), "K": (50, 75),
        "temperature": (18, 30), "humidity": (60, 85), "ph": (6.0, 7.5), "rainfall": (40, 100),
        "duration_days": 110,
        "water_mm": 520,
        "water_level": "Moderate",
        "kc": 1.15,
        "yield_tons_per_acre": 14.0,
        "price_per_ton_inr": 14500,
        "seed_cost_inr": 4500,
        "fert_cost_inr": 6500,
        "irrigation_cost_inr": 3500,
        "labor_cost_inr": 18000,
        "other_cost_inr": 7500,
        "family": "Solanaceae",
        "nitrogen_role": "heavy_feeder",
        "rotation_next": [
            {"crop": "kidneybeans", "reason": "Breaks Solanaceae bacterial wilt & nematode build-up while fixing nitrogen."},
            {"crop": "maize", "reason": "Grass family crop acts as a non-host barrier against tomato leaf curl & blight."},
            {"crop": "muskmelon", "reason": "Warm-season rotation balances potassium & calcium soil reserves."},
        ],
        "stages": [
            {"stage": "Transplanting & Root Set", "days": "Day 1 - 25", "action": "Transplant 25-day seedlings; drip irrigate and install sticky yellow traps for whiteflies."},
            {"stage": "Staking & Vegetative", "days": "Day 26 - 50", "action": "Stake plants cleanly; prune side-suckers below first flower truss."},
            {"stage": "Flowering & Fruit Set", "days": "Day 51 - 80", "action": "Avoid sudden moisture swings to prevent blossom-end rot; foliar Calcium & Boron help."},
            {"stage": "Ripening & Multi-Picking", "days": "Day 81 - 110", "action": "Harvest breaker-to-red fruits early morning every 3-4 days."},
        ],
    },
    "banana": {
        "emoji": "🍌",
        "category": "fruit",
        "season": "Year-round (11-12 months)",
        "soil": "Rich deep loamy",
        "N": (80, 140), "P": (60, 90), "K": (40, 70),
        "temperature": (25, 35), "humidity": (75, 95), "ph": (5.5, 7.0), "rainfall": (100, 250),
        "duration_days": 340,
        "water_mm": 1650,
        "water_level": "Very High",
        "kc": 1.15,
        "yield_tons_per_acre": 24.0,
        "price_per_ton_inr": 15000,
        "seed_cost_inr": 22000,
        "fert_cost_inr": 14000,
        "irrigation_cost_inr": 11000,
        "labor_cost_inr": 28000,
        "other_cost_inr": 10000,
        "family": "Musaceae",
        "nitrogen_role": "heavy_feeder",
        "rotation_next": [
            {"crop": "rice", "reason": "Flooded anaerobic paddy cleans Panama wilt fungi from banana soil."},
            {"crop": "groundnut", "reason": "Legume cover crop rebuilds aerated topsoil structure post-banana."},
            {"crop": "sugarcane", "reason": "Deep-rooted grass breaks nematode host cycle cleanly."},
        ],
        "stages": [
            {"stage": "Planting & Sucker Set", "days": "Day 1 - 75", "action": "Plant tissue-culture suckers at 1.8x1.8 m; set up daily drip fertigation."},
            {"stage": "Vegetative Canopy", "days": "Day 76 - 190", "action": "Desucker unwanted shoots monthly; supply rich Nitrogen + Potash fertigation."},
            {"stage": "Shooting & Bunch Emergence", "days": "Day 191 - 270", "action": "Remove male bud post-hand formation; cover bunches to prevent thrips scarring."},
            {"stage": "Bunch Filling & Harvest", "days": "Day 271 - 340", "action": "Prop heavy stems with bamboo; harvest at 75-80% angular fullness."},
        ],
    },
    "mango": {
        "emoji": "🥭",
        "category": "fruit",
        "season": "Summer (Perennial / Mar-Jun)",
        "soil": "Deep alluvial / well-drained",
        "N": (10, 40), "P": (15, 45), "K": (25, 55),
        "temperature": (24, 38), "humidity": (45, 75), "ph": (5.5, 7.5), "rainfall": (40, 120),
        "duration_days": 150,
        "water_mm": 650,
        "water_level": "Moderate",
        "kc": 0.9,
        "yield_tons_per_acre": 4.5,
        "price_per_ton_inr": 38000,
        "seed_cost_inr": 3000,
        "fert_cost_inr": 4500,
        "irrigation_cost_inr": 3500,
        "labor_cost_inr": 12000,
        "other_cost_inr": 4500,
        "family": "Anacardiaceae",
        "nitrogen_role": "perennial",
        "rotation_next": [
            {"crop": "chickpea", "reason": "Ideal winter intercrop in young mango orchards without competing for moisture."},
            {"crop": "groundnut", "reason": "Low-canopy summer intercrop suppresses orchard weeds and adds nitrogen."},
            {"crop": "lentil", "reason": "Protects orchard topsoil while yielding extra seasonal pulse income."},
        ],
        "stages": [
            {"stage": "Post-Harvest Pruning & Flush", "days": "Day 1 - 45", "action": "Prune deadwood; apply FYM + balanced NPK ring application after monsoon onset."},
            {"stage": "Floral Induction & Rest", "days": "Day 46 - 80", "action": "Stop irrigation in autumn/early winter to encourage flowering panicles over leafy flush."},
            {"stage": "Flowering & Fruit Set", "days": "Day 81 - 115", "action": "Protect panicles from hoppers and powdery mildew; resume gentle irrigation at pea-size fruit."},
            {"stage": "Maturation & Harvest", "days": "Day 116 - 150", "action": "Harvest with 1-2 cm stalk before sap burn; stop watering 2 weeks prior for sweetness."},
        ],
    },
    "coffee": {
        "emoji": "☕",
        "category": "cash",
        "season": "Perennial (Highland shade)",
        "soil": "Volcanic / forest loam",
        "N": (80, 140), "P": (15, 40), "K": (20, 45),
        "temperature": (15, 28), "humidity": (55, 85), "ph": (5.0, 6.5), "rainfall": (120, 250),
        "duration_days": 240,
        "water_mm": 1100,
        "water_level": "Moderate-High",
        "kc": 0.95,
        "yield_tons_per_acre": 0.65,
        "price_per_ton_inr": 210000,
        "seed_cost_inr": 4000,
        "fert_cost_inr": 7500,
        "irrigation_cost_inr": 4000,
        "labor_cost_inr": 26000,
        "other_cost_inr": 6500,
        "family": "Rubiaceae",
        "nitrogen_role": "perennial",
        "rotation_next": [
            {"crop": "kidneybeans", "reason": "Shade-tolerant legume intercrop improves highland coffee soil nitrogen cleanly."},
            {"crop": "banana", "reason": "Fast-growing temporary shade canopy for young coffee estates."},
            {"crop": "papaya", "reason": "Compatible estate border crop generating early cashflow."},
        ],
        "stages": [
            {"stage": "Blossom Shower & Flowering", "days": "Day 1 - 40", "action": "Sprinkler blossom irrigation triggers synchronized white flowering if rain delays."},
            {"stage": "Berry Pinhead & Development", "days": "Day 41 - 120", "action": "Maintain filtered 30-40% shade canopy; apply dolomite lime if pH falls below 5.5."},
            {"stage": "Berry Bean Filling", "days": "Day 121 - 190", "action": "Monitor Coffee Berry Borer and Leaf Rust during monsoon humidity; apply Potash."},
            {"stage": "Red Cherry Picking", "days": "Day 191 - 240", "action": "Hand-pick only ripe red cherries for specialty washed or natural processing."},
        ],
    },
    "coconut": {
        "emoji": "🥥",
        "category": "fruit",
        "season": "Perennial (Coastal / Tropical)",
        "soil": "Sandy / coastal laterite",
        "N": (10, 40), "P": (5, 25), "K": (25, 55),
        "temperature": (25, 35), "humidity": (80, 98), "ph": (5.0, 7.0), "rainfall": (150, 300),
        "duration_days": 365,
        "water_mm": 1350,
        "water_level": "High",
        "kc": 1.0,
        "yield_tons_per_acre": 6.5,
        "price_per_ton_inr": 22000,
        "seed_cost_inr": 3000,
        "fert_cost_inr": 6200,
        "irrigation_cost_inr": 5000,
        "labor_cost_inr": 15000,
        "other_cost_inr": 3800,
        "family": "Arecaceae (Palm)",
        "nitrogen_role": "perennial",
        "rotation_next": [
            {"crop": "banana", "reason": "Thrives as high-profit multi-tier intercrop beneath mature coconut palms."},
            {"crop": "papaya", "reason": "Produces fruit rapidly within coconut interspaces."},
            {"crop": "groundnut", "reason": "Sandy coastal soil intercrop adding organic nitrogen & ground cover."},
        ],
        "stages": [
            {"stage": "Basin Preparation & Compost", "days": "Day 1 - 90", "action": "Open 1.8 m circular basins; incorporate 50 kg organic compost + husk mulch."},
            {"stage": "Spadix & Nut Setting", "days": "Day 91 - 180", "action": "Potash + Boron nutrition keeps button shedding low; guard crown vs Rhinoceros Beetle."},
            {"stage": "Nut Development", "days": "Day 181 - 275", "action": "Maintain steady basin drip irrigation (60-90 L/palm every 2 days in dry months)."},
            {"stage": "Year-Round Harvest", "days": "Day 276 - 365", "action": "Harvest tender nuts at month 7 or mature copra bunches every 45 days."},
        ],
    },
    "jute": {
        "emoji": "🌿",
        "category": "cash",
        "season": "Kharif (Mar - Jul)",
        "soil": "Alluvial / silty loam",
        "N": (50, 100), "P": (35, 60), "K": (30, 55),
        "temperature": (24, 36), "humidity": (75, 95), "ph": (6.0, 7.5), "rainfall": (150, 280),
        "duration_days": 120,
        "water_mm": 900,
        "water_level": "High",
        "kc": 1.1,
        "yield_tons_per_acre": 1.15,
        "price_per_ton_inr": 53000,
        "seed_cost_inr": 1200,
        "fert_cost_inr": 2900,
        "irrigation_cost_inr": 1800,
        "labor_cost_inr": 16500,
        "other_cost_inr": 2600,
        "family": "Malvaceae",
        "nitrogen_role": "moderate_feeder",
        "rotation_next": [
            {"crop": "rice", "reason": "Fallen jute leaves enrich alluvial paddy fields with ~1 ton/ha organic matter."},
            {"crop": "potato", "reason": "Fertile alluvial loam produces top potato yields after jute harvest."},
            {"crop": "lentil", "reason": "Easy zero-till Rabi pulse preserving delta soil moisture."},
        ],
        "stages": [
            {"stage": "Pre-Monsoon Sowing", "days": "Day 1 - 25", "action": "Line-sow at 25x7 cm; thin overcrowded stands at day 15-20."},
            {"stage": "Rapid Stem Elongation", "days": "Day 26 - 75", "action": "Top-dress Urea at day 35 after hand weeding; monitor Bihar Hairy Caterpillar."},
            {"stage": "Flowering & Budding", "days": "Day 76 - 105", "action": "Watch water drainage; harvest right at small-pod stage for finest fiber strength."},
            {"stage": "Harvest & Retting", "days": "Day 106 - 120", "action": "Bundle stalks and ret in clean slow water 12-18 days before stripping fiber."},
        ],
    },
    "lentil": {
        "emoji": "🫘",
        "category": "pulse",
        "season": "Rabi (Oct - Mar)",
        "soil": "Loamy / clay-loam",
        "N": (10, 30), "P": (30, 60), "K": (10, 30),
        "temperature": (12, 25), "humidity": (30, 60), "ph": (6.0, 8.0), "rainfall": (30, 80),
        "duration_days": 115,
        "water_mm": 280,
        "water_level": "Low",
        "kc": 0.85,
        "yield_tons_per_acre": 0.65,
        "price_per_ton_inr": 67000,
        "seed_cost_inr": 2200,
        "fert_cost_inr": 1800,
        "irrigation_cost_inr": 900,
        "labor_cost_inr": 5800,
        "other_cost_inr": 1800,
        "family": "Fabaceae (Legume)",
        "nitrogen_role": "nitrogen_fixer",
        "rotation_next": [
            {"crop": "rice", "reason": "Nitrogen fixed by lentil lowers Kharif paddy Urea needs by up to 25%."},
            {"crop": "maize", "reason": "Strong spring/summer uptake of biologically fixed nitrogen."},
            {"crop": "cotton", "reason": "Restores soil tilth ahead of warm-season cotton planting."},
        ],
        "stages": [
            {"stage": "Sowing & Nodulation", "days": "Day 1 - 25", "action": "Treat seeds with Rhizobium & Trichoderma; sow in residual winter moisture."},
            {"stage": "Branching & Weed Control", "days": "Day 26 - 55", "action": "One light weeding at day 30; keep excess water away to prevent collar rot."},
            {"stage": "Podding & Seed Fill", "days": "Day 56 - 90", "action": "One critical light irrigation at pod initiation if winter remains dry."},
            {"stage": "Drying & Threshing", "days": "Day 91 - 115", "action": "Harvest when lower 80% pods turn golden-brown to prevent shattering."},
        ],
    },
    "chickpea": {
        "emoji": "🫘",
        "category": "pulse",
        "season": "Rabi (Oct - Mar)",
        "soil": "Sandy loam, well-drained",
        "N": (15, 40), "P": (50, 80), "K": (15, 35),
        "temperature": (15, 28), "humidity": (30, 55), "ph": (6.0, 8.0), "rainfall": (30, 80),
        "duration_days": 110,
        "water_mm": 300,
        "water_level": "Low",
        "kc": 0.85,
        "yield_tons_per_acre": 0.85,
        "price_per_ton_inr": 56500,
        "seed_cost_inr": 2600,
        "fert_cost_inr": 2100,
        "irrigation_cost_inr": 1000,
        "labor_cost_inr": 6200,
        "other_cost_inr": 2100,
        "family": "Fabaceae (Legume)",
        "nitrogen_role": "nitrogen_fixer",
        "rotation_next": [
            {"crop": "maize", "reason": "Follow-up cereal shows 15-20% yield boost from chickpea residual nitrogen."},
            {"crop": "cotton", "reason": "Deep pulse taproots aerate black soils for Kharif cotton."},
            {"crop": "rice", "reason": "Balanced legume-cereal annual double crop."},
        ],
        "stages": [
            {"stage": "Sowing & Root Establishment", "days": "Day 1 - 25", "action": "Sow at 7-8 cm depth; apply starter DAP & Phosphorus."},
            {"stage": "Nipping & Branching", "days": "Day 26 - 55", "action": "Nip tender shoot tips at day 35 to boost lateral pod-bearing branches."},
            {"stage": "Flowering & Pod Fill", "days": "Day 56 - 88", "action": "Avoid overhead flooding; guard pods from Gram Pod Borer using pheromone traps."},
            {"stage": "Maturity & Harvest", "days": "Day 89 - 110", "action": "Cut plants early morning when leaves drop and pods rattle crisply."},
        ],
    },
    "papaya": {
        "emoji": "🍈",
        "category": "fruit",
        "season": "Year-round",
        "soil": "Rich well-drained loam",
        "N": (40, 80), "P": (50, 80), "K": (40, 65),
        "temperature": (22, 35), "humidity": (60, 85), "ph": (6.0, 7.5), "rainfall": (80, 180),
        "duration_days": 270,
        "water_mm": 1100,
        "water_level": "Moderate-High",
        "kc": 1.05,
        "yield_tons_per_acre": 28.0,
        "price_per_ton_inr": 14000,
        "seed_cost_inr": 8000,
        "fert_cost_inr": 12000,
        "irrigation_cost_inr": 6500,
        "labor_cost_inr": 16000,
        "other_cost_inr": 7500,
        "family": "Caricaceae",
        "nitrogen_role": "heavy_feeder",
        "rotation_next": [
            {"crop": "chickpea", "reason": "Clears papaya collar-rot & virus vectors before replanting fruit orchards."},
            {"crop": "maize", "reason": "Acts as windbreak and breaks papaya ring-spot aphid dynamics."},
            {"crop": "groundnut", "reason": "Enriches nitrogen & organic matter between orchard cycles."},
        ],
        "stages": [
            {"stage": "Transplanting & Raising Beds", "days": "Day 1 - 45", "action": "Plant on raised beds so water never touches stem collar (prevents Phytophthora rot)."},
            {"stage": "Flowering & Thinning", "days": "Day 46 - 110", "action": "Feed monthly NPK + Boron; remove extra male plants keeping 10% for pollination (if dioecious)."},
            {"stage": "Fruit Swell", "days": "Day 111 - 210", "action": "Steady drip irrigation keeps latex quality & size uniform; scout for mealybugs."},
            {"stage": "Harvesting Begins", "days": "Day 211 - 270", "action": "Pick fruits showing yellow streak from base every week."},
        ],
    },
    "orange": {
        "emoji": "🍊",
        "category": "fruit",
        "season": "Winter Harvest (Perennial)",
        "soil": "Deep sandy loam",
        "N": (10, 35), "P": (10, 35), "K": (10, 35),
        "temperature": (15, 30), "humidity": (75, 95), "ph": (5.5, 7.5), "rainfall": (80, 160),
        "duration_days": 240,
        "water_mm": 850,
        "water_level": "Moderate",
        "kc": 0.9,
        "yield_tons_per_acre": 7.5,
        "price_per_ton_inr": 26000,
        "seed_cost_inr": 3500,
        "fert_cost_inr": 7000,
        "irrigation_cost_inr": 4500,
        "labor_cost_inr": 14000,
        "other_cost_inr": 5000,
        "family": "Rutaceae (Citrus)",
        "nitrogen_role": "perennial",
        "rotation_next": [
            {"crop": "lentil", "reason": "Short winter intercrop in citrus alleys improving topsoil moisture retention."},
            {"crop": "chickpea", "reason": "Safe pulse intercrop fixing nitrogen without shading young trees."},
            {"crop": "watermelon", "reason": "Wide-row young orchard summer intercrop generating bonus cashflow."},
        ],
        "stages": [
            {"stage": "Bahar Stress & Flowering", "days": "Day 1 - 50", "action": "Withhold irrigation 25 days to induce uniform flush, then manure + resume water."},
            {"stage": "Fruit Set & Drop Control", "days": "Day 51 - 115", "action": "Zinc + Boron foliar spray reduces premature June fruit drop."},
            {"stage": "Juice Accumulation", "days": "Day 116 - 190", "action": "Monitor Citrus Leaf Miner & Psylla; apply Potash for sweetness."},
            {"stage": "Color Break & Harvest", "days": "Day 191 - 240", "action": "Clip mature fruits cleanly with secateurs to avoid rind injury."},
        ],
    },
    "apple": {
        "emoji": "🍎",
        "category": "fruit",
        "season": "Temperate Autumn Harvest",
        "soil": "Deep loamy mountain soil",
        "N": (10, 40), "P": (80, 130), "K": (180, 220),
        "temperature": (8, 22), "humidity": (80, 95), "ph": (5.5, 6.5), "rainfall": (100, 180),
        "duration_days": 195,
        "water_mm": 750,
        "water_level": "Moderate",
        "kc": 0.95,
        "yield_tons_per_acre": 6.0,
        "price_per_ton_inr": 65000,
        "seed_cost_inr": 5000,
        "fert_cost_inr": 9500,
        "irrigation_cost_inr": 4500,
        "labor_cost_inr": 25000,
        "other_cost_inr": 11000,
        "family": "Rosaceae",
        "nitrogen_role": "perennial",
        "rotation_next": [
            {"crop": "kidneybeans", "reason": "Cool temperate legume intercrop fixing nitrogen on terraced orchard alleys."},
            {"crop": "potato", "reason": "Short-duration cool hill crop suited for open orchard clearings."},
            {"crop": "lentil", "reason": "Builds hill-slope organic cover and slows topsoil erosion."},
        ],
        "stages": [
            {"stage": "Dormant Pruning & Bud Break", "days": "Day 1 - 45", "action": "Complete winter pruning & dormant oil spray before silver-tip bud break."},
            {"stage": "Pink Bud & Pollination", "days": "Day 46 - 85", "action": "Protect honeybee pollinators during bloom; thin dense fruit clusters early."},
            {"stage": "Summer Fruit Growth", "days": "Day 86 - 155", "action": "Calcium sprays prevent bitter pit; monitor Apple Scab after spring rains."},
            {"stage": "Coloring & Harvest", "days": "Day 156 - 195", "action": "Harvest crisp fruits gently into padded crates and cool promptly."},
        ],
    },
    "grapes": {
        "emoji": "🍇",
        "category": "fruit",
        "season": "Spring - Summer",
        "soil": "Well-drained sandy loam",
        "N": (15, 40), "P": (60, 100), "K": (150, 200),
        "temperature": (15, 35), "humidity": (75, 90), "ph": (5.5, 7.0), "rainfall": (50, 100),
        "duration_days": 150,
        "water_mm": 650,
        "water_level": "Moderate",
        "kc": 0.85,
        "yield_tons_per_acre": 11.0,
        "price_per_ton_inr": 48000,
        "seed_cost_inr": 6000,
        "fert_cost_inr": 15000,
        "irrigation_cost_inr": 7500,
        "labor_cost_inr": 38000,
        "other_cost_inr": 18500,
        "family": "Vitaceae",
        "nitrogen_role": "perennial",
        "rotation_next": [
            {"crop": "chickpea", "reason": "Winter inter-row cover crop improves vineyard organic matter."},
            {"crop": "groundnut", "reason": "Nitrogen fixer in sandy vineyard renewal plots."},
            {"crop": "muskmelon", "reason": "Dry sunny climate match during vineyard trellis renovation."},
        ],
        "stages": [
            {"stage": "October Pruning & Sprouting", "days": "Day 1 - 35", "action": "Prune fruiting canes cleanly; apply Hydrogen Cyanamide bud-break treatment if needed."},
            {"stage": "Flowering & Berry Set", "days": "Day 36 - 75", "action": "Watch Downy Mildew on foggy mornings; dip clusters carefully for berry elongation."},
            {"stage": "Veraison & Brix Rise", "days": "Day 76 - 120", "action": "Switch fertigation to high Potassium (SOP); guard against Powdery Mildew & Thrips."},
            {"stage": "Bunch Harvest", "days": "Day 121 - 150", "action": "Harvest early morning when TSS reaches 18-20 degrees Brix."},
        ],
    },
    "watermelon": {
        "emoji": "🍉",
        "category": "fruit",
        "season": "Summer / Zaid (Feb - Jun)",
        "soil": "Sandy loam / riverbed",
        "N": (60, 110), "P": (10, 30), "K": (40, 65),
        "temperature": (24, 35), "humidity": (75, 95), "ph": (6.0, 7.5), "rainfall": (30, 60),
        "duration_days": 85,
        "water_mm": 380,
        "water_level": "Low-Moderate",
        "kc": 0.95,
        "yield_tons_per_acre": 15.0,
        "price_per_ton_inr": 11000,
        "seed_cost_inr": 3200,
        "fert_cost_inr": 4200,
        "irrigation_cost_inr": 2500,
        "labor_cost_inr": 8500,
        "other_cost_inr": 3600,
        "family": "Cucurbitaceae",
        "nitrogen_role": "moderate_feeder",
        "rotation_next": [
            {"crop": "rice", "reason": "Monsoon rice cleans fusarium wilt pathogens from summer cucurbit fields."},
            {"crop": "tomato", "reason": "Different plant family breaks vine borer & mosaic pest build-up."},
            {"crop": "groundnut", "reason": "Follows sandy-soil summer watermelon smoothly on minimal fertilizer."},
        ],
        "stages": [
            {"stage": "Bed Mulching & Sowing", "days": "Day 1 - 20", "action": "Lay silver-black plastic mulch on raised beds; sow at 2x0.6 m spacing."},
            {"stage": "Vine Running & Pollination", "days": "Day 21 - 45", "action": "Avoid toxic sprays at morning bloom so bees pollinate female flowers cleanly."},
            {"stage": "Fruit Enlargement", "days": "Day 46 - 70", "action": "Turn developing melons gently once; apply Potassium + Boron via drip."},
            {"stage": "Sweetening & Harvest", "days": "Day 71 - 85", "action": "Cut water 5 days pre-harvest for crisp sugar; harvest when tendril near stalk dries."},
        ],
    },
    "muskmelon": {
        "emoji": "🍈",
        "category": "fruit",
        "season": "Summer / Zaid (Feb - May)",
        "soil": "Well-drained sandy loam",
        "N": (80, 130), "P": (10, 25), "K": (40, 60),
        "temperature": (26, 36), "humidity": (80, 95), "ph": (6.0, 7.5), "rainfall": (20, 50),
        "duration_days": 80,
        "water_mm": 340,
        "water_level": "Low-Moderate",
        "kc": 0.9,
        "yield_tons_per_acre": 9.5,
        "price_per_ton_inr": 16500,
        "seed_cost_inr": 3500,
        "fert_cost_inr": 3800,
        "irrigation_cost_inr": 2200,
        "labor_cost_inr": 8000,
        "other_cost_inr": 3500,
        "family": "Cucurbitaceae",
        "nitrogen_role": "moderate_feeder",
        "rotation_next": [
            {"crop": "maize", "reason": "Fast monsoon crop utilizing sunny fields right after May harvest."},
            {"crop": "groundnut", "reason": "Legume thrives in sandy soil and breaks fruit-fly carryover."},
            {"crop": "rice", "reason": "Seasonal soil flooding resets soil-borne cucurbit diseases."},
        ],
        "stages": [
            {"stage": "Direct Seeding & Germination", "days": "Day 1 - 18", "action": "Sow warm sandy beds; monitor red pumpkin beetle on tender cotyledons."},
            {"stage": "Vine Spread & Pruning", "days": "Day 19 - 42", "action": "Fertigate balanced NPK + Calcium; protect flowers for active bee foraging."},
            {"stage": "Netting & Aroma Development", "days": "Day 43 - 65", "action": "Keep fruit tops dry above mulch; watch for Powdery Mildew."},
            {"stage": "Full-Slip Harvest", "days": "Day 66 - 80", "action": "Reduce water at ripening; harvest when stem slips cleanly with light thumb pressure."},
        ],
    },
    "kidneybeans": {
        "emoji": "🫘",
        "category": "pulse",
        "season": "Kharif / Cool Highlands",
        "soil": "Well-drained fertile loam",
        "N": (10, 30), "P": (50, 80), "K": (15, 30),
        "temperature": (12, 22), "humidity": (15, 40), "ph": (5.5, 7.0), "rainfall": (50, 120),
        "duration_days": 100,
        "water_mm": 350,
        "water_level": "Low-Moderate",
        "kc": 0.95,
        "yield_tons_per_acre": 0.75,
        "price_per_ton_inr": 82000,
        "seed_cost_inr": 3200,
        "fert_cost_inr": 2200,
        "irrigation_cost_inr": 1400,
        "labor_cost_inr": 6800,
        "other_cost_inr": 2400,
        "family": "Fabaceae (Legume)",
        "nitrogen_role": "nitrogen_fixer",
        "rotation_next": [
            {"crop": "potato", "reason": "Cool-climate tuber capitalizes on Rajma nitrogen fixation cleanly."},
            {"crop": "maize", "reason": "Traditional highland maize-rajma system lifts total cereal grain protein."},
            {"crop": "wheat", "reason": "Smooth cool-season rotation preserving organic nitrogen."},
        ],
        "stages": [
            {"stage": "Sowing & Emergence", "days": "Day 1 - 20", "action": "Sow at 45x15 cm with Rhizobium culture + Phosphorus; avoid water stagnation."},
            {"stage": "Vegetative & Weeding", "days": "Day 21 - 45", "action": "Shallow hoeing at day 25 keeps roots aerated and weed-free."},
            {"stage": "Flowering & Pod Fill", "days": "Day 46 - 80", "action": "Keep light uniform moisture during pod set; inspect for bean aphids & angular leaf spot."},
            {"stage": "Dry Pod Harvest", "days": "Day 81 - 100", "action": "Pull vines when 80% pods dry yellow-brown; sun-dry before threshing."},
        ],
    },
}

PEST_CATALOG: list[dict[str, Any]] = [
    {
        "id": "fall_armyworm",
        "pest_name": "Fall Armyworm (Spodoptera frugiperda)",
        "severity": "High",
        "affected_crops": ["maize", "rice", "sugarcane", "cotton"],
        "symptoms": ["holes", "chewing", "whorl"],
        "organic_treatment": "Spray Neem oil (Azadirachtin 1500 ppm @ 5 ml/L water) or Bacillus thuringiensis (Bt @ 2 g/L) deep into central whorls in the evening.",
        "chemical_treatment": "Apply Emamectin Benzoate 5% SG (0.4 g/L water) or Spinetoram 11.7% SC (0.5 ml/L) targeted into the whorl.",
        "prevention": "Install 4 pheromone traps/acre; intercrop with legumes (kidneybeans/groundnut); hand-crush early egg masses.",
    },
    {
        "id": "aphids_whiteflies",
        "pest_name": "Aphids & Whitefly Sucking Complex",
        "severity": "Moderate",
        "affected_crops": ["cotton", "tomato", "potato", "watermelon", "muskmelon", "wheat", "papaya"],
        "symptoms": ["curling", "aphids", "yellowing", "sticky"],
        "organic_treatment": "Spray Neem Seed Kernel Extract (5%) + mild insecticidal soap (3 ml/L) under leaf surfaces; deploy 10 yellow sticky cards/acre.",
        "chemical_treatment": "Use Imidacloprid 17.8% SL (0.3 ml/L) or Flonicamid 50% WG (0.3 g/L); avoid excess Urea which promotes soft sap.",
        "prevention": "Keep field borders weed-free; conserve ladybird beetles and lacewings; use silver reflective mulch.",
    },
    {
        "id": "leaf_blight",
        "pest_name": "Early / Late Leaf Blight & Spot Complex",
        "severity": "High",
        "affected_crops": ["tomato", "potato", "rice", "groundnut", "maize", "mango"],
        "symptoms": ["spots", "brown", "blight", "necrosis"],
        "organic_treatment": "Spray Copper Oxychloride (2.5 g/L) or Trichoderma viride bio-fungicide (5 g/L); remove severely blighted lower leaves cleanly.",
        "chemical_treatment": "Apply Azoxystrobin + Difenoconazole (1 ml/L) or Mancozeb 75% WP (2.5 g/L) at first concentric lesion.",
        "prevention": "Avoid overhead evening irrigation; practice 2-season rotation away from Solanaceae; ensure wide row airflow.",
    },
    {
        "id": "powdery_mildew",
        "pest_name": "Powdery Mildew Fungal Infection",
        "severity": "Moderate",
        "affected_crops": ["grapes", "mango", "muskmelon", "watermelon", "chickpea", "lentil"],
        "symptoms": ["white", "powdery", "mildew"],
        "organic_treatment": "Spray Wettable Sulfur 80% WP (2 g/L) in cool hours or Potassium Bicarbonate (5 g/L) coating upper & lower leaves.",
        "chemical_treatment": "Apply Hexaconazole 5% EC (1 ml/L) or Myclobutanil 10% WP (0.5 g/L) at 10-day intervals.",
        "prevention": "Prune dense canopy centers for sunlight; avoid stagnant evening humidity.",
    },
    {
        "id": "root_collar_rot",
        "pest_name": "Root Wilt / Stem Collar Rot",
        "severity": "High",
        "affected_crops": ["papaya", "banana", "chickpea", "lentil", "kidneybeans", "coconut"],
        "symptoms": ["wilting", "rot", "drooping"],
        "organic_treatment": "Drench root zone with Trichoderma harzianum (10 g/L) + Pseudomonas fluorescens; immediately stop standing water.",
        "chemical_treatment": "Soil-drench Metalaxyl + Mancozeb (2 g/L) or Carbendazim (1 g/L) around affected root collars.",
        "prevention": "Plant on raised beds/ridges; ensure rapid drainage after heavy rain; treat seeds before sowing.",
    },
    {
        "id": "healthy_crop",
        "pest_name": "Healthy Foliage (Low Pest Risk)",
        "severity": "Low",
        "affected_crops": [],
        "symptoms": ["healthy", "green"],
        "organic_treatment": "No curative spray required. Continue preventive weekly scouting and balanced organic compost tea / neem prophylaxis every 15 days.",
        "chemical_treatment": "None needed — avoid unnecessary sprays to protect beneficial pollinators and soil microbes.",
        "prevention": "Maintain balanced N-P-K fertility and monitor morning dew/humidity changes in Smart Alerts.",
    },
]


def _normalize_crop(crop_name: str | None) -> str:
    if not crop_name:
        return ""
    clean = crop_name.strip().lower()
    aliases = {"corn": "maize", "soybean": "chickpea", "soybeans": "chickpea", "paddy": "rice", "rajma": "kidneybeans", "peanut": "groundnut"}
    if clean in CROP_PROFILES:
        return clean
    if clean in aliases:
        return aliases[clean]
    return clean


def compute_fertilizer_recommendation(
    nitrogen: float,
    phosphorus: float,
    potassium: float,
    ph: float,
    crop: str = "",
    area_acres: float = 1.0,
) -> dict[str, Any]:
    area = max(0.1, float(area_acres or 1.0))
    crop_key = _normalize_crop(crop)
    profile = CROP_PROFILES.get(crop_key)

    n_target = profile["N"] if profile else (50, 100)
    p_target = profile["P"] if profile else (30, 60)
    k_target = profile["K"] if profile else (25, 55)
    ph_target = profile["ph"] if profile else (6.0, 7.2)

    def _status(val: float, rng: tuple[float, float]) -> str:
        if val < rng[0]:
            return "Deficient"
        if val > rng[1]:
            return "Excess"
        return "Optimal"

    n_status = _status(nitrogen, n_target)
    p_status = _status(phosphorus, p_target)
    k_status = _status(potassium, k_target)
    ph_status = "Acidic" if ph < ph_target[0] else ("Alkaline" if ph > ph_target[1] else "Optimal")

    products: list[dict[str, Any]] = []
    reasons: list[str] = []

    if n_status == "Deficient":
        deficit_n = max(15.0, ((n_target[0] + n_target[1]) / 2.0) - nitrogen)
        urea_kg_acre = round(min(90.0, max(18.0, (deficit_n * 0.405) / 0.46)), 1)
        products.append({
            "name": "Urea (46-0-0) + Neem Coat",
            "nutrient": "Nitrogen (N)",
            "dosage_per_acre_kg": urea_kg_acre,
            "total_kg": round(urea_kg_acre * area, 1),
            "timing": "Split: 50% basal, 25% vegetative (Day 25), 25% pre-flowering (Day 45).",
        })
        reasons.append(f"Nitrogen is low ({nitrogen} vs ideal {n_target[0]}-{n_target[1]} kg/ha)")

    if p_status == "Deficient":
        deficit_p = max(10.0, ((p_target[0] + p_target[1]) / 2.0) - phosphorus)
        dap_kg_acre = round(min(75.0, max(15.0, (deficit_p * 0.405) / 0.46)), 1)
        products.append({
            "name": "DAP (18-46-0) or SSP",
            "nutrient": "Phosphorus (P)",
            "dosage_per_acre_kg": dap_kg_acre,
            "total_kg": round(dap_kg_acre * area, 1),
            "timing": "Apply 100% as basal dose into root zone during sowing/transplanting.",
        })
        reasons.append(f"Phosphorus is low ({phosphorus} vs ideal {p_target[0]}-{p_target[1]} kg/ha)")

    if k_status == "Deficient":
        deficit_k = max(12.0, ((k_target[0] + k_target[1]) / 2.0) - potassium)
        mop_kg_acre = round(min(65.0, max(15.0, (deficit_k * 0.405) / 0.60)), 1)
        products.append({
            "name": "MOP / Muriate of Potash (0-0-60)",
            "nutrient": "Potassium (K)",
            "dosage_per_acre_kg": mop_kg_acre,
            "total_kg": round(mop_kg_acre * area, 1),
            "timing": "Apply 70% basal and 30% at flowering/fruit-set for grain weight & disease tolerance.",
        })
        reasons.append(f"Potassium is low ({potassium} vs ideal {k_target[0]}-{k_target[1]} kg/ha)")

    if ph_status == "Acidic":
        lime_kg = round(min(300.0, max(80.0, (ph_target[0] - ph) * 150)), 0)
        products.append({
            "name": "Agricultural Dolomite Lime",
            "nutrient": "pH Amendment",
            "dosage_per_acre_kg": lime_kg,
            "total_kg": round(lime_kg * area, 1),
            "timing": "Broadcast & plow into topsoil 15-20 days before sowing.",
        })
        reasons.append(f"Soil is acidic (pH {ph} < {ph_target[0]})")
    elif ph_status == "Alkaline":
        gypsum_kg = round(min(350.0, max(100.0, (ph - ph_target[1]) * 180)), 0)
        products.append({
            "name": "Agricultural Gypsum / Elemental Sulfur",
            "nutrient": "pH Amendment",
            "dosage_per_acre_kg": gypsum_kg,
            "total_kg": round(gypsum_kg * area, 1),
            "timing": "Incorporate with FYM/compost before pre-sowing irrigation.",
        })
        reasons.append(f"Soil is alkaline (pH {ph} > {ph_target[1]})")

    if not products:
        products.append({
            "name": "Balanced Water-Soluble NPK (19-19-19) + Vermicompost",
            "nutrient": "Maintenance NPK",
            "dosage_per_acre_kg": 15.0,
            "total_kg": round(15.0 * area, 1),
            "timing": "Foliar spray (5 g/L) during peak vegetative growth + 500 kg/acre compost basal.",
        })
        reasons.append("Primary NPK & pH levels are well balanced for target cultivation")

    primary_fert = " + ".join(p["name"].split(" (")[0] for p in products[:2])
    return {
        "fertilizer": primary_fert,
        "reason": "; ".join(reasons),
        "crop": crop_key or "general",
        "area_acres": area,
        "status": {"N": n_status, "P": p_status, "K": k_status, "pH": ph_status},
        "targets": {"N": n_target, "P": p_target, "K": k_target, "ph": ph_target},
        "prescriptions": products,
        "organic_boost": "Mix 400-500 kg/acre Vermicompost or Neem Cake to improve fertilizer uptake efficiency by 18-25%.",
    }


def compute_irrigation_advice(
    temperature: float = 28.0,
    humidity: float = 65.0,
    rainfall: float = 0.0,
    crop: str = "rice",
    growth_stage: str = "vegetative",
    soil_type: str = "loamy",
    area_acres: float = 1.0,
    city: str = "",
) -> dict[str, Any]:
    crop_key = _normalize_crop(crop) or "rice"
    profile = CROP_PROFILES.get(crop_key, CROP_PROFILES["rice"])
    area = max(0.1, float(area_acres or 1.0))

    stage_mult = {"initial": 0.65, "vegetative": 1.0, "flowering": 1.25, "maturity": 0.55}.get(growth_stage.lower(), 1.0)
    soil_freq_mult = {"sandy": 0.65, "loamy": 1.0, "clayey": 1.35}.get(soil_type.lower(), 1.0)
    soil_depth_mult = {"sandy": 0.85, "loamy": 1.0, "clayey": 1.15}.get(soil_type.lower(), 1.0)

    # Simplified FAO-style daily ETc estimate (mm/day)
    base_et0 = max(2.2, (0.16 * max(5.0, temperature)) + ((100.0 - min(98.0, max(10.0, humidity))) * 0.035))
    daily_crop_mm = base_et0 * profile["kc"] * stage_mult
    effective_rain = max(0.0, float(rainfall)) * 0.8
    net_daily_mm = max(0.0, daily_crop_mm - (effective_rain / 2.0))

    # 1 mm on 1 acre (4046.86 m2) = 4,047 liters
    interval_days = max(1, min(10, round((4.0 if profile["water_level"] in ("High", "Very High") else 6.0) * soil_freq_mult / max(0.7, stage_mult))))
    if effective_rain >= 15.0:
        action_status = "Skip Today (Recent Rain Sufficient)"
        interval_days += 2
        application_mm = 0.0
    elif effective_rain >= 6.0:
        action_status = "Reduce Irrigation by 50%"
        application_mm = round(net_daily_mm * interval_days * 0.55, 1)
    else:
        action_status = "Irrigate According to Schedule"
        application_mm = round(max(12.0, min(55.0, net_daily_mm * interval_days * soil_depth_mult)), 1)

    liters_per_acre = round(application_mm * 4046.86)
    total_liters = round(liters_per_acre * area)
    next_date = (date.today() + timedelta(days=1 if effective_rain < 6.0 else 3)).isoformat()

    method_tip = (
        "Use Drip Irrigation (saves 40-50% water & boosts yield) early morning 5:30 - 8:30 AM."
        if crop_key not in ("rice",)
        else "Use Alternate Wetting & Drying (AWD) 2-5 cm depth; saves up to 25% pumping energy."
    )

    return {
        "crop": crop_key,
        "location": city,
        "growth_stage": growth_stage,
        "soil_type": soil_type,
        "area_acres": area,
        "action_status": action_status,
        "daily_water_mm": round(daily_crop_mm, 1),
        "recommended_mm": application_mm,
        "suggested_liters": liters_per_acre,
        "liters_per_acre": liters_per_acre,
        "total_liters": total_liters,
        "interval_days": interval_days,
        "suggestion_date": next_date,
        "best_time": "Early Morning (5:30 AM - 8:30 AM) or Late Evening (5:30 PM - 7:30 PM)",
        "method_tip": method_tip,
    }


def compute_crop_calendar(crop_name: str, sowing_date_str: str | None = None, area_acres: float = 1.0) -> dict[str, Any]:
    crop_key = _normalize_crop(crop_name) or "rice"
    profile = CROP_PROFILES.get(crop_key, CROP_PROFILES["rice"])
    duration = int(profile["duration_days"])

    try:
        sow_dt = datetime.strptime((sowing_date_str or "").strip(), "%Y-%m-%d").date()
    except ValueError:
        sow_dt = date.today()

    harvest_dt = sow_dt + timedelta(days=duration)
    today = date.today()
    elapsed = max(0, (today - sow_dt).days)
    progress_pct = min(100, max(0, round((elapsed / max(1, duration)) * 100)))

    stage_bounds = [
        (0, int(duration * 0.22)),
        (int(duration * 0.22) + 1, int(duration * 0.52)),
        (int(duration * 0.52) + 1, int(duration * 0.80)),
        (int(duration * 0.80) + 1, duration),
    ]
    timeline = []
    for idx, st in enumerate(profile["stages"]):
        start_off, end_off = stage_bounds[min(idx, len(stage_bounds) - 1)]
        timeline.append({
            "stage": st["stage"],
            "days": st["days"],
            "start_date": (sow_dt + timedelta(days=start_off)).isoformat(),
            "end_date": (sow_dt + timedelta(days=end_off)).isoformat(),
            "action": st["action"],
        })

    return {
        "crop": crop_key,
        "emoji": profile["emoji"],
        "season": profile["season"],
        "sowing_date": sow_dt.isoformat(),
        "harvest_date": harvest_dt.isoformat(),
        "duration_days": duration,
        "elapsed_days": elapsed,
        "progress_percent": progress_pct,
        "area_acres": area_acres,
        "stages": timeline,
    }


def compute_profit_estimate(
    area_acres: float,
    expected_yield_per_acre: float,
    market_price_per_unit: float,
    seed_cost: float = 0.0,
    fertilizer_cost: float = 0.0,
    irrigation_cost: float = 0.0,
    labor_cost: float = 0.0,
    other_cost: float = 0.0,
    cost_per_acre: float = 0.0,
    crop: str = "",
) -> dict[str, Any]:
    area = max(0.1, float(area_acres or 1.0))
    yld = max(0.0, float(expected_yield_per_acre or 0.0))
    price = max(0.0, float(market_price_per_unit or 0.0))

    itemized_sum = seed_cost + fertilizer_cost + irrigation_cost + labor_cost + other_cost
    effective_cost_per_acre = itemized_sum if itemized_sum > 0 else max(0.0, float(cost_per_acre or 0.0))

    total_investment = round(area * effective_cost_per_acre, 2)
    total_yield = round(area * yld, 2)
    revenue = round(total_yield * price, 2)
    profit = round(revenue - total_investment, 2)
    profit_per_acre = round(profit / area, 2)
    roi_pct = round((profit / total_investment) * 100, 1) if total_investment > 0 else 0.0
    breakeven_yield_per_acre = round(effective_cost_per_acre / price, 2) if price > 0 else 0.0

    return {
        "crop": _normalize_crop(crop) or "custom",
        "area_acres": area,
        "total_yield": total_yield,
        "cost_per_acre": round(effective_cost_per_acre, 2),
        "total_investment": total_investment,
        "revenue": revenue,
        "profit": profit,
        "profit_per_acre": profit_per_acre,
        "roi_percent": roi_pct,
        "breakeven_yield_per_acre": breakeven_yield_per_acre,
        "profitable": profit >= 0,
    }


def compute_crop_rotation(current_crop: str) -> dict[str, Any]:
    crop_key = _normalize_crop(current_crop) or "rice"
    profile = CROP_PROFILES.get(crop_key, CROP_PROFILES["rice"])
    recommendations = []
    for item in profile["rotation_next"]:
        next_key = item["crop"]
        next_prof = CROP_PROFILES.get(next_key, {})
        recommendations.append({
            "crop": next_key,
            "emoji": next_prof.get("emoji", "🌱"),
            "season": next_prof.get("season", ""),
            "family": next_prof.get("family", ""),
            "nitrogen_role": next_prof.get("nitrogen_role", ""),
            "reason": item["reason"],
        })

    role_tips = {
        "heavy_feeder": "Your current crop heavily consumed topsoil Nitrogen & Potassium. Following with a Nitrogen-fixing legume restores fertility naturally and cuts urea costs.",
        "moderate_feeder": "Moderate nutrient uptake. Rotate into a different botanical family to break weed, nematode, and fungal pressure.",
        "nitrogen_fixer": "Legume root nodules enriched topsoil Nitrogen! Plant a high-value cereal or cash crop next to turn that free nitrogen into bumper yield.",
        "perennial": "Orchard/perennial plantation: utilize open alley space with shallow legume or vegetable intercrops.",
    }
    cycle_second = recommendations[0]["crop"] if recommendations else "chickpea"
    cycle_third = CROP_PROFILES.get(cycle_second, {}).get("rotation_next", [{"crop": "maize"}])[0]["crop"]

    return {
        "current_crop": crop_key,
        "current_emoji": profile["emoji"],
        "current_family": profile["family"],
        "nitrogen_role": profile["nitrogen_role"],
        "soil_health_note": role_tips.get(profile["nitrogen_role"], ""),
        "next_crops": [r["crop"] for r in recommendations],
        "recommendations": recommendations,
        "three_season_cycle": [crop_key, cycle_second, cycle_third],
    }


def compute_crop_comparison(crops: list[str]) -> list[dict[str, Any]]:
    selected = []
    for c in (crops or []):
        k = _normalize_crop(c)
        if k in CROP_PROFILES and k not in selected:
            selected.append(k)
    defaults = ["rice", "wheat", "maize"]
    for d in defaults:
        if len(selected) >= 3:
            break
        if d not in selected:
            selected.append(d)

    results = []
    for c in selected[:3]:
        p = CROP_PROFILES[c]
        cost = p["seed_cost_inr"] + p["fert_cost_inr"] + p["irrigation_cost_inr"] + p["labor_cost_inr"] + p["other_cost_inr"]
        revenue = p["yield_tons_per_acre"] * p["price_per_ton_inr"]
        profit = revenue - cost
        results.append({
            "crop": c,
            "emoji": p["emoji"],
            "season": p["season"],
            "soil": p["soil"],
            "water_use": p["water_mm"],
            "water_level": p["water_level"],
            "duration_days": p["duration_days"],
            "expected_yield": p["yield_tons_per_acre"],
            "investment_estimate": round(cost, 2),
            "revenue_estimate": round(revenue, 2),
            "profit_estimate": round(profit, 2),
            "ideal_temp": f"{p['temperature'][0]}-{p['temperature'][1]} C",
            "ideal_ph": f"{p['ph'][0]}-{p['ph'][1]}",
        })
    return results


def analyze_pest_detection(
    crop: str = "",
    symptoms: str = "",
    yellow_ratio: float = 0.0,
    brown_ratio: float = 0.0,
    white_ratio: float = 0.0,
    green_ratio: float = 0.7,
    filename: str = "",
) -> dict[str, Any]:
    crop_key = _normalize_crop(crop)
    symptom_tokens = set((symptoms or "").lower().replace(",", " ").split())
    name_tokens = (filename or "").lower()

    best_entry = PEST_CATALOG[-1]
    best_score = -1.0

    for pest in PEST_CATALOG[:-1]:
        score = 0.0
        if crop_key and crop_key in pest["affected_crops"]:
            score += 0.35
        overlap = symptom_tokens.intersection(set(pest["symptoms"]))
        if overlap:
            score += 0.35 + 0.1 * len(overlap)
        if any(tok in name_tokens for tok in pest["id"].split("_")):
            score += 0.45

        # Visual pixel cues
        if pest["id"] == "leaf_blight" and brown_ratio > 0.12:
            score += 0.35
        if pest["id"] == "aphids_whiteflies" and yellow_ratio > 0.18:
            score += 0.32
        if pest["id"] == "powdery_mildew" and white_ratio > 0.15:
            score += 0.36
        if pest["id"] == "root_collar_rot" and (yellow_ratio > 0.22 and brown_ratio > 0.10):
            score += 0.28
        if pest["id"] == "fall_armyworm" and ("holes" in symptom_tokens or "chewing" in symptom_tokens):
            score += 0.30

        if score > best_score:
            best_score = score
            best_entry = pest

    if best_score < 0.25 and green_ratio >= 0.55 and brown_ratio < 0.08 and yellow_ratio < 0.12:
        best_entry = PEST_CATALOG[-1]
        confidence = 0.89
    else:
        confidence = round(min(0.95, max(0.68, 0.55 + best_score * 0.4)), 2)

    return {
        "pest_name": best_entry["pest_name"],
        "severity": best_entry["severity"],
        "confidence": confidence,
        "crop": crop_key or "general",
        "organic_treatment": best_entry["organic_treatment"],
        "chemical_treatment": best_entry["chemical_treatment"],
        "prevention": best_entry["prevention"],
        "leaf_health_index": round(min(100.0, max(5.0, (green_ratio - brown_ratio * 0.8 - yellow_ratio * 0.5) * 100)), 1),
    }


def generate_smart_alerts(
    temperature: float = 28.0,
    humidity: float = 65.0,
    rainfall: float = 0.0,
    crop: str = "",
    nitrogen: float | None = None,
) -> list[dict[str, Any]]:
    alerts: list[dict[str, Any]] = []
    now_iso = datetime.now().isoformat()

    if rainfall >= 15.0:
        alerts.append({
            "id": f"rain-heavy-{int(rainfall)}",
            "category": "rain",
            "severity": "urgent",
            "title": "Heavy Rain Alert — Pause Irrigation",
            "message": f"Detected {rainfall} mm rainfall. Clear field drainage channels and skip scheduled irrigation & foliar sprays for 48 hours.",
            "created_at": now_iso,
        })
    elif rainfall > 1.0:
        alerts.append({
            "id": "rain-light",
            "category": "rain",
            "severity": "info",
            "title": "Light Rainfall Detected",
            "message": f"Current rainfall is {rainfall} mm. Reduce irrigation volume by 40-50% today.",
            "created_at": now_iso,
        })

    if humidity >= 80.0 and 18.0 <= temperature <= 33.0:
        crop_label = _normalize_crop(crop) or "standing crops"
        alerts.append({
            "id": "disease-fungal",
            "category": "disease",
            "severity": "warning",
            "title": "High Fungal Disease Risk (Humidity Alert)",
            "message": f"Humidity is {humidity}% at {temperature} C — ideal for Leaf Blight & Powdery Mildew on {crop_label}. Inspect lower leaves and improve canopy airflow.",
            "created_at": now_iso,
        })

    if temperature >= 35.0 or (humidity < 45.0 and rainfall == 0.0):
        alerts.append({
            "id": "irrigation-heat",
            "category": "irrigation",
            "severity": "warning",
            "title": "Evaporation & Moisture Stress Alert",
            "message": f"Hot/dry conditions ({temperature} C, {humidity}% RH). Schedule drip or early-morning irrigation before 8:00 AM and apply organic mulch.",
            "created_at": now_iso,
        })

    if nitrogen is not None and nitrogen < 30.0:
        alerts.append({
            "id": "fert-nitrogen",
            "category": "fertilizer",
            "severity": "warning",
            "title": "Nitrogen Deficiency Watch",
            "message": f"Topsoil Nitrogen ({nitrogen} kg/ha) is low. Check the Fertilizer Advisor for split Urea / legume green-manure dosing.",
            "created_at": now_iso,
        })

    if not alerts:
        alerts.append({
            "id": "field-optimal",
            "category": "irrigation",
            "severity": "info",
            "title": "Field Weather Conditions Stable",
            "message": f"Temperature {temperature} C and Humidity {humidity}% look favorable for routine crop care and timely field scouting.",
            "created_at": now_iso,
        })

    return alerts
