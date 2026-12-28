-- ============================================================================
-- GYPSUM PRO - Focused Calculator, Employees (Name + Phone) & Shared Father Hub
-- Supabase PostgreSQL Schema & Row Level Security
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Employees & Management Accounts (Name + Phone + Role)
CREATE TABLE IF NOT EXISTS public.app_employees (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  pin TEXT,
  role TEXT NOT NULL CHECK (role IN ('admin', 'father', 'worker')) DEFAULT 'worker',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Saved Job Calculations (Flat + Cove + Magnetic Track + LED Profile)
CREATE TABLE IF NOT EXISTS public.job_calculations (
  id TEXT PRIMARY KEY,
  job_name TEXT NOT NULL,
  worker_id TEXT NOT NULL REFERENCES public.app_employees(id) ON DELETE CASCADE,
  worker_name TEXT NOT NULL,
  worker_phone TEXT NOT NULL,
  input_json JSONB NOT NULL,
  result_json JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Shared Calculator Assumptions & Pricing Config
CREATE TABLE IF NOT EXISTS public.calculator_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  assumptions_json JSONB NOT NULL,
  pricing_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for fast filtering by worker or phone
CREATE INDEX IF NOT EXISTS idx_jobs_worker_id ON public.job_calculations(worker_id);
CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON public.job_calculations(created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.app_employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_calculations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calculator_settings ENABLE ROW LEVEL SECURITY;

-- Policies for multi-device shared sync (restrict or refine with auth.uid() if using Supabase Auth)
CREATE POLICY "Allow shared read/write on employees" ON public.app_employees
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Allow shared read/write on job calculations" ON public.job_calculations
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Allow shared read/write on calculator settings" ON public.calculator_settings
  FOR ALL USING (true) WITH CHECK (true);

-- Enable Realtime updates so worker jobs appear immediately on Admin / Father screens
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.app_employees;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.job_calculations;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.calculator_settings;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Pre-seed default Admin, Father, and initial Workers
INSERT INTO public.app_employees (id, full_name, phone, pin, role, is_active) VALUES
  ('emp-admin-01', 'م. أحمد عبد العظيم', '01001234567', '1111', 'admin', true),
  ('emp-father-01', 'الحاج عبد العظيم (صفحة الوالد المشتركة)', '01007654321', '2222', 'father', true),
  ('emp-worker-01', 'الأسطى إبراهيم حلمي', '01098761234', NULL, 'worker', true),
  ('emp-worker-02', 'الصنايعي محمود ناصر', '01122334455', NULL, 'worker', true)
ON CONFLICT (id) DO NOTHING;

