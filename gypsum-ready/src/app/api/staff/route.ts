import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { normalizePhone, phoneToEmail } from '@/lib/phone';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return fail('إعدادات السيرفر ناقصة', 500);
  const db = createClient(url, key, { auth: { persistSession: false } });
  const token = req.headers.get('authorization')?.replace('Bearer ', '') || '';
  const { data: auth } = await db.auth.getUser(token);
  if (!auth.user) return fail('سجل الدخول أولاً', 401);
  const { data: me } = await db.from('staff').select('*').eq('id', auth.user.id).single();
  const isOwner = me?.role === 'owner';
  if (!me?.is_active || !(isOwner || (me.role === 'admin' && me.can_manage_staff))) return fail('غير مصرح', 403);

  const b = await req.json().catch(() => ({}));
  const role = b.role === 'admin' ? 'admin' : 'worker';
  if (role === 'admin' && !isOwner) return fail('الوالد فقط يضيف مديرين', 403);
  if (b.password !== undefined && String(b.password).length < 8) return fail('كلمة المرور 8 حروف على الأقل');

  if (b.action === 'create') {
    const phone = normalizePhone(String(b.phone || ''));
    const name = String(b.fullName || '').trim();
    if (!/^01\d{9}$/.test(phone) || name.length < 2 || !b.password) return fail('راجع الاسم والرقم وكلمة المرور');
    const { data, error } = await db.auth.admin.createUser({ email: phoneToEmail(phone), password: b.password, email_confirm: true });
    if (error || !data.user) return fail('تعذر الإنشاء، غالباً الرقم مسجل بالفعل');
    const ins = await db.from('staff').insert({ id: data.user.id, full_name: name, phone, role, job_title: String(b.jobTitle || ''), is_active: b.isActive !== false });
    if (ins.error) { await db.auth.admin.deleteUser(data.user.id); return fail('تعذر حفظ الموظف'); }
    return NextResponse.json({ ok: true });
  }

  const { data: target } = await db.from('staff').select('*').eq('id', b.id).single();
  if (!target) return fail('الموظف غير موجود', 404);
  if (target.role === 'owner' || (!isOwner && target.role !== 'worker')) return fail('غير مصرح بتعديل هذا الحساب', 403);
  if (b.password) {
    const { error } = await db.auth.admin.updateUserById(target.id, { password: b.password });
    if (error) return fail('تعذر تغيير كلمة المرور');
  }
  const patch: Record<string, unknown> = {};
  if (typeof b.isActive === 'boolean') patch.is_active = b.isActive;
  if (typeof b.fullName === 'string' && b.fullName.trim()) patch.full_name = b.fullName.trim();
  if (typeof b.jobTitle === 'string') patch.job_title = b.jobTitle;
  if (isOwner && b.role) patch.role = role;
  if (isOwner && typeof b.canManageStaff === 'boolean') patch.can_manage_staff = b.canManageStaff;
  if (Object.keys(patch).length) {
    const { error } = await db.from('staff').update(patch).eq('id', target.id);
    if (error) return fail('تعذر التعديل');
  }
  return NextResponse.json({ ok: true });
}
