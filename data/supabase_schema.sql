-- ============================================================
-- Supabase Schema for AI Crop Recommendation System
-- ============================================================

-- 1. Users Table (Authentication & User Profiles)
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Crop Prediction History Table
CREATE TABLE IF NOT EXISTS public.history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_name TEXT NOT NULL,
    n NUMERIC NOT NULL,
    p NUMERIC NOT NULL,
    k NUMERIC NOT NULL,
    temperature NUMERIC NOT NULL,
    humidity NUMERIC NOT NULL,
    ph NUMERIC NOT NULL,
    rainfall NUMERIC NOT NULL,
    location TEXT DEFAULT '',
    crop TEXT NOT NULL,
    confidence NUMERIC NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index for faster user history queries
CREATE INDEX IF NOT EXISTS idx_history_user_name ON public.history (user_name);
CREATE INDEX IF NOT EXISTS idx_history_created_at ON public.history (created_at DESC);

-- Enable Row Level Security (RLS) or public policies
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.history ENABLE ROW LEVEL SECURITY;

-- Allow read/write access via service role and anon key
CREATE POLICY "Allow all operations on users" ON public.users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on history" ON public.history FOR ALL USING (true) WITH CHECK (true);

-- 3. Fertilizer Recommendations Table
CREATE TABLE IF NOT EXISTS public.fertilizer_recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_name TEXT DEFAULT 'Farmer',
    crop TEXT DEFAULT '',
    soil_nitrogen NUMERIC NOT NULL,
    soil_phosphorus NUMERIC NOT NULL,
    soil_potassium NUMERIC NOT NULL,
    soil_ph NUMERIC DEFAULT 6.5,
    recommended_fertilizer TEXT NOT NULL,
    reason TEXT DEFAULT '',
    dosage_guide TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Irrigation Advice Table
CREATE TABLE IF NOT EXISTS public.irrigation_advice (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_name TEXT DEFAULT 'Farmer',
    crop TEXT DEFAULT 'general',
    location TEXT DEFAULT '',
    latitude NUMERIC,
    longitude NUMERIC,
    suggested_liters_per_acre NUMERIC NOT NULL,
    interval_days NUMERIC DEFAULT 3,
    next_irrigation_date DATE,
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Crop Calendar Entries Table
CREATE TABLE IF NOT EXISTS public.crop_calendar (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_name TEXT DEFAULT 'Farmer',
    crop_name TEXT NOT NULL,
    sowing_date DATE NOT NULL,
    harvest_date DATE NOT NULL,
    area_acres NUMERIC DEFAULT 1,
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Unified Advanced Farming History Table
CREATE TABLE IF NOT EXISTS public.farming_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_name TEXT DEFAULT 'Farmer',
    event_type TEXT NOT NULL, -- fertilizer, irrigation, profit, rotation, pest_detection, calendar
    title TEXT DEFAULT '',
    crop TEXT DEFAULT '',
    summary TEXT DEFAULT '',
    payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Pest Detection Logs Table
CREATE TABLE IF NOT EXISTS public.pest_detection (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_name TEXT DEFAULT 'Farmer',
    crop TEXT DEFAULT '',
    pest_name TEXT NOT NULL,
    severity TEXT DEFAULT 'Moderate',
    confidence NUMERIC DEFAULT 0.85,
    treatment TEXT DEFAULT '',
    image_name TEXT DEFAULT '',
    detected_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Smart Alerts Table
CREATE TABLE IF NOT EXISTS public.smart_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_name TEXT DEFAULT 'Farmer',
    category TEXT NOT NULL, -- rain, irrigation, fertilizer, disease
    severity TEXT DEFAULT 'info', -- info, warning, urgent
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_farming_history_user ON public.farming_history (user_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crop_calendar_user ON public.crop_calendar (user_name, sowing_date);

ALTER TABLE public.fertilizer_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.irrigation_advice ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crop_calendar ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farming_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pest_detection ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.smart_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all operations on fertilizer_recommendations" ON public.fertilizer_recommendations FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on irrigation_advice" ON public.irrigation_advice FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on crop_calendar" ON public.crop_calendar FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on farming_history" ON public.farming_history FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on pest_detection" ON public.pest_detection FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on smart_alerts" ON public.smart_alerts FOR ALL USING (true) WITH CHECK (true);
