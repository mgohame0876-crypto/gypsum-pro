'use client';

import React, { useState } from 'react';
import {
  HardHat,
  Phone,
  User,
  Lock,
  LogIn,
  UserPlus,
  ShieldCheck,
  Users,
  Calculator,
  AlertCircle
} from 'lucide-react';
import { useAppStore } from '@/lib/store/appStore';
import { FacebookLink } from '@/components/common/FacebookLink';

export const AuthScreen: React.FC = () => {
  const { employees, loginByPhone, registerEmployee, quickLoginAs, isSupabaseLive } = useAppStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selectedExisting = employees.find(
    (e) => e.phone.replace(/[\s\-+]/g, '') === phone.replace(/[\s\-+]/g, '')
  );
  const needsPin = selectedExisting && (selectedExisting.role === 'admin' || selectedExisting.role === 'father');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'login') {
      const res = loginByPhone(phone, pin);
      if (!res.ok) setError(res.error || 'تعذر تسجيل الدخول');
    } else {
      const res = registerEmployee(fullName, phone, 'worker');
      if (!res.ok) setError(res.error || 'تعذر إنشاء الحساب');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-800">
        {/* Right Branding Panel (RTL) */}
        <div className="lg:col-span-5 bg-gradient-to-b from-slate-900 to-slate-950 text-white p-7 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-orange-600 to-amber-500 flex items-center justify-center shadow-lg shadow-orange-600/30">
                <HardHat className="w-7 h-7 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-black text-2xl font-mono tracking-tight">
                    GYPSUM <span className="text-orange-500">PRO</span>
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-orange-500/20 text-orange-400 border border-orange-500/30 rounded-full">
                    M.Ahmed
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  حاسبة الجبس بورد والإضاءة الحديثة
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-800 text-xs text-slate-300 leading-relaxed">
              <div className="flex items-start gap-2.5">
                <Calculator className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                <span>
                  حساب دقيق للمسطح، <strong>ليد ماجنتيك</strong>، <strong>ليد بروفايل</strong>، و<strong>بيت النور</strong> لكل شغلانة.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Users className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                <span>
                  حساب خاص لكل موظف وصنايعي بالاسم ورقم التليفون لحفظ شغلاناته الخاصة فقط.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  صفحة مشتركة للإدارة والوالد لمتابعة كافة الشغلانات المجمعة لحظياً مع عزل كامل بين الصنايعية.
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-800">
            <FacebookLink variant="compact" className="w-full justify-center" />
            <div className="text-[11px] text-slate-400 text-center">
              {isSupabaseLive ? 'متصل بقاعدة البيانات السحابية المشتركة' : 'جاهز للعمل والربط السحابي (Supabase)'}
            </div>
          </div>
        </div>

        {/* Left Auth Form Panel */}
        <div className="lg:col-span-7 p-7 sm:p-9 space-y-6 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h1 className="text-xl font-black text-slate-900">
                {mode === 'login' ? 'تسجيل دخول الموظفين والإدارة' : 'تسجيل حساب موظف / صنايعي جديد'}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {mode === 'login'
                  ? 'أدخل رقم التليفون المسجل للدخول إلى الحاسبة وشغلاناتك'
                  : 'اكتب اسمك ورقم تليفونك لإنشاء حسابك الخاص والبدء فوراً'}
              </p>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2.5 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                mode === 'login' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>دخول برقم التليفون</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2.5 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                mode === 'register' ? 'bg-orange-600 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>موظف / صنايعي جديد</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {mode === 'register' && (
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">الاسم بالكامل</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="مثال: الأسطى محمد علي"
                    className="w-full pr-10 pl-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-700 mb-1.5">رقم التليفون</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="010XXXXXXXX"
                  className="w-full pr-10 pl-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm font-mono text-left"
                />
              </div>
            </div>

            {mode === 'login' && needsPin && (
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  رمز الدخول السري (PIN) — لحساب {selectedExisting?.fullName}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  <input
                    type="password"
                    required
                    dir="ltr"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="****"
                    className="w-full pr-10 pl-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm font-mono text-left"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 bg-orange-600 hover:bg-orange-500 text-white rounded-xl font-black text-sm shadow-lg shadow-orange-600/20 transition-all"
            >
              {mode === 'login' ? 'دخول للحاسبة' : 'تسجيل ودخول فوري'}
            </button>
          </form>

          {/* Quick Demo Accounts Switcher only in local offline demo mode (hidden in live Supabase production) */}
          {!isSupabaseLive && (
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <span className="block text-[11px] font-bold text-slate-500">
                دخول تجريبي سريع لاختبار الصلاحيات:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {employees.slice(0, 4).map((emp) => (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => quickLoginAs(emp.id)}
                    className={`p-2.5 rounded-xl border text-right transition-all hover:shadow-sm ${
                      emp.role === 'admin'
                        ? 'bg-slate-900 text-white border-slate-800 hover:bg-slate-800'
                        : emp.role === 'father'
                        ? 'bg-orange-50 text-orange-950 border-orange-200 hover:bg-orange-100'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="font-bold truncate">{emp.fullName}</div>
                    <div className="flex items-center justify-between text-[10px] opacity-80 mt-0.5 font-mono">
                      <span>{emp.phone}</span>
                      <span>
                        {emp.role === 'admin'
                          ? 'إدارة (الكل)'
                          : emp.role === 'father'
                          ? 'الوالد (مشترك)'
                          : 'صنايعي (شغله فقط)'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
