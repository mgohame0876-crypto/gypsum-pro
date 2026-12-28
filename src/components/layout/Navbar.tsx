'use client';

import React from 'react';
import {
  HardHat,
  Calculator,
  FolderKanban,
  ShieldCheck,
  LogOut,
  Phone,
  Database
} from 'lucide-react';
import { useAppStore } from '@/lib/store/appStore';
import { FacebookLink } from '@/components/common/FacebookLink';

export type ActiveViewTab = 'calculator' | 'my_jobs' | 'shared_hub';

interface NavbarProps {
  activeTab: ActiveViewTab;
  setActiveTab: (tab: ActiveViewTab) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab }) => {
  const { currentUser, logout, visibleJobs, jobs, isSupabaseLive, latestIncomingJob } = useAppStore();

  if (!currentUser) return null;

  const isExecutive = currentUser.role === 'admin' || currentUser.role === 'father';

  return (
    <header className="sticky top-0 z-40 bg-slate-900 border-b border-slate-800 text-white shadow-md no-print">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between min-h-[64px] py-2 gap-3">
          {/* Brand Logo */}
          <div
            onClick={() => setActiveTab('calculator')}
            className="flex items-center gap-2.5 cursor-pointer group shrink-0"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-orange-600 to-amber-500 flex items-center justify-center text-white shadow-lg shadow-orange-500/20 group-hover:scale-105 transition-transform shrink-0">
              <HardHat className="w-6 h-6" />
            </div>
            <div className="flex flex-col justify-center">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="font-extrabold text-lg sm:text-xl tracking-tight text-white font-mono leading-tight">
                  GYPSUM <span className="text-orange-500">PRO</span>
                </span>
                <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 text-[11px] font-bold bg-orange-500/20 text-orange-400 border border-orange-500/30 rounded-full whitespace-nowrap leading-none">
                  M.Ahmed
                </span>
              </div>
              <span className="text-[11px] text-slate-400 hidden md:block leading-snug whitespace-nowrap mt-0.5">
                حاسبة المسطح والليد ماجنتيك والليد بروفايل وبيت النور
              </span>
            </div>
          </div>

          {/* Focused Navigation Tabs */}
          <nav className="flex items-center gap-1.5 bg-slate-800/90 p-1 rounded-xl border border-slate-700">
            <button
              onClick={() => setActiveTab('calculator')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'calculator'
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700'
              }`}
            >
              <Calculator className="w-3.5 h-3.5 shrink-0" />
              <span>الآلة الحاسبة</span>
            </button>

            <button
              onClick={() => setActiveTab('my_jobs')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'my_jobs'
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700'
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5 shrink-0" />
              <span>شغلاناتي ({visibleJobs.filter((j) => j.workerId === currentUser.id).length})</span>
            </button>

            {/* Shared Executive View ONLY visible to Admin & Father */}
            {isExecutive && (
              <button
                onClick={() => setActiveTab('shared_hub')}
                className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  activeTab === 'shared_hub'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-emerald-300 hover:text-white hover:bg-slate-700'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>الصفحة المشتركة للوالد ({jobs.length})</span>
                {latestIncomingJob && activeTab !== 'shared_hub' && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                )}
              </button>
            )}
          </nav>

          {/* Right User Info, Facebook & Logout */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] bg-slate-800/80 border border-slate-700 whitespace-nowrap">
              <Database className={`w-3.5 h-3.5 ${isSupabaseLive ? 'text-emerald-400' : 'text-amber-400'}`} />
              <span className="text-slate-300">{isSupabaseLive ? 'سحابة متزامنة' : 'حفظ محلي/سحابي'}</span>
            </div>

            <FacebookLink variant="navbar" />

            <div className="flex items-center gap-2 bg-slate-800 px-2.5 py-1 rounded-xl border border-slate-700">
              <div className="w-7 h-7 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center text-xs font-black shrink-0">
                {currentUser.fullName.charAt(0)}
              </div>
              <div className="hidden sm:flex flex-col text-right leading-tight">
                <span className="text-xs font-bold text-white truncate max-w-[140px]">
                  {currentUser.fullName}
                </span>
                <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                  <Phone className="w-2.5 h-2.5" />
                  {currentUser.phone}
                </span>
              </div>
            </div>

            <button
              onClick={logout}
              title="تسجيل الخروج"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600/15 hover:bg-red-600 text-red-400 hover:text-white border border-red-600/30 text-xs font-bold transition-colors shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">خروج</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
