'use client';

import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  FolderKanban,
  Search,
  Printer,
  Trash2,
  ChevronDown,
  ChevronUp,
  Phone,
  UserPlus,
  Users,
  Lock,
  Plus,
  Layers,
  Lightbulb,
  Zap,
  Sparkles,
  CheckCircle2,
  Ban,
  RefreshCw,
  BellRing,
  Calculator,
  FileSpreadsheet
} from 'lucide-react';
import { useAppStore } from '@/lib/store/appStore';
import { formatEGP } from '@/lib/calculations/gypsumCalculator';
import { COMPANY_INFO } from '@/lib/constants';
import { AppRole, JobCalculationRecord } from '@/types';

interface JobsDirectoryViewProps {
  mode: 'my_jobs' | 'shared_hub';
  onGoToCalculator: () => void;
  onOpenInCalculator?: (job: JobCalculationRecord) => void;
}

const cleanPhone = (raw: string) => raw.replace(/[\s\-+]/g, '').trim();

export const JobsDirectoryView: React.FC<JobsDirectoryViewProps> = ({
  mode,
  onGoToCalculator,
  onOpenInCalculator
}) => {
  const {
    currentUser,
    jobs,
    visibleJobs,
    employees,
    isSupabaseLive,
    isSyncing,
    latestIncomingJob,
    clearLatestIncomingJob,
    refreshFromCloud,
    registerEmployee,
    toggleEmployeeStatus,
    deleteJobCalculation
  } = useAppStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWorkerFilter, setSelectedWorkerFilter] = useState<string>('all');
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [printingJob, setPrintingJob] = useState<JobCalculationRecord | null>(null);

  // Add Employee Modal (Admin & Father only)
  const [showAddEmployeeModal, setShowAddEmployeeModal] = useState(false);
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpPhone, setNewEmpPhone] = useState('');
  const [newEmpRole, setNewEmpRole] = useState<AppRole>('worker');
  const [newEmpPin, setNewEmpPin] = useState('');
  const [empError, setEmpError] = useState<string | null>(null);

  // Sync latest jobs when Admin/Father opens shared_hub
  useEffect(() => {
    if (mode === 'shared_hub' && isSupabaseLive) {
      refreshFromCloud();
    }
  }, [mode, isSupabaseLive, refreshFromCloud]);

  // Clean print lifecycle for single-job PDF export
  useEffect(() => {
    if (!printingJob) return;
    const raf = requestAnimationFrame(() => {
      window.print();
    });
    const handleAfterPrint = () => setPrintingJob(null);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [printingJob]);

  if (!currentUser) return null;

  const isExecutive = currentUser.role === 'admin' || currentUser.role === 'father';

  // Hard security guard: workers can NEVER access shared_hub
  if (mode === 'shared_hub' && !isExecutive) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-10 text-center max-w-lg mx-auto space-y-3 shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-black text-slate-900">غير مصرح لك بالوصول لهذه الصفحة</h2>
        <p className="text-xs text-slate-500">
          هذه الصفحة مخصصة للإدارة والوالد فقط. يمكنك استعراض شغلاناتك الخاصة فقط من تبويب &quot;شغلاناتي&quot;.
        </p>
        <button
          onClick={onGoToCalculator}
          className="px-5 py-2.5 bg-orange-600 text-white rounded-xl text-xs font-bold"
        >
          العودة للآلة الحاسبة
        </button>
      </div>
    );
  }

  // Strictly scoped list:
  // - shared_hub (admin/father): ALL jobs across all workers
  // - my_jobs: ONLY jobs created by currentUser
  const myPhone = cleanPhone(currentUser.phone);
  const baseJobs =
    mode === 'shared_hub'
      ? jobs
      : visibleJobs.filter(
          (j) => j.workerId === currentUser.id || (myPhone && cleanPhone(j.workerPhone) === myPhone)
        );

  const filteredJobs = baseJobs.filter((job) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      job.jobName.toLowerCase().includes(q) ||
      job.workerName.toLowerCase().includes(q) ||
      job.workerPhone.includes(q) ||
      (job.input.location || '').toLowerCase().includes(q);

    const matchesWorker =
      mode === 'my_jobs' ||
      selectedWorkerFilter === 'all' ||
      job.workerId === selectedWorkerFilter;

    return matchesQuery && matchesWorker;
  });

  // Aggregate totals across filteredJobs
  const totalFlatM2 = filteredJobs.reduce((s, j) => s + (j.result.flatNetAreaM2 || 0), 0);
  const totalCoveM = filteredJobs.reduce((s, j) => s + (j.result.coveLengthM || 0), 0);
  const totalMagneticM = filteredJobs.reduce((s, j) => s + (j.result.magneticLengthM || 0), 0);
  const totalLedProfileM = filteredJobs.reduce((s, j) => s + (j.result.ledProfileLengthM || 0), 0);
  const totalGrandCostEGP = filteredJobs.reduce((s, j) => s + (j.result.grandTotalCostEGP || 0), 0);

  const handleAddEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    setEmpError(null);
    const res = registerEmployee(newEmpName, newEmpPhone, newEmpRole, newEmpPin || undefined);
    if (!res.ok) {
      setEmpError(res.error || 'تعذر إضافة الموظف');
      return;
    }
    setNewEmpName('');
    setNewEmpPhone('');
    setNewEmpPin('');
    setShowAddEmployeeModal(false);
  };

  const handlePrintSingleJob = (job: JobCalculationRecord) => {
    setPrintingJob(job);
  };

  const handleExportAllExcel = () => {
    if (!isExecutive) return;
    const esc = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows: (string | number)[][] = [
      ['GYPSUM PRO - التقرير المجمع لجميع شغلانات الجبس بورد والإضاءة'],
      ['تاريخ التصدير', new Date().toLocaleDateString('ar-EG')],
      [],
      [
        '#',
        'اسم الشغلانة',
        'الموقع',
        'الفني / الموظف',
        'رقم التليفون',
        'التاريخ',
        'المسطح (م²)',
        'بيت النور (م.ط)',
        'ليد ماجنتيك (م.ط)',
        'ليد بروفايل (م.ط)',
        'تكلفة الخامات (ج.م)',
        'تكلفة المصنعية (ج.م)',
        'الإجمالي (ج.م)'
      ]
    ];

    filteredJobs.forEach((j, idx) => {
      rows.push([
        idx + 1,
        j.jobName,
        j.input.location || '-',
        j.workerName,
        j.workerPhone,
        new Date(j.createdAt).toLocaleDateString('ar-EG'),
        j.result.flatNetAreaM2,
        j.result.coveLengthM,
        j.result.magneticLengthM,
        j.result.ledProfileLengthM,
        j.result.totalMaterialsCostEGP,
        j.result.totalLaborCostEGP,
        j.result.grandTotalCostEGP
      ]);
    });

    rows.push([]);
    rows.push([
      '',
      'الإجمالي المجمع',
      '',
      '',
      '',
      '',
      Number(totalFlatM2.toFixed(2)),
      Number(totalCoveM.toFixed(2)),
      Number(totalMagneticM.toFixed(2)),
      Number(totalLedProfileM.toFixed(2)),
      filteredJobs.reduce((s, j) => s + (j.result.totalMaterialsCostEGP || 0), 0),
      filteredJobs.reduce((s, j) => s + (j.result.totalLaborCostEGP || 0), 0),
      totalGrandCostEGP
    ]);

    const csvContent = '\uFEFF' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gypsum-pro-jobs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div
        className={`p-5 sm:p-6 rounded-2xl text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border no-print ${
          mode === 'shared_hub'
            ? 'bg-gradient-to-l from-slate-900 via-slate-800 to-emerald-950 border-emerald-800/60'
            : 'bg-gradient-to-l from-slate-900 via-slate-800 to-orange-950 border-slate-700/60'
        }`}
      >
        <div>
          <div className="flex items-center gap-2 mb-1">
            {mode === 'shared_hub' ? (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                صفحة مشتركة للإدارة والوالد فقط
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-orange-500/20 text-orange-300 border border-orange-500/30 flex items-center gap-1">
                <Lock className="w-3.5 h-3.5" />
                حساب خاص بك فقط
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-black">
            {mode === 'shared_hub'
              ? 'الصفحة المشتركة — تجميع شغلانات جميع الصنايعية'
              : `شغلاناتي المحفوظة — ${currentUser.fullName}`}
          </h1>
          <p className="text-slate-300 text-xs mt-1">
            {mode === 'shared_hub'
              ? 'متابعة مجمعة لكل الشغلانات المحسوبة من جميع الموظفين والصنايعية (المسطح، الليد ماجنتيك، الليد بروفايل، بيت النور)'
              : 'هذه الصفحة تعرض الشغلانات التي قمت بحسابها وحفظها بنفسك فقط ولا يمكن للآخرين رؤيتها'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'shared_hub' && (
            <>
              <button
                onClick={() => refreshFromCloud()}
                disabled={isSyncing}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded-xl text-xs font-bold flex items-center gap-1.5 border border-emerald-700/50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'جاري التحديث...' : 'تحديث مباشر'}</span>
              </button>

              <button
                onClick={handleExportAllExcel}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 border border-emerald-600"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>تصدير Excel</span>
              </button>

              <button
                onClick={() => setShowAddEmployeeModal(true)}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <UserPlus className="w-4 h-4" />
                <span>إضافة موظف / صنايعي</span>
              </button>
            </>
          )}

          <button
            onClick={() => {
              setPrintingJob(null);
              window.print();
            }}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 border border-slate-700"
          >
            <Printer className="w-4 h-4 text-orange-400" />
            <span>طباعة الكشف</span>
          </button>

          <button
            onClick={onGoToCalculator}
            className="px-3.5 py-2 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>حساب شغلانة جديدة</span>
          </button>
        </div>
      </div>

      {/* Live Incoming Job Notification Banner (Admin & Father) */}
      {mode === 'shared_hub' && latestIncomingJob && (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm no-print">
          <div className="flex items-center gap-3 text-xs text-emerald-950">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <div className="font-black text-sm">
                وصلت شغلانة جديدة الآن: &quot;{latestIncomingJob.jobName}&quot;
              </div>
              <div className="text-emerald-800 mt-0.5">
                من الصنايعي: <strong>{latestIncomingJob.workerName}</strong> ({latestIncomingJob.workerPhone}) • التكلفة التقديرية:{' '}
                <strong className="font-mono">{formatEGP(latestIncomingJob.result.grandTotalCostEGP)}</strong>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={clearLatestIncomingJob}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold shrink-0"
          >
            تم الاطلاع
          </button>
        </div>
      )}

      {/* Aggregated KPI Strip */}
      <div
        className={`grid grid-cols-2 sm:grid-cols-3 ${
          isExecutive ? 'lg:grid-cols-6' : 'lg:grid-cols-5'
        } gap-3 no-print`}
      >
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-bold text-slate-500 block">عدد الشغلانات</span>
          <span className="text-xl font-black font-mono text-slate-900 mt-1 block">
            {filteredJobs.length}
          </span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
            <Layers className="w-3 h-3 text-slate-500" />
            إجمالي المسطح
          </span>
          <span className="text-xl font-black font-mono text-slate-900 mt-1 block">
            {totalFlatM2.toFixed(1)} <span className="text-xs font-sans">م²</span>
          </span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-orange-200 shadow-sm">
          <span className="text-[11px] font-bold text-orange-700 flex items-center gap-1">
            <Lightbulb className="w-3 h-3" />
            بيت النور
          </span>
          <span className="text-xl font-black font-mono text-orange-600 mt-1 block">
            {totalCoveM.toFixed(1)} <span className="text-xs font-sans">م.ط</span>
          </span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-blue-200 shadow-sm">
          <span className="text-[11px] font-bold text-blue-700 flex items-center gap-1">
            <Zap className="w-3 h-3" />
            ليد ماجنتيك
          </span>
          <span className="text-xl font-black font-mono text-blue-600 mt-1 block">
            {totalMagneticM.toFixed(1)} <span className="text-xs font-sans">م.ط</span>
          </span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-amber-200 shadow-sm">
          <span className="text-[11px] font-bold text-amber-700 flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            ليد بروفايل
          </span>
          <span className="text-xl font-black font-mono text-amber-600 mt-1 block">
            {totalLedProfileM.toFixed(1)} <span className="text-xs font-sans">م.ط</span>
          </span>
        </div>

        {isExecutive && (
          <div className="bg-gradient-to-br from-orange-700 via-orange-600 to-amber-500 text-white p-3.5 rounded-xl shadow-md">
            <span className="text-[11px] font-bold text-orange-50 block">إجمالي التكلفة</span>
            <span className="text-lg font-bold tabular-nums mt-1 block">
              {formatEGP(totalGrandCostEGP)}
            </span>
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between no-print">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              mode === 'shared_hub'
                ? 'بحث باسم الشغلانة، اسم الصنايعي، أو رقم التليفون...'
                : 'ابحث باسم الشغلانة...'
            }
            className="w-full pr-9 pl-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>

        {mode === 'shared_hub' && (
          <select
            value={selectedWorkerFilter}
            onChange={(e) => setSelectedWorkerFilter(e.target.value)}
            className="w-full sm:w-64 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl font-bold focus:outline-none"
          >
            <option value="all">كل الموظفين والصنايعية ({jobs.length})</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.fullName} ({emp.phone})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Jobs List */}
      {filteredJobs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3 no-print">
          <FolderKanban className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-700">لا توجد شغلانات مسجلة بعد</h3>
          <p className="text-xs text-slate-500">
            ابدأ من الآلة الحاسبة بكتابة اسم الشغلانة وإدخال المقاسات ثم اضغط &quot;حفظ الشغلانة في السجل&quot;.
          </p>
          <button
            onClick={onGoToCalculator}
            className="px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold"
          >
            فتح الآلة الحاسبة
          </button>
        </div>
      ) : (
        <div className="space-y-3 no-print">
          {filteredJobs.map((job) => {
            const isExpanded = expandedJobId === job.id;
            return (
              <div
                key={job.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
              >
                {/* Row Header */}
                <div
                  onClick={() => setExpandedJobId(isExpanded ? null : job.id)}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/70"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-black text-base text-slate-900">{job.jobName}</h3>
                      {job.input.location && (
                        <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                          {job.input.location}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>
                        الفني/الموظف: <strong className="text-slate-800">{job.workerName}</strong>
                      </span>
                      <span className="font-mono flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {job.workerPhone}
                      </span>
                      <span className="font-mono text-[11px]">
                        {new Date(job.createdAt).toLocaleDateString('ar-EG')}
                      </span>
                    </div>
                  </div>

                  {/* Measurements Pills & Cost */}
                  <div className="flex flex-wrap items-center gap-3 justify-between lg:justify-end border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-bold">
                        مسطح: {job.result.flatNetAreaM2} م²
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 font-bold">
                        بيت نور: {job.result.coveLengthM} م.ط
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold">
                        ماجنتيك: {job.result.magneticLengthM} م.ط
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-bold">
                        ليد بروفايل: {job.result.ledProfileLengthM} م.ط
                      </span>
                    </div>

                    {isExecutive && (
                      <div className="text-left tabular-nums font-mono font-black text-base text-slate-900">
                        {formatEGP(job.result.grandTotalCostEGP)}
                      </div>
                    )}

                    <div className="flex items-center gap-1">
                      {onOpenInCalculator && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenInCalculator(job);
                          }}
                          title={isExecutive ? 'فتح وتعديل في الآلة الحاسبة' : 'فتح في الآلة الحاسبة'}
                          className="p-2 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-blue-50"
                        >
                          <Calculator className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePrintSingleJob(job);
                        }}
                        title="طباعة الشغلانة PDF"
                        className="p-2 text-slate-400 hover:text-orange-600 rounded-lg hover:bg-orange-50"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`هل تريد حذف الشغلانة "${job.jobName}"؟`)) {
                            deleteJobCalculation(job.id);
                          }
                        }}
                        title="حذف الشغلانة"
                        className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Expanded Materials Detail */}
                {isExpanded && (
                  <div className="border-t border-slate-200 p-4 sm:p-5 bg-slate-50/70 space-y-3">
                    {(isExecutive || job.input.notes) && (
                      <div className="flex flex-wrap justify-between items-center text-xs text-slate-600 gap-2">
                        {isExecutive && (
                          <span>
                            تكلفة الخامات:{' '}
                            <strong className="text-slate-900 tabular-nums font-mono">
                              {formatEGP(job.result.totalMaterialsCostEGP)}
                            </strong>{' '}
                            | المصنعيات:{' '}
                            <strong className="text-slate-900 tabular-nums font-mono mr-1">
                              {formatEGP(job.result.totalLaborCostEGP)}
                            </strong>
                          </span>
                        )}
                        {job.input.notes && (
                          <span className="italic text-slate-500">&ldquo;{job.input.notes}&rdquo;</span>
                        )}
                      </div>
                    )}

                    <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
                      <table className="w-full text-right text-xs">
                        <thead>
                          <tr className="bg-slate-900 text-white font-bold">
                            <th className="p-2.5">#</th>
                            <th className="p-2.5">بيان الخامة</th>
                            <th className="p-2.5">طريقة الحساب</th>
                            <th className="p-2.5 text-center">الوحدة</th>
                            <th className="p-2.5 text-center">الكمية المطلوبة</th>
                            {isExecutive && (
                              <>
                                <th className="p-2.5 text-center">السعر</th>
                                <th className="p-2.5 text-left font-mono">الإجمالي</th>
                              </>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {job.result.materials.map((m, idx) => (
                            <tr key={m.itemCode + idx}>
                              <td className="p-2.5 tabular-nums font-mono text-slate-400">{idx + 1}</td>
                              <td className="p-2.5 font-semibold text-slate-800">{m.nameAr}</td>
                              <td className="p-2.5 text-[11px] text-slate-500">{m.formulaExplanation}</td>
                              <td className="p-2.5 text-center text-slate-600 whitespace-nowrap">{m.unit}</td>
                              <td className="p-2.5 text-center font-black tabular-nums font-mono text-orange-600">
                                {m.roundedQuantity}
                              </td>
                              {isExecutive && (
                                <>
                                  <td className="p-2.5 text-center tabular-nums font-mono">{m.unitPriceEGP}</td>
                                  <td className="p-2.5 text-left font-bold tabular-nums font-mono">
                                    {formatEGP(m.totalCostEGP)}
                                  </td>
                                </>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Employees Directory (Admin & Father Only) */}
      {mode === 'shared_hub' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 no-print">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600" />
              قائمة الموظفين والصنايعية المسجلين ({employees.length})
            </h2>
            <button
              onClick={() => setShowAddEmployeeModal(true)}
              className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>إضافة موظف جديد</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {employees.map((emp) => {
              const empJobs = jobs.filter((j) => j.workerId === emp.id);
              const empTotalCost = empJobs.reduce((s, j) => s + j.result.grandTotalCostEGP, 0);
              const empFlatM2 = empJobs.reduce((s, j) => s + j.result.flatNetAreaM2, 0);
              return (
                <div
                  key={emp.id}
                  onClick={() => setSelectedWorkerFilter(selectedWorkerFilter === emp.id ? 'all' : emp.id)}
                  className={`p-3.5 rounded-xl border space-y-2 cursor-pointer transition-all ${
                    selectedWorkerFilter === emp.id
                      ? 'bg-orange-50 border-orange-400 ring-2 ring-orange-200'
                      : emp.isActive
                      ? 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      : 'bg-red-50/50 border-red-200 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900">{emp.fullName}</div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">{emp.phone}</div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        emp.role === 'admin'
                          ? 'bg-slate-900 text-white'
                          : emp.role === 'father'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-orange-100 text-orange-800'
                      }`}
                    >
                      {emp.role === 'admin' ? 'إدارة' : emp.role === 'father' ? 'الوالد' : 'صنايعي'}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-600 flex justify-between font-mono bg-white p-2 rounded-lg border border-slate-200/60">
                    <span>مسطح: {empFlatM2.toFixed(1)} م²</span>
                    <span className="font-bold text-slate-900">{formatEGP(empTotalCost)}</span>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-600">
                      الشغلانات: <strong className="font-mono">{empJobs.length}</strong>
                    </span>
                    {emp.role === 'worker' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleEmployeeStatus(emp.id);
                        }}
                        className={`text-[11px] font-bold flex items-center gap-1 ${
                          emp.isActive ? 'text-red-600 hover:text-red-700' : 'text-emerald-600 hover:text-emerald-700'
                        }`}
                      >
                        {emp.isActive ? (
                          <>
                            <Ban className="w-3 h-3" />
                            <span>إيقاف</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            <span>تفعيل</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Printable Report Section */}
      <div className="print-only bg-white p-6 space-y-5">
        <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4">
          <div>
            <h1 className="text-xl font-black">
              {printingJob
                ? `تفاصيل مقايسة شغلانة: ${printingJob.jobName}`
                : mode === 'shared_hub'
                ? 'التقرير المجمع لجميع شغلانات الصنايعية (الإدارة والوالد)'
                : `كشف شغلانات: ${currentUser.fullName}`}
            </h1>
            <p className="text-xs text-slate-600">
              {COMPANY_INFO.brandFullAr} ({COMPANY_INFO.brandShort})
            </p>
            <p className="text-[10px] text-blue-700 font-mono" dir="ltr">
              {COMPANY_INFO.facebookPageUrl}
            </p>
          </div>
          <div className="text-left text-xs font-mono">
            <p>التاريخ: {new Date().toLocaleDateString('ar-EG')}</p>
            {printingJob && (
              <p>الفني: {printingJob.workerName} ({printingJob.workerPhone})</p>
            )}
          </div>
        </div>

        {printingJob ? (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-2 text-xs text-center border p-3 rounded-xl bg-slate-50">
              <div><strong>المسطح:</strong> {printingJob.result.flatNetAreaM2} م²</div>
              <div><strong>بيت النور:</strong> {printingJob.result.coveLengthM} م.ط</div>
              <div><strong>ليد ماجنتيك:</strong> {printingJob.result.magneticLengthM} م.ط</div>
              <div><strong>ليد بروفايل:</strong> {printingJob.result.ledProfileLengthM} م.ط</div>
            </div>
            <table className="w-full text-right text-xs border border-slate-300">
              <thead>
                <tr className="bg-slate-900 text-white font-bold">
                  <th className="p-2 border">#</th>
                  <th className="p-2 border">الخامة</th>
                  <th className="p-2 border">طريقة الحساب</th>
                  <th className="p-2 border text-center">الوحدة</th>
                  <th className="p-2 border text-center">الكمية</th>
                  {isExecutive && <th className="p-2 border text-left font-mono">الإجمالي</th>}
                </tr>
              </thead>
              <tbody>
                {printingJob.result.materials.map((m, i) => (
                  <tr key={m.itemCode + i}>
                    <td className="p-2 border font-mono">{i + 1}</td>
                    <td className="p-2 border font-bold">{m.nameAr}</td>
                    <td className="p-2 border text-[11px] text-slate-600">{m.formulaExplanation}</td>
                    <td className="p-2 border text-center">{m.unit}</td>
                    <td className="p-2 border text-center font-mono font-bold">{m.roundedQuantity}</td>
                    {isExecutive && (
                      <td className="p-2 border text-left font-mono">{formatEGP(m.totalCostEGP)}</td>
                    )}
                  </tr>
                ))}
              </tbody>
              {isExecutive && (
                <tfoot>
                  <tr className="bg-slate-100 font-black">
                    <td colSpan={5} className="p-2 border">الإجمالي (شامل الخامات والمصنعية)</td>
                    <td className="p-2 border text-left font-mono">{formatEGP(printingJob.result.grandTotalCostEGP)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        ) : (
          <table className="w-full text-right text-xs border border-slate-300">
            <thead>
              <tr className="bg-slate-900 text-white font-bold">
                <th className="p-2 border">#</th>
                <th className="p-2 border">الشغلانة</th>
                <th className="p-2 border">الفني / التليفون</th>
                <th className="p-2 border text-center">المسطح م²</th>
                <th className="p-2 border text-center">بيت نور م.ط</th>
                <th className="p-2 border text-center">ماجنتيك م.ط</th>
                <th className="p-2 border text-center">ليد بروفايل م.ط</th>
                {isExecutive && <th className="p-2 border text-left font-mono">الإجمالي</th>}
              </tr>
            </thead>
            <tbody>
              {filteredJobs.map((j, idx) => (
                <tr key={j.id}>
                  <td className="p-2 border font-mono">{idx + 1}</td>
                  <td className="p-2 border font-bold">{j.jobName}</td>
                  <td className="p-2 border">{j.workerName} ({j.workerPhone})</td>
                  <td className="p-2 border text-center font-mono">{j.result.flatNetAreaM2}</td>
                  <td className="p-2 border text-center font-mono">{j.result.coveLengthM}</td>
                  <td className="p-2 border text-center font-mono">{j.result.magneticLengthM}</td>
                  <td className="p-2 border text-center font-mono">{j.result.ledProfileLengthM}</td>
                  {isExecutive && (
                    <td className="p-2 border text-left font-mono font-bold">
                      {formatEGP(j.result.grandTotalCostEGP)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-black">
                <td colSpan={3} className="p-2 border">الإجمالي المجمع</td>
                <td className="p-2 border text-center font-mono">{totalFlatM2.toFixed(1)}</td>
                <td className="p-2 border text-center font-mono">{totalCoveM.toFixed(1)}</td>
                <td className="p-2 border text-center font-mono">{totalMagneticM.toFixed(1)}</td>
                <td className="p-2 border text-center font-mono">{totalLedProfileM.toFixed(1)}</td>
                {isExecutive && (
                  <td className="p-2 border text-left font-mono">{formatEGP(totalGrandCostEGP)}</td>
                )}
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      {/* Add Employee Modal */}
      {showAddEmployeeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-black text-base text-slate-900">إضافة موظف أو صنايعي جديد</h3>
              <button onClick={() => setShowAddEmployeeModal(false)} className="text-slate-400">✕</button>
            </div>
            <form onSubmit={handleAddEmployee} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">اسم الموظف / الصنايعي</label>
                <input
                  type="text"
                  required
                  value={newEmpName}
                  onChange={(e) => setNewEmpName(e.target.value)}
                  placeholder="مثال: الأسطى كريم أحمد"
                  className="w-full p-2.5 border rounded-xl bg-slate-50"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">رقم التليفون</label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={newEmpPhone}
                  onChange={(e) => setNewEmpPhone(e.target.value)}
                  placeholder="010XXXXXXXX"
                  className="w-full p-2.5 border rounded-xl bg-slate-50 font-mono text-left"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">الصلاحية</label>
                <select
                  value={newEmpRole}
                  onChange={(e) => setNewEmpRole(e.target.value as AppRole)}
                  className="w-full p-2.5 border rounded-xl bg-slate-50 font-bold"
                >
                  <option value="worker">صنايعي / موظف (يرى شغله فقط)</option>
                  <option value="father">حساب مشترك للوالد / شريك (يرى كل الشغل)</option>
                  <option value="admin">مدير نظام (كامل الصلاحيات)</option>
                </select>
              </div>
              {(newEmpRole === 'admin' || newEmpRole === 'father') && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">رمز سري (PIN)</label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={newEmpPin}
                    onChange={(e) => setNewEmpPin(e.target.value)}
                    placeholder="مثال: 1234"
                    className="w-full p-2.5 border rounded-xl bg-slate-50 font-mono text-left"
                  />
                </div>
              )}
              {empError && <p className="text-red-600 font-bold">{empError}</p>}
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowAddEmployeeModal(false)}
                  className="px-4 py-2 border rounded-xl text-slate-600"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-500"
                >
                  حفظ الموظف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
