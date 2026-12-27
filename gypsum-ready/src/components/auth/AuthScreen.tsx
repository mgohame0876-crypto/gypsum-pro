'use client';
import React, { useState } from 'react';
import { Eye, EyeOff, HardHat } from 'lucide-react';
import { useAppStore } from '@/lib/store/appStore';

const field = 'w-full p-3 rounded-xl border border-slate-300 bg-slate-50 text-base focus:outline-none focus:ring-2 focus:ring-orange-500';

export const AuthScreen: React.FC = () => {
  const { login } = useAppStore();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <form className="w-full max-w-sm bg-white rounded-3xl p-7 space-y-4 shadow-2xl"
        onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError((await login(phone, password)) || ''); setBusy(false); }}>
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="w-14 h-14 rounded-2xl bg-orange-600 text-white flex items-center justify-center"><HardHat className="w-8 h-8" /></span>
          <span className="font-black text-2xl" dir="ltr">GYPSUM <span className="text-orange-600">PRO</span></span>
          <h1 className="text-sm font-bold text-slate-600">تسجيل دخول الموظفين والإدارة</h1>
        </div>
        <label className="block text-sm font-bold">رقم الهاتف
          <input className={field} type="tel" dir="ltr" autoComplete="username" required value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        <label className="block text-sm font-bold">كلمة المرور
          <span className="relative block">
            <input className={`${field} pl-12`} type={show ? 'text' : 'password'} dir="ltr" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="absolute left-3 top-3.5 text-slate-500" aria-label={show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} onClick={() => setShow(!show)}>
              {show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </span>
        </label>
        {error && <p role="alert" className="text-sm font-bold text-red-700">{error}</p>}
        <button disabled={busy} className="w-full py-3 rounded-xl bg-orange-600 text-white font-black disabled:opacity-60">{busy ? 'جاري الدخول...' : 'تسجيل الدخول'}</button>
      </form>
    </main>
  );
};
