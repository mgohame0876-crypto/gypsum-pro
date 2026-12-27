'use client';
import React, { useState } from 'react';
import { useAppStore } from '@/lib/store/appStore';
import { JobCalculationRecord } from '@/types';

const box = 'w-full p-2 border border-slate-300 rounded-lg bg-slate-50';
const btn = 'px-3 py-2 rounded-lg bg-slate-900 text-white font-bold';

export const JobControls = ({ job }: { job: JobCalculationRecord }) => {
  const { currentUser, employees, updateJob } = useAppStore();
  const [notes, setNotes] = useState(job.workerNotes);
  return (
    <div className="grid sm:grid-cols-3 gap-2 text-xs">
      <select className={box} value={job.status} onChange={(e) => updateJob(job.id, { status: e.target.value })}>
        <option value="new">جديدة</option><option value="in_progress">جاري التنفيذ</option><option value="done">تم التنفيذ</option>
      </select>
      {currentUser?.role !== 'worker' && (
        <select className={box} value={job.workerId} onChange={(e) => updateJob(job.id, { assigned_to: e.target.value })}>
          {employees.filter((e) => e.isActive).map((e) => <option key={e.id} value={e.id}>مسندة إلى: {e.fullName}</option>)}
        </select>
      )}
      <input className={box} placeholder="ملاحظات التنفيذ" value={notes} onChange={(e) => setNotes(e.target.value)}
        onBlur={() => notes !== job.workerNotes && updateJob(job.id, { worker_notes: notes })} />
    </div>
  );
};

export const StaffPanel = () => {
  const { currentUser, employees, manageStaff } = useAppStore();
  const empty = { fullName: '', phone: '', jobTitle: '', role: 'worker', password: '', isActive: true };
  const [f, setF] = useState(empty);
  const [msg, setMsg] = useState('');
  const isOwner = currentUser?.role === 'owner';
  const allowed = isOwner || !!currentUser?.canManageStaff;
  const run = async (body: Record<string, unknown>) => {
    const error = await manageStaff(body);
    setMsg(error || 'تم الحفظ');
    return !error;
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs no-print">
      <h2 className="text-sm font-black">الموظفين ({employees.length})</h2>
      {allowed && (
        <form className="grid sm:grid-cols-3 gap-2" onSubmit={async (e) => { e.preventDefault(); if (await run({ action: 'create', ...f })) setF(empty); }}>
          <input className={box} required placeholder="الاسم بالكامل" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} />
          <input className={box} required type="tel" placeholder="رقم الهاتف" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          <input className={box} placeholder="نوع الموظف (فني، مساعد...)" value={f.jobTitle} onChange={(e) => setF({ ...f, jobTitle: e.target.value })} />
          <select className={box} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            <option value="worker">صنايعي</option>{isOwner && <option value="admin">إدارة</option>}
          </select>
          <input className={box} required type="password" minLength={8} autoComplete="new-password" placeholder="كلمة مرور مؤقتة (8+)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />نشط</label>
          <button className={btn}>إضافة موظف</button>
        </form>
      )}
      {msg && <p className="font-bold text-orange-700">{msg}</p>}
      <div className="grid sm:grid-cols-2 gap-3">
        {employees.map((emp) => (
          <div key={emp.id} className="border border-slate-200 rounded-xl p-3 space-y-2">
            <div className="font-bold">{emp.fullName} {!emp.isActive && '(متوقف)'}</div>
            <div className="text-slate-500">{emp.phone} · {emp.jobTitle} · {emp.role === 'owner' ? 'الوالد' : emp.role === 'admin' ? 'إدارة' : 'صنايعي'}</div>
            {allowed && emp.role !== 'owner' && (isOwner || emp.role === 'worker') && (
              <div className="flex flex-wrap gap-2">
                <button className={btn} onClick={() => run({ id: emp.id, isActive: !emp.isActive })}>{emp.isActive ? 'تعطيل' : 'تفعيل'}</button>
                <button className={btn} onClick={() => { const password = prompt('كلمة المرور الجديدة (8 حروف على الأقل)'); if (password) run({ id: emp.id, password }); }}>كلمة مرور جديدة</button>
                <button className={btn} onClick={() => { const fullName = prompt('الاسم', emp.fullName); if (fullName) run({ id: emp.id, fullName, jobTitle: prompt('نوع الموظف', emp.jobTitle) ?? emp.jobTitle }); }}>تعديل</button>
                {isOwner && emp.role === 'admin' && <label className="flex items-center gap-1"><input type="checkbox" checked={!!emp.canManageStaff} onChange={(e) => run({ id: emp.id, role: 'admin', canManageStaff: e.target.checked })} />يدير الموظفين</label>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
