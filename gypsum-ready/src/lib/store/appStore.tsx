'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  CalculationAssumptions,
  CalculatorPricingConfig,
  EmployeeAccount,
  JobCalculationRecord,
  UnifiedCalculationInput,
  UnifiedCalculationResult
} from '@/types';
import {
  DEFAULT_ASSUMPTIONS,
  DEFAULT_PRICING_CONFIG
} from '@/lib/calculations/gypsumCalculator';
import { phoneToEmail } from '@/lib/phone';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';

function useStore() {
  const [currentUser, setUser] = useState<EmployeeAccount | null>(null);
  const [employees, setEmployees] = useState<EmployeeAccount[]>([]);
  const [jobs, setJobs] = useState<JobCalculationRecord[]>([]);
  const [assumptions, setAssumptions] = useState<CalculationAssumptions>(DEFAULT_ASSUMPTIONS);
  const [pricingConfig, setPricing] = useState<CalculatorPricingConfig>(DEFAULT_PRICING_CONFIG);
  const [isLoadingSession, setLoading] = useState(true);

  const clear = () => { setUser(null); setEmployees([]); setJobs([]); };

  const refresh = async () => {
    try {
      const { data: { session } } = await supabase!.auth.getSession();
      if (!session) return clear();
      const [staff, rows, cfg] = await Promise.all([
        supabase!.from('staff').select('*').order('created_at'),
        supabase!.from('job_calculations').select('*').order('created_at', { ascending: false }),
        supabase!.from('calculator_settings').select('*').maybeSingle()
      ]);
      const list: EmployeeAccount[] = (staff.data || []).map((r) => ({
        id: r.id, fullName: r.full_name, phone: r.phone, role: r.role, jobTitle: r.job_title,
        canManageStaff: r.can_manage_staff, isActive: r.is_active, createdAt: r.created_at
      }));
      const me = list.find((e) => e.id === session.user.id);
      if (!me?.isActive) { await supabase!.auth.signOut(); return clear(); }
      setUser(me);
      setEmployees(list);
      setJobs((rows.data || []).map((r) => {
        const w = list.find((e) => e.id === r.assigned_to);
        return {
          id: r.id, jobName: r.job_name, workerId: r.assigned_to, workerName: w?.fullName || '', workerPhone: w?.phone || '',
          input: r.input_json, result: r.result_json, status: r.status, workerNotes: r.worker_notes,
          createdAt: r.created_at, updatedAt: r.updated_at
        };
      }));
      if (cfg.data) { setAssumptions(cfg.data.assumptions_json); setPricing(cfg.data.pricing_json); }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // remove the old browser-stored accounts and PINs
    Object.keys(localStorage).filter((k) => k.startsWith('gypsum_pro_')).forEach((k) => localStorage.removeItem(k));
    if (!supabase) { setLoading(false); return; }
    refresh();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') clear();
      if (event === 'SIGNED_IN') setTimeout(refresh, 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const login = async (phone: string, password: string) => {
    if (!supabase) return 'السيرفر غير مربوط بقاعدة البيانات';
    const { error } = await supabase.auth.signInWithPassword({ email: phoneToEmail(phone), password });
    return error ? 'رقم الهاتف أو كلمة المرور غير صحيحة، أو الحساب متوقف' : null;
  };
  const logout = async () => { await supabase?.auth.signOut(); clear(); };

  const manageStaff = async (body: Record<string, unknown>) => {
    const { data: { session } } = await supabase!.auth.getSession();
    const res = await fetch('/api/staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify(body)
    });
    const out = await res.json().catch(() => ({ error: 'خطأ في السيرفر' }));
    if (res.ok) await refresh();
    return res.ok ? null : String(out.error);
  };

  const check = async (q: PromiseLike<{ error: unknown }>) => {
    const { error } = await q;
    if (error) { alert('تعذر تنفيذ العملية، راجع الإنترنت أو الصلاحية'); throw error; }
    await refresh();
  };

  const saveJobCalculation = async (input: UnifiedCalculationInput, result: UnifiedCalculationResult) => {
    await check(supabase!.from('job_calculations').insert({
      job_name: input.jobName.trim(), created_by: currentUser!.id, assigned_to: currentUser!.id,
      input_json: input, result_json: result
    }));
    return { jobName: input.jobName.trim() };
  };
  const updateJob = (id: string, patch: { assigned_to?: string; status?: string; worker_notes?: string }) =>
    check(supabase!.from('job_calculations').update(patch).eq('id', id));
  const deleteJobCalculation = (id: string) => check(supabase!.from('job_calculations').delete().eq('id', id));
  const updateSettings = (a: CalculationAssumptions, p: CalculatorPricingConfig) =>
    check(supabase!.from('calculator_settings').upsert({ id: 'default', assumptions_json: a, pricing_json: p }));
  const resetCalculatorDefaults = () => updateSettings(DEFAULT_ASSUMPTIONS, DEFAULT_PRICING_CONFIG);

  const visibleJobs = jobs; // the database already filters by role

  return {
    currentUser, isLoadingSession, isSupabaseLive: isSupabaseConfigured(), employees, jobs, visibleJobs,
    assumptions, pricingConfig, login, logout, manageStaff, saveJobCalculation, updateJob,
    deleteJobCalculation, updateSettings, resetCalculatorDefaults
  };
}

const AppContext = createContext<ReturnType<typeof useStore> | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AppContext.Provider value={useStore()}>{children}</AppContext.Provider>
);

export const useAppStore = () => {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppStore must be used within AppProvider');
  }
  return ctx;
};
