# خطوات تحديث Learn In Winter Wonderland 2026

1. فك ضغط ملف ZIP المعدّل.
2. ارفع محتويات المجلد إلى مستودع GitHub نفسه، مع استبدال الملفات القديمة وإضافة `worker.js` و`wrangler.jsonc` ومجلد `public`.
3. في Supabase، نفّذ ملف `schema.sql` مرة واحدة من SQL Editor.
4. في Cloudflare Worker افتح Settings ثم Variables and Secrets وأضف الأسرار المشفّرة:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_PASSWORD` (كلمة مرور قوية من 16 محرفاً أو أكثر)
5. احفظ التغييرات وانتظر إعادة النشر التلقائي من GitHub.
6. اختبر `https://YOUR-WORKER.workers.dev/health` ويجب أن تظهر `{"status":"ok"...}`.
7. نفّذ تسجيل اختبار وتأكد من ظهور المشارك في جدول `participants` داخل Supabase.

لا تضع مفتاح الخدمة أو كلمة مرور الإدارة في ملفات الموقع أو في GitHub.
