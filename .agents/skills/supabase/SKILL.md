---
name: supabase
description: Workflow and instructions for managing the Supabase Cloud PostgreSQL database, schema, authentication, and prediction records for the AI Crop Recommendation System.
---

# Supabase Management Skill

## Database Overview
- **Project URL**: `https://ssizrwjfuxzdnbxvlgvc.supabase.co`
- **Tables**:
  - `public.users`: Holds user login credentials (`name`, `password_hash`, `salt`, `created_at`).
  - `public.history`: Stores crop recommendation inputs & results (`user_name`, `n`, `p`, `k`, `temperature`, `humidity`, `ph`, `rainfall`, `location`, `crop`, `confidence`, `created_at`).

## Environment Variables
The Supabase credentials are configured in `.env`:
```env
SUPABASE_URL=https://ssizrwjfuxzdnbxvlgvc.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_OpVna3Hw-YT5GxaGEgJb8Q_7aCwchEM
SUPABASE_SECRET_KEY=sb_secret_REDACTED
SUPABASE_JWKS_URL=https://ssizrwjfuxzdnbxvlgvc.supabase.co/auth/v1/.well-known/jwks.json
```

## Python Integration
The backend uses `supabase>=2.31.0` in `backend/app.py`:
```python
from supabase import create_client
supabase = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SECRET_KEY"])
```

## Schema Setup
The table creation script is located at `data/supabase_schema.sql`.
Run this in the Supabase Dashboard SQL Editor when creating or updating tables.
