# GYPSUM PRO

## التشغيل لأول مرة
1. Supabase ← SQL Editor: ملف `20261228_auth_rls.sql` اتنفذ بالفعل، ماتشغلوش تاني.
2. Authentication ← Sign In / Providers: اقفل **Allow new users to sign up**.
3. Authentication ← Users ← Add user: الإيميل `رقم_الوالد@staff.gypsum-pro.app` وكلمة مرور قوية، وفعّل Auto Confirm.
4. SQL Editor (غيّر الاسم والرقم هنا بس، ومتحفظهمش في الكود):
```sql
insert into public.staff (id, full_name, phone, role)
select id, 'اسم الوالد', split_part(email,'@',1), 'owner' from auth.users where email like 'رقم_الوالد@%';
```

## متغيرات البيئة (Vercel ← Settings ← Environment Variables)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (المفتاح publishable)
- `SUPABASE_SERVICE_ROLE_KEY` (المفتاح السري، للسيرفر فقط)

## النشر
ارفع الملفات على GitHub، وVercel هيعمل Redeploy.

## محليا
`npm install` ثم `npm run dev` بعد إنشاء `.env.local`.
