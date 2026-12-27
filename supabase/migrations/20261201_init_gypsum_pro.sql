-- ============================================================================
-- GYPSUM PRO (نظام إدارة وحسابات الجبس بورد والتشطيبات)
-- Supabase Schema & Row Level Security (RLS) Policies
-- ============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. User Profiles & Roles
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'engineer', 'contractor', 'worker')),
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Projects & Apartments
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  client_name TEXT NOT NULL,
  client_phone TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT DEFAULT 'القاهرة',
  total_area_m2 NUMERIC(10, 2) DEFAULT 0,
  start_date DATE NOT NULL,
  expected_end_date DATE NOT NULL,
  actual_end_date DATE,
  status TEXT NOT NULL CHECK (status IN ('draft', 'in_progress', 'completed', 'on_hold', 'archived')),
  engineer_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  contractor_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  total_agreed_price_egp NUMERIC(12, 2) DEFAULT 0,
  total_expenses_egp NUMERIC(12, 2) DEFAULT 0,
  total_paid_egp NUMERIC(12, 2) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Rooms within Projects
CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  room_type TEXT NOT NULL,
  length NUMERIC(6, 2) NOT NULL,
  width NUMERIC(6, 2) NOT NULL,
  height NUMERIC(6, 2) DEFAULT 2.80,
  system_type TEXT NOT NULL,
  calculation_data JSONB,
  completed_m2 NUMERIC(10, 2) DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('not_started', 'in_progress', 'completed', 'needs_review')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Materials Master Catalog & Inventory
CREATE TABLE IF NOT EXISTS public.materials (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name_ar TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL,
  current_stock NUMERIC(10, 2) DEFAULT 0,
  min_stock_alert NUMERIC(10, 2) DEFAULT 10,
  unit_cost_egp NUMERIC(10, 2) NOT NULL,
  selling_price_egp NUMERIC(10, 2) NOT NULL,
  supplier_name TEXT,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Warehouse & Inventory Movements
CREATE TABLE IF NOT EXISTS public.inventory_transactions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  material_id UUID REFERENCES public.materials(id) ON DELETE RESTRICT NOT NULL,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('purchase_in', 'project_out', 'project_return', 'waste_damaged', 'manual_adjustment')),
  quantity NUMERIC(10, 2) NOT NULL,
  unit_price_egp NUMERIC(10, 2) NOT NULL,
  total_amount_egp NUMERIC(12, 2) NOT NULL,
  date DATE DEFAULT CURRENT_DATE,
  notes TEXT,
  performed_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Financial Transactions & Cashflow
CREATE TABLE IF NOT EXISTS public.financial_transactions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category TEXT NOT NULL,
  amount_egp NUMERIC(12, 2) NOT NULL,
  date DATE DEFAULT CURRENT_DATE,
  payment_method TEXT DEFAULT 'cash',
  receipt_number TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Worker Daily Progress Logs
CREATE TABLE IF NOT EXISTS public.worker_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  worker_id UUID REFERENCES public.user_profiles(id) ON DELETE CASCADE NOT NULL,
  date DATE DEFAULT CURRENT_DATE,
  completed_m2 NUMERIC(8, 2) DEFAULT 0,
  completed_linear_m NUMERIC(8, 2) DEFAULT 0,
  materials_consumed JSONB,
  damaged_materials_report TEXT,
  missing_materials_report TEXT,
  work_status TEXT NOT NULL CHECK (work_status IN ('not_started', 'in_progress', 'completed', 'needs_review')),
  photo_url TEXT,
  notes TEXT,
  supervisor_approved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Row Level Security (RLS) Setup
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_logs ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to view profiles
CREATE POLICY "Allow authenticated read on profiles" ON public.user_profiles
  FOR SELECT TO authenticated USING (true);

-- Allow authenticated users to view & update projects according to business rules
CREATE POLICY "Allow full access for authenticated team" ON public.projects
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow full access for rooms" ON public.rooms
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow view & modify materials" ON public.materials
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow inventory logging" ON public.inventory_transactions
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow financial records" ON public.financial_transactions
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow worker logs submission and viewing" ON public.worker_logs
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 8. Branch Custody Accounts & Itemized Branch Expenses (e.g., Zagazig Branch)
CREATE TABLE IF NOT EXISTS public.branch_custody_accounts (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT,
  customization JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.branch_payments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  branch_id UUID REFERENCES public.branch_custody_accounts(id) ON DELETE CASCADE NOT NULL,
  payment_date TEXT NOT NULL,
  amount_egp NUMERIC(12, 2) NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.branch_expense_items (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  branch_id UUID REFERENCES public.branch_custody_accounts(id) ON DELETE CASCADE NOT NULL,
  serial INTEGER NOT NULL,
  description TEXT NOT NULL,
  amount_egp NUMERIC(12, 2) NOT NULL,
  category TEXT,
  expense_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.branch_custody_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branch_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branch_expense_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow branch accounts access" ON public.branch_custody_accounts
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow branch payments access" ON public.branch_payments
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow branch expenses access" ON public.branch_expense_items
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

