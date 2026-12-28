'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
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
  isSyncing: boolean;
  lastSyncedAt: string | null;
  latestIncomingJob: JobCalculationRecord | null;
  clearLatestIncomingJob: () => void;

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
  updateJobCalculation: (jobId: string, input: UnifiedCalculationInput, result: UnifiedCalculationResult) => Promise<JobCalculationRecord>;
  deleteJobCalculation: (jobId: string) => Promise<void>;
  refreshFromCloud: () => Promise<void>;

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

const BROADCAST_CHANNEL_NAME = 'gypsum_pro_sync_v2';

function normalizePhone(raw: string): string {
  return raw.replace(/[\s\-+]/g, '').trim();
}

function mapEmployeeRow(row: Record<string, unknown>): EmployeeAccount {
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    phone: String(row.phone),
    pin: row.pin ? String(row.pin) : undefined,
    role: (row.role as AppRole) || 'worker',
    isActive: Boolean(row.is_active ?? true),
    createdAt: String(row.created_at || new Date().toISOString())
  };
}

function mapJobRow(row: Record<string, unknown>): JobCalculationRecord {
  return {
    id: String(row.id),
    jobName: String(row.job_name),
    workerId: String(row.worker_id),
    workerName: String(row.worker_name),
    workerPhone: String(row.worker_phone),
    input: row.input_json as UnifiedCalculationInput,
    result: row.result_json as UnifiedCalculationResult,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString())
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<EmployeeAccount | null>(null);
  const [employees, setEmployees] = useState<EmployeeAccount[]>(INITIAL_EMPLOYEES);
  const isSupabaseLive = isSupabaseConfigured();
  const [jobs, setJobs] = useState<JobCalculationRecord[]>(
    isSupabaseLive ? [] : INITIAL_JOB_CALCULATIONS
  );
  const [assumptions, setAssumptions] = useState<CalculationAssumptions>(DEFAULT_ASSUMPTIONS);
  const [pricingConfig, setPricingConfig] = useState<CalculatorPricingConfig>(DEFAULT_PRICING_CONFIG);
  const [isLoadingSession, setIsLoadingSession] = useState<boolean>(true);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [latestIncomingJob, setLatestIncomingJob] = useState<JobCalculationRecord | null>(null);

  const channelRef = useRef<BroadcastChannel | null>(null);

  const clearLatestIncomingJob = useCallback(() => {
    setLatestIncomingJob(null);
  }, []);

  const broadcastLocalSync = useCallback((type: 'jobs_updated' | 'employees_updated' | 'settings_updated', payload?: unknown) => {
    try {
      channelRef.current?.postMessage({ type, payload, timestamp: Date.now() });
    } catch {
      // BroadcastChannel may be unavailable in restricted browsers
    }
  }, []);

  // Fetch latest employees, jobs, and settings from Supabase
  const refreshFromCloud = useCallback(async () => {
    if (!isSupabaseLive || !supabase) return;
    setIsSyncing(true);
    try {
      const [empRes, jobsRes, settingsRes] = await Promise.all([
        supabase.from('app_employees').select('*').order('created_at', { ascending: true }),
        supabase.from('app_job_calculations').select('*').order('created_at', { ascending: false }),
        supabase.from('calculator_settings').select('*').eq('id', 'default').maybeSingle()
      ]);

      if (empRes.error) {
        console.error('[GYPSUM PRO] Supabase employees fetch error:', {
          code: empRes.error.code,
          message: empRes.error.message,
          details: empRes.error.details,
          hint: empRes.error.hint
        });
      }
      if (jobsRes.error) {
        console.error('[GYPSUM PRO] Supabase jobs fetch error:', {
          code: jobsRes.error.code,
          message: jobsRes.error.message,
          details: jobsRes.error.details,
          hint: jobsRes.error.hint
        });
      }
      if (settingsRes.error) {
        console.error('[GYPSUM PRO] Supabase settings fetch error:', {
          code: settingsRes.error.code,
          message: settingsRes.error.message,
          details: settingsRes.error.details,
          hint: settingsRes.error.hint
        });
      }

      if (empRes.data) {
        if (empRes.data.length === 0) {
          // Auto-seed default accounts if DB is brand new
          await supabase.from('app_employees').upsert(
            INITIAL_EMPLOYEES.map((e) => ({
              id: e.id,
              full_name: e.fullName,
              phone: e.phone,
              pin: e.pin || null,
              role: e.role,
              is_active: e.isActive,
              created_at: e.createdAt
            })),
            { onConflict: 'id' }
          );
          setEmployees(INITIAL_EMPLOYEES);
        } else {
          setEmployees(empRes.data.map((r) => mapEmployeeRow(r as Record<string, unknown>)));
        }
      }

      if (jobsRes.data) {
        setJobs(jobsRes.data.map((r) => mapJobRow(r as Record<string, unknown>)));
      }

      if (settingsRes.data) {
        if (settingsRes.data.assumptions_json) {
          setAssumptions(settingsRes.data.assumptions_json as CalculationAssumptions);
        }
        if (settingsRes.data.pricing_json) {
          setPricingConfig(settingsRes.data.pricing_json as CalculatorPricingConfig);
        }
      }

      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      console.error('Cloud refresh error:', err);
    } finally {
      setIsSyncing(false);
    }
  }, [isSupabaseLive]);

  // Initial bootstrap from localStorage + Supabase
  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      if (typeof window === 'undefined') return;

      let loadedEmployees = INITIAL_EMPLOYEES;

      try {
        const savedEmps = localStorage.getItem(STORAGE_KEYS.EMPLOYEES);
        if (savedEmps) {
          loadedEmployees = JSON.parse(savedEmps);
          setEmployees(loadedEmployees);
        }

        const savedJobs = localStorage.getItem(STORAGE_KEYS.JOBS);
        if (savedJobs) {
          setJobs(JSON.parse(savedJobs));
        }

        const savedAssumptions = localStorage.getItem(STORAGE_KEYS.ASSUMPTIONS);
        if (savedAssumptions) {
          setAssumptions(JSON.parse(savedAssumptions));
        }

        const savedPricing = localStorage.getItem(STORAGE_KEYS.PRICING);
        if (savedPricing) {
          setPricingConfig(JSON.parse(savedPricing));
        }

        if (isSupabaseLive && supabase) {
          await refreshFromCloud();
        }

        const activeUserId = localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID);
        if (mounted && activeUserId) {
          const currentEmps = (() => {
            try {
              const s = localStorage.getItem(STORAGE_KEYS.EMPLOYEES);
              return s ? (JSON.parse(s) as EmployeeAccount[]) : loadedEmployees;
            } catch {
              return loadedEmployees;
            }
          })();
          const found = currentEmps.find((e) => e.id === activeUserId && e.isActive);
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
  }, [isSupabaseLive, refreshFromCloud]);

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

  // Cross-tab sync (BroadcastChannel + storage event) so Worker Tab -> Admin/Father Tab updates instantly
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if ('BroadcastChannel' in window) {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channelRef.current = bc;
      bc.onmessage = (event) => {
        const msg = event.data as { type?: string; payload?: JobCalculationRecord };
        if (msg?.type === 'jobs_updated') {
          const savedJobs = localStorage.getItem(STORAGE_KEYS.JOBS);
          if (savedJobs) {
            setJobs(JSON.parse(savedJobs));
          }
          if (msg.payload) {
            setLatestIncomingJob(msg.payload);
          }
        } else if (msg?.type === 'employees_updated') {
          const savedEmps = localStorage.getItem(STORAGE_KEYS.EMPLOYEES);
          if (savedEmps) setEmployees(JSON.parse(savedEmps));
        } else if (msg?.type === 'settings_updated') {
          const savedAssumptions = localStorage.getItem(STORAGE_KEYS.ASSUMPTIONS);
          const savedPricing = localStorage.getItem(STORAGE_KEYS.PRICING);
          if (savedAssumptions) setAssumptions(JSON.parse(savedAssumptions));
          if (savedPricing) setPricingConfig(JSON.parse(savedPricing));
        }
      };
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.JOBS && e.newValue) {
        const parsed = JSON.parse(e.newValue) as JobCalculationRecord[];
        setJobs(parsed);
        if (parsed[0]) setLatestIncomingJob(parsed[0]);
      } else if (e.key === STORAGE_KEYS.EMPLOYEES && e.newValue) {
        setEmployees(JSON.parse(e.newValue));
      } else if (e.key === STORAGE_KEYS.ASSUMPTIONS && e.newValue) {
        setAssumptions(JSON.parse(e.newValue));
      } else if (e.key === STORAGE_KEYS.PRICING && e.newValue) {
        setPricingConfig(JSON.parse(e.newValue));
      }
    };

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible' && isSupabaseLive) {
        refreshFromCloud();
      }
    };

    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [isSupabaseLive, refreshFromCloud]);

  // Supabase Realtime subscription across devices (Worker Phone -> Admin / Father Screen)
  useEffect(() => {
    if (!isSupabaseLive || !supabase) return;

    const client = supabase;
    const channel = client
      .channel('gypsum_pro_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_job_calculations' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const newJob = mapJobRow(payload.new as Record<string, unknown>);
            setJobs((prev) => {
              if (prev.some((j) => j.id === newJob.id)) return prev;
              return [newJob, ...prev];
            });
            setLatestIncomingJob(newJob);
            setLastSyncedAt(new Date().toISOString());
          } else if (payload.eventType === 'DELETE' && payload.old) {
            const oldId = String((payload.old as Record<string, unknown>).id);
            setJobs((prev) => prev.filter((j) => j.id !== oldId));
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const updated = mapJobRow(payload.new as Record<string, unknown>);
            setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_employees' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const newEmp = mapEmployeeRow(payload.new as Record<string, unknown>);
            setEmployees((prev) => (prev.some((e) => e.id === newEmp.id) ? prev : [...prev, newEmp]));
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const updEmp = mapEmployeeRow(payload.new as Record<string, unknown>);
            setEmployees((prev) => prev.map((e) => (e.id === updEmp.id ? updEmp : e)));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'calculator_settings' },
        (payload) => {
          if (payload.new) {
            const row = payload.new as Record<string, unknown>;
            if (row.assumptions_json) setAssumptions(row.assumptions_json as CalculationAssumptions);
            if (row.pricing_json) setPricingConfig(row.pricing_json as CalculatorPricingConfig);
          }
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [isSupabaseLive]);

  // Strict privacy filter:
  // Admin & Father see ALL jobs across all employees.
  // Workers ONLY see jobs they calculated themselves!
  const visibleJobs = React.useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin' || currentUser.role === 'father') {
      return jobs;
    }
    const myPhone = normalizePhone(currentUser.phone);
    return jobs.filter((j) => j.workerId === currentUser.id || (myPhone && normalizePhone(j.workerPhone) === myPhone));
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

    const nextEmployees = [...employees, newEmployee];
    setEmployees(nextEmployees);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.EMPLOYEES, JSON.stringify(nextEmployees));
    }
    broadcastLocalSync('employees_updated');

    if (role === 'worker') {
      setCurrentUser(newEmployee);
    }

    if (isSupabaseLive && supabase) {
      supabase
        .from('app_employees')
        .upsert(
          {
            id: newEmployee.id,
            full_name: newEmployee.fullName,
            phone: newEmployee.phone,
            pin: newEmployee.pin || null,
            role: newEmployee.role,
            is_active: true
          },
          { onConflict: 'phone' }
        )
        .then(({ error }) => {
          if (error) {
            console.error('[GYPSUM PRO] Supabase employee upsert error:', {
              code: error.code,
              message: error.message,
              details: error.details,
              hint: error.hint,
              phone: newEmployee.phone
            });
          }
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
    let updatedStatus = true;
    const nextEmployees = employees.map((e) => {
      if (e.id === employeeId) {
        updatedStatus = !e.isActive;
        return { ...e, isActive: updatedStatus };
      }
      return e;
    });
    setEmployees(nextEmployees);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.EMPLOYEES, JSON.stringify(nextEmployees));
    }
    broadcastLocalSync('employees_updated');

    if (isSupabaseLive && supabase) {
      supabase
        .from('app_employees')
        .update({ is_active: updatedStatus })
        .eq('id', employeeId)
        .then(({ error }) => {
          if (error) console.error('Supabase toggle status error:', error);
        });
    }
  };

  const saveJobCalculation = async (
    input: UnifiedCalculationInput,
    result: UnifiedCalculationResult
  ): Promise<JobCalculationRecord> => {
    if (!currentUser) {
      throw new Error('يجب تسجيل الدخول أولاً لحفظ الشغلانة');
    }

    const now = new Date().toISOString();
    let resolvedWorkerId = currentUser.id;
    let resolvedWorkerName = currentUser.fullName;
    const resolvedWorkerPhone = normalizePhone(currentUser.phone);

    if (isSupabaseLive && supabase) {
      // 1. Resolve canonical employee row by id first, then by unique phone (avoids 23505 / 23503 FK mismatch)
      let canonicalEmp: { id: string; full_name: string; phone: string } | null = null;

      const byIdRes = await supabase
        .from('app_employees')
        .select('id, full_name, phone')
        .eq('id', currentUser.id)
        .maybeSingle();

      if (byIdRes.error) {
        console.error('[GYPSUM PRO] Employee lookup by id failed:', {
          code: byIdRes.error.code,
          message: byIdRes.error.message,
          details: byIdRes.error.details,
          hint: byIdRes.error.hint,
          workerId: currentUser.id
        });
      } else if (byIdRes.data) {
        canonicalEmp = byIdRes.data as { id: string; full_name: string; phone: string };
      }

      if (!canonicalEmp && resolvedWorkerPhone) {
        const byPhoneRes = await supabase
          .from('app_employees')
          .select('id, full_name, phone')
          .eq('phone', resolvedWorkerPhone)
          .maybeSingle();

        if (byPhoneRes.error) {
          console.error('[GYPSUM PRO] Employee lookup by phone failed:', {
            code: byPhoneRes.error.code,
            message: byPhoneRes.error.message,
            details: byPhoneRes.error.details,
            hint: byPhoneRes.error.hint,
            phone: resolvedWorkerPhone
          });
        } else if (byPhoneRes.data) {
          canonicalEmp = byPhoneRes.data as { id: string; full_name: string; phone: string };
        }
      }

      if (canonicalEmp) {
        resolvedWorkerId = canonicalEmp.id;
        resolvedWorkerName = canonicalEmp.full_name;
        if (canonicalEmp.id !== currentUser.id) {
          setCurrentUser((prev) =>
            prev ? { ...prev, id: canonicalEmp!.id, fullName: canonicalEmp!.full_name } : prev
          );
        }
      } else {
        const { error: empInsertError } = await supabase.from('app_employees').insert({
          id: currentUser.id,
          full_name: currentUser.fullName,
          phone: resolvedWorkerPhone || currentUser.phone,
          pin: currentUser.pin || null,
          role: currentUser.role,
          is_active: currentUser.isActive
        });

        if (empInsertError) {
          console.error('[GYPSUM PRO] Supabase employee ensure insert failed:', {
            code: empInsertError.code,
            message: empInsertError.message,
            details: empInsertError.details,
            hint: empInsertError.hint,
            workerId: currentUser.id,
            phone: resolvedWorkerPhone
          });
          // If another tab just inserted this phone simultaneously (23505), re-fetch once
          if (empInsertError.code === '23505' && resolvedWorkerPhone) {
            const retryRes = await supabase
              .from('app_employees')
              .select('id, full_name, phone')
              .eq('phone', resolvedWorkerPhone)
              .maybeSingle();
            if (retryRes.data) {
              resolvedWorkerId = String(retryRes.data.id);
              resolvedWorkerName = String(retryRes.data.full_name);
            } else {
              throw new Error(
                `تعذر تسجيل بيانات الموظف قبل الحفظ: ${empInsertError.message || 'خطأ في الصلاحية أو الاتصال'}`
              );
            }
          } else {
            throw new Error(
              `تعذر تسجيل بيانات الموظف قبل الحفظ: ${empInsertError.message || 'خطأ في الصلاحية أو الاتصال'}`
            );
          }
        }
      }
    }

    const record: JobCalculationRecord = {
      id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      jobName: input.jobName.trim(),
      workerId: resolvedWorkerId,
      workerName: resolvedWorkerName,
      workerPhone: resolvedWorkerPhone || currentUser.phone,
      input,
      result,
      createdAt: now,
      updatedAt: now
    };

    if (isSupabaseLive && supabase) {
      const payload = {
        id: record.id,
        job_name: record.jobName,
        worker_id: record.workerId,
        worker_name: record.workerName,
        worker_phone: record.workerPhone,
        input_json: record.input,
        result_json: record.result,
        created_at: record.createdAt,
        updated_at: record.updatedAt
      };

      const { error } = await supabase.from('app_job_calculations').insert(payload);

      if (error) {
        console.error('[GYPSUM PRO] Supabase save job failed:', {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint,
          payloadSummary: {
            id: payload.id,
            job_name: payload.job_name,
            worker_id: payload.worker_id,
            worker_phone: payload.worker_phone,
            materialsCount: record.result?.materials?.length ?? 0
          }
        });
        throw new Error(
          `تعذر حفظ الشغلانة في قاعدة البيانات: ${error.message || 'يرجى التحقق من الاتصال بالإنترنت'}`
        );
      }
      setLastSyncedAt(new Date().toISOString());
    }

    // Update local state, localStorage, and cross-tab sync ONLY after cloud save succeeds (or when offline)
    const nextJobs = [record, ...jobs.filter((j) => j.id !== record.id)];
    setJobs(nextJobs);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.JOBS, JSON.stringify(nextJobs));
    }
    broadcastLocalSync('jobs_updated', record);

    return record;
  };

  const updateJobCalculation = async (
    jobId: string,
    input: UnifiedCalculationInput,
    result: UnifiedCalculationResult
  ): Promise<JobCalculationRecord> => {
    if (!currentUser) {
      throw new Error('يجب تسجيل الدخول أولاً لتعديل الشغلانة');
    }

    const existing = jobs.find((j) => j.id === jobId);
    if (existing && currentUser.role === 'worker' && existing.workerId !== currentUser.id) {
      throw new Error('غير مصرح لك بتعديل شغلانة خاصة بموظف آخر');
    }

    const now = new Date().toISOString();
    const cleanJobName = input.jobName.trim();

    if (isSupabaseLive && supabase) {
      const { data, error } = await supabase
        .from('app_job_calculations')
        .update({
          job_name: cleanJobName,
          input_json: input,
          result_json: result,
          updated_at: now
        })
        .eq('id', jobId)
        .select('*')
        .maybeSingle();

      if (error) {
        console.error('[GYPSUM PRO] Supabase update job failed:', {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint,
          jobId,
          jobName: cleanJobName
        });
        throw new Error(
          `تعذر تعديل الشغلانة في قاعدة البيانات: ${error.message || 'يرجى التحقق من الاتصال بالإنترنت'}`
        );
      }

      setLastSyncedAt(now);

      const updatedRecord: JobCalculationRecord = data
        ? mapJobRow(data as Record<string, unknown>)
        : {
            id: jobId,
            jobName: cleanJobName,
            workerId: existing?.workerId || currentUser.id,
            workerName: existing?.workerName || currentUser.fullName,
            workerPhone: existing?.workerPhone || currentUser.phone,
            input,
            result,
            createdAt: existing?.createdAt || now,
            updatedAt: now
          };

      const nextJobs = jobs.some((j) => j.id === jobId)
        ? jobs.map((j) => (j.id === jobId ? updatedRecord : j))
        : [updatedRecord, ...jobs];
      setJobs(nextJobs);
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEYS.JOBS, JSON.stringify(nextJobs));
      }
      broadcastLocalSync('jobs_updated', updatedRecord);
      return updatedRecord;
    }

    const updatedRecord: JobCalculationRecord = {
      id: jobId,
      jobName: cleanJobName,
      workerId: existing?.workerId || currentUser.id,
      workerName: existing?.workerName || currentUser.fullName,
      workerPhone: existing?.workerPhone || currentUser.phone,
      input,
      result,
      createdAt: existing?.createdAt || now,
      updatedAt: now
    };
    const nextJobs = jobs.map((j) => (j.id === jobId ? updatedRecord : j));
    setJobs(nextJobs);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.JOBS, JSON.stringify(nextJobs));
    }
    broadcastLocalSync('jobs_updated', updatedRecord);
    return updatedRecord;
  };

  const deleteJobCalculation = async (jobId: string) => {
    if (!currentUser) return;
    const target = jobs.find((j) => j.id === jobId);
    if (!target) return;

    if (currentUser.role === 'worker' && target.workerId !== currentUser.id) {
      return;
    }

    const nextJobs = jobs.filter((j) => j.id !== jobId);
    setJobs(nextJobs);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.JOBS, JSON.stringify(nextJobs));
    }
    broadcastLocalSync('jobs_updated');

    if (isSupabaseLive && supabase) {
      const { error } = await supabase.from('app_job_calculations').delete().eq('id', jobId);
      if (error) console.error('Supabase delete job error:', error);
    }
  };

  const syncSettingsToSupabase = (nextAssumptions: CalculationAssumptions, nextPricing: CalculatorPricingConfig) => {
    broadcastLocalSync('settings_updated');
    if (isSupabaseLive && supabase) {
      supabase
        .from('calculator_settings')
        .upsert({
          id: 'default',
          assumptions_json: nextAssumptions,
          pricing_json: nextPricing,
          updated_at: new Date().toISOString()
        })
        .then(({ error }) => {
          if (error) console.error('Supabase settings upsert error:', error);
        });
    }
  };

  const updateAssumptions = (next: CalculationAssumptions) => {
    setAssumptions(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.ASSUMPTIONS, JSON.stringify(next));
    }
    syncSettingsToSupabase(next, pricingConfig);
  };

  const updatePricingConfig = (next: CalculatorPricingConfig) => {
    setPricingConfig(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.PRICING, JSON.stringify(next));
    }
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
        isSyncing,
        lastSyncedAt,
        latestIncomingJob,
        clearLatestIncomingJob,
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
        updateJobCalculation,
        deleteJobCalculation,
        refreshFromCloud,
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
