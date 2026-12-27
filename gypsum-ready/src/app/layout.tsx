import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '@/lib/store/appStore';

export const metadata: Metadata = {
  title: 'GYPSUM PRO | حاسبة الجبس بورد والليد ماجنتيك والليد بروفايل وبيت النور',
  description: 'حاسبة احترافية لحساب كميات المسطح، الليد ماجنتيك، الليد بروفايل، وبيت النور مع حسابات الموظفين والصفحة المشتركة للإدارة والوالد',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-orange-500 selection:text-white">
        <AppProvider>
          {children}
        </AppProvider>
      </body>
    </html>
  );
}
