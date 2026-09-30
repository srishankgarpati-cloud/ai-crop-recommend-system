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
