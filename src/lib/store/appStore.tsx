'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AppRole,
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
import {
  INITIAL_EMPLOYEES,
  INITIAL_JOB_CALCULATIONS
} from '@/lib/focused-sample-data';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';

interface AppContextType {
  currentUser: EmployeeAccount | null;
  isLoadingSession: boolean;
  isSupabaseLive: boolean;

  employees: EmployeeAccount[];
  jobs: JobCalculationRecord[];
  visibleJobs: JobCalculationRecord[];

  assumptions: CalculationAssumptions;
  pricingConfig: CalculatorPricingConfig;

  loginByPhone: (phone: string, pin?: string) => { ok: boolean; error?: string; user?: EmployeeAccount };
  registerEmployee: (fullName: string, phone: string, role?: AppRole, pin?: string) => { ok: boolean; error?: string; user?: EmployeeAccount };
  quickLoginAs: (employeeId: string) => void;
  logout: () => void;
  toggleEmployeeStatus: (employeeId: string) => void;

  saveJobCalculation: (input: UnifiedCalculationInput, result: UnifiedCalculationResult) => Promise<JobCalculationRecord>;
  deleteJobCalculation: (jobId: string) => Promise<void>;

  updateAssumptions: (next: CalculationAssumptions) => void;
  updatePricingConfig: (next: CalculatorPricingConfig) => void;
  resetCalculatorDefaults: () => void;
  resetAllData: () => void;
}

const AppContext = createContext<AppContextType | null>(null);

const STORAGE_KEYS = {
  CURRENT_USER_ID: 'gypsum_pro_active_user_id_v2',
  EMPLOYEES: 'gypsum_pro_employees_v2',
  JOBS: 'gypsum_pro_jobs_v2',
  ASSUMPTIONS: 'gypsum_pro_assumptions_v2',
  PRICING: 'gypsum_pro_pricing_v2'
};

function normalizePhone(raw: string): string {
  return raw.replace(/[\s\-+]/g, '').trim();
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<EmployeeAccount | null>(null);
  const [employees, setEmployees] = useState<EmployeeAccount[]>(INITIAL_EMPLOYEES);
  const [jobs, setJobs] = useState<JobCalculationRecord[]>(INITIAL_JOB_CALCULATIONS);
  const [assumptions, setAssumptions] = useState<CalculationAssumptions>(DEFAULT_ASSUMPTIONS);
  const [pricingConfig, setPricingConfig] = useState<CalculatorPricingConfig>(DEFAULT_PRICING_CONFIG);
  const [isLoadingSession, setIsLoadingSession] = useState<boolean>(true);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);

  const isSupabaseLive = isSupabaseConfigured();

  // Initial load from localStorage + optional Supabase sync
  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      if (typeof window === 'undefined') return;

      let loadedEmployees = INITIAL_EMPLOYEES;
      let loadedJobs = INITIAL_JOB_CALCULATIONS;

      try {
        const savedEmps = localStorage.getItem(STORAGE_KEYS.EMPLOYEES);
        if (savedEmps) {
          loadedEmployees = JSON.parse(savedEmps);
          setEmployees(loadedEmployees);
        }

        const savedJobs = localStorage.getItem(STORAGE_KEYS.JOBS);
        if (savedJobs) {
          loadedJobs = JSON.parse(savedJobs);
          setJobs(loadedJobs);
        }

        const savedAssumptions = localStorage.getItem(STORAGE_KEYS.ASSUMPTIONS);
        if (savedAssumptions) {
          setAssumptions(JSON.parse(savedAssumptions));
        }

        const savedPricing = localStorage.getItem(STORAGE_KEYS.PRICING);
        if (savedPricing) {
          setPricingConfig(JSON.parse(savedPricing));
        }

        // If Supabase is configured, fetch live shared employees, jobs, and settings
        if (isSupabaseLive && supabase) {
          const [empRes, jobsRes, settingsRes] = await Promise.all([
            supabase.from('app_employees').select('*').order('created_at', { ascending: true }),
            supabase.from('job_calculations').select('*').order('created_at', { ascending: false }),
            supabase.from('calculator_settings').select('*').eq('id', 'default').maybeSingle()
          ]);

          if (mounted && empRes.data && empRes.data.length > 0) {
            loadedEmployees = empRes.data.map((row: Record<string, unknown>) => ({
              id: String(row.id),
              fullName: String(row.full_name),
              phone: String(row.phone),
              pin: row.pin ? String(row.pin) : undefined,
              role: (row.role as AppRole) || 'worker',
              isActive: Boolean(row.is_active ?? true),
              createdAt: String(row.created_at || new Date().toISOString())
            }));
            setEmployees(loadedEmployees);
          }

          if (mounted && jobsRes.data && jobsRes.data.length > 0) {
            loadedJobs = jobsRes.data.map((row: Record<string, unknown>) => ({
              id: String(row.id),
              jobName: String(row.job_name),
              workerId: String(row.worker_id),
              workerName: String(row.worker_name),
              workerPhone: String(row.worker_phone),
              input: row.input_json as UnifiedCalculationInput,
              result: row.result_json as UnifiedCalculationResult,
              createdAt: String(row.created_at || new Date().toISOString()),
              updatedAt: String(row.updated_at || new Date().toISOString())
            }));
            setJobs(loadedJobs);
          }

          if (mounted && settingsRes.data) {
            if (settingsRes.data.assumptions_json) {
              setAssumptions(settingsRes.data.assumptions_json as CalculationAssumptions);
            }
            if (settingsRes.data.pricing_json) {
              setPricingConfig(settingsRes.data.pricing_json as CalculatorPricingConfig);
            }
          }
        }

        const activeUserId = localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID);
        if (mounted && activeUserId) {
          const found = loadedEmployees.find((e) => e.id === activeUserId && e.isActive);
          if (found) setCurrentUser(found);
        }
      } catch (err) {
        console.error('Bootstrap error:', err);
      } finally {
        if (mounted) {
          setIsLoadingSession(false);
          setIsInitialized(true);
        }
      }
    }

    bootstrap();
    return () => {
      mounted = false;
    };
  }, [isSupabaseLive]);

  // Persist to localStorage
  useEffect(() => {
    if (!isInitialized || typeof window === 'undefined') return;
    try {
      if (currentUser) {
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, currentUser.id);
      } else {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER_ID);
      }
      localStorage.setItem(STORAGE_KEYS.EMPLOYEES, JSON.stringify(employees));
      localStorage.setItem(STORAGE_KEYS.JOBS, JSON.stringify(jobs));
      localStorage.setItem(STORAGE_KEYS.ASSUMPTIONS, JSON.stringify(assumptions));
      localStorage.setItem(STORAGE_KEYS.PRICING, JSON.stringify(pricingConfig));
    } catch (err) {
      console.error('Storage sync error:', err);
    }
  }, [currentUser, employees, jobs, assumptions, pricingConfig, isInitialized]);

  // Strict privacy filter:
  // Admin & Father see ALL jobs across all employees.
  // Workers ONLY see jobs they calculated themselves!
  const visibleJobs = React.useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin' || currentUser.role === 'father') {
      return jobs;
    }
    return jobs.filter((j) => j.workerId === currentUser.id);
  }, [currentUser, jobs]);

  const loginByPhone = (phone: string, pin?: string) => {
    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone) {
      return { ok: false, error: 'يرجى إدخال رقم التليفون بشكل صحيح' };
    }
    const found = employees.find((e) => normalizePhone(e.phone) === cleanPhone);
    if (!found) {
      return { ok: false, error: 'رقم التليفون غير مسجل بعد. يمكنك تسجيل حساب جديد بالاسم ورقم التليفون.' };
    }
    if (!found.isActive) {
      return { ok: false, error: 'هذا الحساب معطل حالياً، تواصل مع الإدارة (م. أحمد عبد العظيم).' };
    }
    if ((found.role === 'admin' || found.role === 'father') && found.pin) {
      if ((pin || '').trim() !== found.pin) {
        return { ok: false, error: 'رمز الدخول (PIN) غير صحيح لحساب الإدارة / الوالد.' };
      }
    }
    setCurrentUser(found);
    return { ok: true, user: found };
  };

  const registerEmployee = (fullName: string, phone: string, role: AppRole = 'worker', pin?: string) => {
    const cleanName = fullName.trim();
    const cleanPhone = normalizePhone(phone);
    if (!cleanName || cleanName.length < 2) {
      return { ok: false, error: 'يرجى كتابة الاسم ثلاثي أو ثنائي واضح' };
    }
    if (!cleanPhone || cleanPhone.length < 8) {
      return { ok: false, error: 'يرجى إدخال رقم تليفون صحيح (مثال: 010xxxxxxxx)' };
    }
    const exists = employees.find((e) => normalizePhone(e.phone) === cleanPhone);
    if (exists) {
      return { ok: false, error: 'رقم التليفون مسجل بالفعل! يمكنك تسجيل الدخول مباشرة.' };
    }

    const newEmployee: EmployeeAccount = {
      id: `emp-${Date.now()}`,
      fullName: cleanName,
      phone: cleanPhone,
      pin: pin?.trim() || undefined,
      role,
      isActive: true,
      createdAt: new Date().toISOString()
    };

    setEmployees((prev) => [...prev, newEmployee]);
    if (role === 'worker') {
      setCurrentUser(newEmployee);
    }

    if (isSupabaseLive && supabase) {
      supabase.from('app_employees').insert({
        id: newEmployee.id,
        full_name: newEmployee.fullName,
        phone: newEmployee.phone,
        pin: newEmployee.pin || null,
        role: newEmployee.role,
        is_active: true
      }).then(({ error }) => {
        if (error) console.error('Supabase employee insert error:', error);
      });
    }

    return { ok: true, user: newEmployee };
  };

  const quickLoginAs = (employeeId: string) => {
    const found = employees.find((e) => e.id === employeeId);
    if (found && found.isActive) {
      setCurrentUser(found);
    }
  };

  const logout = () => {
    setCurrentUser(null);
  };

  const toggleEmployeeStatus = (employeeId: string) => {
    setEmployees((prev) =>
      prev.map((e) => (e.id === employeeId ? { ...e, isActive: !e.isActive } : e))
    );
  };

  const saveJobCalculation = async (
    input: UnifiedCalculationInput,
    result: UnifiedCalculationResult
  ): Promise<JobCalculationRecord> => {
    if (!currentUser) {
      throw new Error('يجب تسجيل الدخول أولاً لحفظ الشغلانة');
    }

    const now = new Date().toISOString();
    const record: JobCalculationRecord = {
      id: `job-${Date.now()}`,
      jobName: input.jobName.trim(),
      workerId: currentUser.id,
      workerName: currentUser.fullName,
      workerPhone: currentUser.phone,
      input,
      result,
      createdAt: now,
      updatedAt: now
    };

    setJobs((prev) => [record, ...prev]);

    if (isSupabaseLive && supabase) {
      const { error } = await supabase.from('job_calculations').insert({
        id: record.id,
        job_name: record.jobName,
        worker_id: record.workerId,
        worker_name: record.workerName,
        worker_phone: record.workerPhone,
        input_json: record.input,
        result_json: record.result,
        created_at: record.createdAt,
        updated_at: record.updatedAt
      });
      if (error) console.error('Supabase save job error:', error);
    }

    return record;
  };

  const deleteJobCalculation = async (jobId: string) => {
    if (!currentUser) return;
    const target = jobs.find((j) => j.id === jobId);
    if (!target) return;

    // Enforce isolation: workers can only delete their own jobs
    if (currentUser.role === 'worker' && target.workerId !== currentUser.id) {
      return;
    }

    setJobs((prev) => prev.filter((j) => j.id !== jobId));

    if (isSupabaseLive && supabase) {
      const { error } = await supabase.from('job_calculations').delete().eq('id', jobId);
      if (error) console.error('Supabase delete job error:', error);
    }
  };

  const syncSettingsToSupabase = (nextAssumptions: CalculationAssumptions, nextPricing: CalculatorPricingConfig) => {
    if (isSupabaseLive && supabase) {
      supabase.from('calculator_settings').upsert({
        id: 'default',
        assumptions_json: nextAssumptions,
        pricing_json: nextPricing,
        updated_at: new Date().toISOString()
      }).then(({ error }) => {
        if (error) console.error('Supabase settings upsert error:', error);
      });
    }
  };

  const updateAssumptions = (next: CalculationAssumptions) => {
    setAssumptions(next);
    syncSettingsToSupabase(next, pricingConfig);
  };

  const updatePricingConfig = (next: CalculatorPricingConfig) => {
    setPricingConfig(next);
    syncSettingsToSupabase(assumptions, next);
  };

  const resetCalculatorDefaults = () => {
    setAssumptions(DEFAULT_ASSUMPTIONS);
    setPricingConfig(DEFAULT_PRICING_CONFIG);
    syncSettingsToSupabase(DEFAULT_ASSUMPTIONS, DEFAULT_PRICING_CONFIG);
  };

  const resetAllData = () => {
    if (typeof window !== 'undefined') {
      Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
    }
    setEmployees(INITIAL_EMPLOYEES);
    setJobs(INITIAL_JOB_CALCULATIONS);
    setAssumptions(DEFAULT_ASSUMPTIONS);
    setPricingConfig(DEFAULT_PRICING_CONFIG);
    setCurrentUser(null);
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        isLoadingSession,
        isSupabaseLive,
        employees,
        jobs,
        visibleJobs,
        assumptions,
        pricingConfig,
        loginByPhone,
        registerEmployee,
        quickLoginAs,
        logout,
        toggleEmployeeStatus,
        saveJobCalculation,
        deleteJobCalculation,
        updateAssumptions,
        updatePricingConfig,
        resetCalculatorDefaults,
        resetAllData
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppStore = () => {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppStore must be used within AppProvider');
  }
  return ctx;
};
