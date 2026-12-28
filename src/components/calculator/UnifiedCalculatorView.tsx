'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Save,
  Printer,
  Settings2,
  CheckCircle2,
  Zap,
  Sparkles,
  Layers,
  Lightbulb,
  AlertCircle,
  Briefcase,
  RotateCcw,
  Pencil,
  Package,
  Wrench,
  Wallet,
  FileSpreadsheet,
  Check,
  X
} from 'lucide-react';
import {
  calculateUnifiedJob,
  formatEGP
} from '@/lib/calculations/gypsumCalculator';
import {
  CalculationAssumptions,
  CalculatorPricingConfig,
  UnifiedCalculationInput,
  UnifiedCalculationResult
} from '@/types';
import { useAppStore } from '@/lib/store/appStore';
import { COMPANY_INFO } from '@/lib/constants';

interface UnifiedCalculatorViewProps {
  editingJobId?: string | null;
  initialDraft?: UnifiedCalculationInput | null;
  initialResult?: UnifiedCalculationResult | null;
  onClearDraft?: () => void;
  onGoToMyJobs?: () => void;
  onGoToSharedHub?: () => void;
}

const formatNumberOnly = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(Number.isFinite(amount) ? amount : 0);

export const UnifiedCalculatorView: React.FC<UnifiedCalculatorViewProps> = ({
  editingJobId,
  initialDraft,
  initialResult,
  onClearDraft,
  onGoToMyJobs,
  onGoToSharedHub
}) => {
  const {
    currentUser,
    assumptions,
    pricingConfig,
    updateAssumptions,
    updatePricingConfig,
    resetCalculatorDefaults,
    saveJobCalculation,
    updateJobCalculation
  } = useAppStore();

  const isAdminView = currentUser?.role === 'admin' || currentUser?.role === 'father';

  // Track which saved job is currently being edited (Admin/Father)
  const [activeEditingJobId, setActiveEditingJobId] = useState<string | null>(null);

  // Job Info
  const [jobName, setJobName] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // 1. Flat Surface (المسطح)
  const [flatEnabled, setFlatEnabled] = useState<boolean>(true);
  const [areaInputMode, setAreaInputMode] = useState<'dimensions' | 'direct_area'>('dimensions');
  const [length, setLength] = useState<number>(6.0);
  const [width, setWidth] = useState<number>(4.5);
  const [directAreaM2, setDirectAreaM2] = useState<number>(27);
  const [deductionsAreaM2, setDeductionsAreaM2] = useState<number>(0);
  const [layersCount, setLayersCount] = useState<number>(1);
  const [boardType, setBoardType] = useState<'regular_white' | 'moisture_green' | 'fire_red'>('regular_white');

  // 2. Cove Light (بيت النور)
  const [coveEnabled, setCoveEnabled] = useState<boolean>(true);
  const [coveLengthM, setCoveLengthM] = useState<number>(21);
  const [coveDropCm, setCoveDropCm] = useState<number>(20);
  const [coveFasciaCm, setCoveFasciaCm] = useState<number>(15);

  // 3. Magnetic Track (ليد ماجنتيك)
  const [magneticEnabled, setMagneticEnabled] = useState<boolean>(true);
  const [magneticLengthM, setMagneticLengthM] = useState<number>(12);
  const [magneticMountType, setMagneticMountType] = useState<'recessed' | 'surface' | 'suspended'>('recessed');
  const [magneticCornersCount, setMagneticCornersCount] = useState<number>(2);

  // 4. LED Profile (ليد بروفايل)
  const [ledProfileEnabled, setLedProfileEnabled] = useState<boolean>(true);
  const [ledProfileLengthM, setLedProfileLengthM] = useState<number>(16);
  const [ledProfileType, setLedProfileType] = useState<'recessed_gypsum' | 'corner_45' | 'surface_slim' | 'wide'>('recessed_gypsum');

  // UI Helpers
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [draftAssumptions, setDraftAssumptions] = useState<CalculationAssumptions>(assumptions);
  const [draftPricing, setDraftPricing] = useState<CalculatorPricingConfig>(pricingConfig);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Admin-only inline editing states
  const [inlineEditMode, setInlineEditMode] = useState<boolean>(false);
  const [materialOverrides, setMaterialOverrides] = useState<
    Record<string, { qty?: number; price?: number }>
  >({});
  const [customLaborOverride, setCustomLaborOverride] = useState<number | null>(null);
  const [editingLaborCard, setEditingLaborCard] = useState<boolean>(false);
  const [laborDraftValue, setLaborDraftValue] = useState<string>('');

  // Load saved job draft into calculator when requested from Jobs Directory
  useEffect(() => {
    if (!initialDraft) return;
    setJobName(initialDraft.jobName || '');
    setLocation(initialDraft.location || '');
    setNotes(initialDraft.notes || '');
    setFlatEnabled(initialDraft.flatEnabled);
    setAreaInputMode(initialDraft.areaInputMode);
    setLength(initialDraft.length);
    setWidth(initialDraft.width);
    setDirectAreaM2(initialDraft.directAreaM2);
    setDeductionsAreaM2(initialDraft.deductionsAreaM2);
    setLayersCount(initialDraft.layersCount);
    setBoardType(initialDraft.boardType);
    setCoveEnabled(initialDraft.coveEnabled);
    setCoveLengthM(initialDraft.coveLengthM);
    setCoveDropCm(initialDraft.coveDropCm);
    setCoveFasciaCm(initialDraft.coveFasciaCm);
    setMagneticEnabled(initialDraft.magneticEnabled);
    setMagneticLengthM(initialDraft.magneticLengthM);
    setMagneticMountType(initialDraft.magneticMountType);
    setMagneticCornersCount(initialDraft.magneticCornersCount);
    setLedProfileEnabled(initialDraft.ledProfileEnabled);
    setLedProfileLengthM(initialDraft.ledProfileLengthM);
    setLedProfileType(initialDraft.ledProfileType);
    setActiveEditingJobId(editingJobId || null);

    // Preserve previous admin overrides if loading an existing edited job
    if (isAdminView && initialResult) {
      const freshBase = calculateUnifiedJob({
        ...initialDraft,
        customAssumptions: initialDraft.customAssumptions || assumptions,
        customPricing: initialDraft.customPricing || pricingConfig
      });
      const nextOverrides: Record<string, { qty?: number; price?: number }> = {};
      initialResult.materials.forEach((m, idx) => {
        const key = `${m.itemCode}-${idx}`;
        const baseMatch = freshBase.materials[idx];
        const qtyChanged = baseMatch && m.roundedQuantity !== baseMatch.roundedQuantity;
        const priceChanged = baseMatch && m.unitPriceEGP !== baseMatch.unitPriceEGP;
        if (qtyChanged || priceChanged) {
          nextOverrides[key] = {
            ...(qtyChanged ? { qty: m.roundedQuantity } : {}),
            ...(priceChanged ? { price: m.unitPriceEGP } : {})
          };
        }
      });
      setMaterialOverrides(nextOverrides);
      if (initialResult.totalLaborCostEGP !== freshBase.totalLaborCostEGP) {
        setCustomLaborOverride(initialResult.totalLaborCostEGP);
      } else {
        setCustomLaborOverride(null);
      }
    } else {
      setMaterialOverrides({});
      setCustomLaborOverride(null);
    }

    setInlineEditMode(false);
    setEditingLaborCard(false);
    onClearDraft?.();
  }, [initialDraft, initialResult, editingJobId, isAdminView, assumptions, pricingConfig, onClearDraft]);

  const clearOverrides = () => {
    setMaterialOverrides({});
    setCustomLaborOverride(null);
    setEditingLaborCard(false);
  };

  const handleResetInputs = () => {
    setActiveEditingJobId(null);
    setJobName('');
    setLocation('');
    setNotes('');
    setLength(6.0);
    setWidth(4.5);
    setDirectAreaM2(27);
    setDeductionsAreaM2(0);
    setCoveLengthM(21);
    setMagneticLengthM(12);
    setLedProfileLengthM(16);
    setInlineEditMode(false);
    clearOverrides();
    setSaveError(null);
    setSaveSuccess(null);
  };

  const calculationInput: UnifiedCalculationInput = {
    jobName: jobName || 'شغلانة جديدة',
    location,
    notes,
    flatEnabled,
    areaInputMode,
    length: Math.max(0, Number(length) || 0),
    width: Math.max(0, Number(width) || 0),
    directAreaM2: Math.max(0, Number(directAreaM2) || 0),
    deductionsAreaM2: Math.max(0, Number(deductionsAreaM2) || 0),
    layersCount: Math.max(1, Number(layersCount) || 1),
    boardType,
    coveEnabled,
    coveLengthM: Math.max(0, Number(coveLengthM) || 0),
    coveDropCm: Math.max(5, Number(coveDropCm) || 20),
    coveFasciaCm: Math.max(5, Number(coveFasciaCm) || 15),
    magneticEnabled,
    magneticLengthM: Math.max(0, Number(magneticLengthM) || 0),
    magneticMountType,
    magneticCornersCount: Math.max(0, Number(magneticCornersCount) || 0),
    ledProfileEnabled,
    ledProfileLengthM: Math.max(0, Number(ledProfileLengthM) || 0),
    ledProfileType,
    customAssumptions: assumptions,
    customPricing: pricingConfig
  };

  const baseResult = calculateUnifiedJob(calculationInput);

  // Apply admin inline overrides to compute live effectiveResult
  const result = useMemo<UnifiedCalculationResult>(() => {
    if (!isAdminView) return baseResult;
    const hasMatOverrides = Object.keys(materialOverrides).length > 0;
    const hasLaborOverride = customLaborOverride !== null;
    if (!hasMatOverrides && !hasLaborOverride) return baseResult;

    const updatedMaterials = baseResult.materials.map((mat, idx) => {
      const key = `${mat.itemCode}-${idx}`;
      const ov = materialOverrides[key];
      if (!ov) return mat;
      const nextQty = ov.qty !== undefined ? Math.max(0, Number(ov.qty) || 0) : mat.roundedQuantity;
      const nextPrice = ov.price !== undefined ? Math.max(0, Number(ov.price) || 0) : mat.unitPriceEGP;
      return {
        ...mat,
        roundedQuantity: nextQty,
        unitPriceEGP: nextPrice,
        totalCostEGP: Math.round(nextQty * nextPrice)
      };
    });

    const totalMaterialsCostEGP = updatedMaterials.reduce((sum, m) => sum + m.totalCostEGP, 0);
    const totalLaborCostEGP =
      customLaborOverride !== null ? Math.max(0, Math.round(customLaborOverride)) : baseResult.totalLaborCostEGP;

    return {
      ...baseResult,
      materials: updatedMaterials,
      totalMaterialsCostEGP,
      totalLaborCostEGP,
      grandTotalCostEGP: totalMaterialsCostEGP + totalLaborCostEGP
    };
  }, [baseResult, isAdminView, materialOverrides, customLaborOverride]);

  const hasAnyOverride =
    isAdminView && (Object.keys(materialOverrides).length > 0 || customLaborOverride !== null);

  const handleToggleInlineEdit = () => {
    setInlineEditMode((prev) => !prev);
  };

  const handleExportExcel = () => {
    if (!isAdminView) return;
    const escapeCsv = (val: string | number) => {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };
    const sectionLabel = (sec: 'flat' | 'cove' | 'magnetic' | 'led_profile') =>
      sec === 'flat'
        ? 'المسطح'
        : sec === 'cove'
        ? 'بيت النور'
        : sec === 'magnetic'
        ? 'ليد ماجنتيك'
        : 'ليد بروفايل';

    const rows: (string | number)[][] = [
      ['GYPSUM PRO - كشف مقايسة شغلانة جبس بورد وإضاءة'],
      ['اسم الشغلانة', jobName || 'شغلانة عامة'],
      ['الموقع / العنوان', location || '-'],
      ['الموظف / المسؤول', `${currentUser?.fullName || ''} (${currentUser?.phone || ''})`],
      ['التاريخ', new Date().toLocaleDateString('ar-EG')],
      [],
      ['ملخص المقاسات'],
      ['المسطح (م²)', result.flatNetAreaM2],
      ['بيت النور (م.ط)', result.coveLengthM],
      ['ليد ماجنتيك (م.ط)', result.magneticLengthM],
      ['ليد بروفايل (م.ط)', result.ledProfileLengthM],
      [],
      ['#', 'البند / القسم', 'بيان الخامة', 'طريقة الحساب', 'الوحدة', 'الكمية المطلوبة', 'السعر (ج.م)', 'الإجمالي (ج.م)']
    ];

    result.materials.forEach((mat, idx) => {
      rows.push([
        idx + 1,
        sectionLabel(mat.section),
        mat.nameAr,
        mat.formulaExplanation,
        mat.unit,
        mat.roundedQuantity,
        mat.unitPriceEGP,
        mat.totalCostEGP
      ]);
    });

    rows.push([]);
    rows.push(['', '', '', '', '', '', 'تكلفة الخامات (ج.م)', result.totalMaterialsCostEGP]);
    rows.push(['', '', '', '', '', '', 'تكلفة المصنعية (ج.م)', result.totalLaborCostEGP]);
    rows.push(['', '', '', '', '', '', 'إجمالي التكلفة (ج.م)', result.grandTotalCostEGP]);

    const csvContent = '\uFEFF' + rows.map((r) => r.map(escapeCsv).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = (jobName || 'gypsum-job').trim().replace(/[^\u0600-\u06FFa-zA-Z0-9_-]/g, '_');
    link.href = url;
    link.download = `${safeName}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveJob = async () => {
    setSaveError(null);
    setSaveSuccess(null);

    if (!jobName.trim()) {
      setSaveError('من فضلك اكتب اسم الشغلانة أولاً قبل الحفظ');
      return;
    }

    if (result.materials.length === 0) {
      setSaveError('يرجى إدخال مقاسات لأي بند واحد على الأقل (المسطح أو بيت النور أو الليد)');
      return;
    }

    setIsSaving(true);
    try {
      const cleanInput = { ...calculationInput, jobName: jobName.trim() };
      if (isAdminView && activeEditingJobId) {
        const updated = await updateJobCalculation(activeEditingJobId, cleanInput, result);
        setSaveSuccess(`تم تحديث وحفظ حسابات الشغلانة "${updated.jobName}" بنجاح`);
      } else {
        const saved = await saveJobCalculation(cleanInput, result);
        setSaveSuccess(
          isAdminView
            ? `تم حفظ الشغلانة "${saved.jobName}" في السجل بنجاح`
            : `تم حفظ الشغلانة "${saved.jobName}" وإرسالها للإدارة بنجاح`
        );
        setJobName('');
        setLocation('');
        setNotes('');
        clearOverrides();
      }
      setTimeout(() => setSaveSuccess(null), 8000);
    } catch (err) {
      console.error('[GYPSUM PRO] UnifiedCalculatorView save error:', err);
      setSaveError(
        err instanceof Error
          ? err.message
          : 'حدث خطأ غير متوقع أثناء الحفظ، راجع Console للتفاصيل'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const sectionBadge = (sec: 'flat' | 'cove' | 'magnetic' | 'led_profile') => {
    switch (sec) {
      case 'flat':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">المسطح</span>;
      case 'cove':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-800">بيت النور</span>;
      case 'magnetic':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">ليد ماجنتيك</span>;
      case 'led_profile':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">ليد بروفايل</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-l from-slate-900 via-slate-800 to-orange-950 p-5 sm:p-6 rounded-2xl text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border border-slate-700/60 no-print">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 rounded-lg bg-orange-500/20 text-orange-400 border border-orange-500/30">
              <Calculator className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black">
              حاسبة الجبس بورد والإضاءة المتكاملة
            </h1>
          </div>
          <p className="text-slate-300 text-xs">
            {isAdminView
              ? 'اكتب اسم الشغلانة وأدخل مقاسات المسطح + ليد ماجنتيك + ليد بروفايل + بيت النور واحسب الخامات والتكلفة فوراً'
              : 'اكتب اسم الشغلانة وأدخل مقاسات المسطح + ليد ماجنتيك + ليد بروفايل + بيت النور لحساب الكميات المطلوبة فوراً'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdminView && (
            <>
              <button
                type="button"
                onClick={handleToggleInlineEdit}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  inlineEditMode
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                    : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-slate-700'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{inlineEditMode ? 'إنهاء التعديل الفوري' : 'تعديل فوري'}</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold border border-emerald-600 transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>تصدير Excel</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDraftAssumptions(assumptions);
                  setDraftPricing(pricingConfig);
                  setShowSettingsModal(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition-colors"
              >
                <Settings2 className="w-4 h-4 text-orange-400" />
                <span>تعديل الأسعار الافتراضية</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة PDF</span>
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT/RIGHT INPUTS COLUMN (5 cols) */}
        <div className="lg:col-span-5 space-y-4 no-print">
          {/* Step 1: Job Name (اسم الشغلانة) */}
          <div className="bg-white rounded-2xl p-5 border-2 border-orange-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-orange-600" />
                1. بيانات الشغلانة
              </h2>
              <button
                type="button"
                onClick={handleResetInputs}
                className="text-[11px] font-bold text-slate-500 hover:text-orange-600 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>تصفير الحقول</span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                اسم الشغلانة <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={jobName}
                onChange={(e) => {
                  setJobName(e.target.value);
                  setSaveError(null);
                }}
                placeholder="مثال: شقة أ. محمد التجمع / فيلا الزقازيق..."
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-none font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">العنوان / الموقع (اختياري)</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="الزقازيق / التجمع..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">ملاحظات الشغلانة</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="تفاصيل إضافية..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Step 2: Flat Surface (المسطح) */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer font-black text-sm text-slate-900">
                <input
                  type="checkbox"
                  checked={flatEnabled}
                  onChange={(e) => setFlatEnabled(e.target.checked)}
                  className="w-4 h-4 accent-orange-600 rounded"
                />
                <Layers className="w-4 h-4 text-slate-700" />
                <span>2. مقاسات المسطح (الجبس بورد)</span>
              </label>

              {flatEnabled && (
                <div className="flex bg-slate-100 p-0.5 rounded-lg text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setAreaInputMode('dimensions')}
                    className={`px-2.5 py-1 rounded-md ${
                      areaInputMode === 'dimensions' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    طول × عرض
                  </button>
                  <button
                    type="button"
                    onClick={() => setAreaInputMode('direct_area')}
                    className={`px-2.5 py-1 rounded-md ${
                      areaInputMode === 'direct_area' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    مساحة م² مباشرة
                  </button>
                </div>
              )}
            </div>

            {flatEnabled && (
              <div className="space-y-3 pt-1 text-xs">
                {areaInputMode === 'dimensions' ? (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">الطول (م)</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={length}
                        onChange={(e) => setLength(parseFloat(e.target.value) || 0)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-center font-bold font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">العرض (م)</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={width}
                        onChange={(e) => setWidth(parseFloat(e.target.value) || 0)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-center font-bold font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">مخاصمات (م²)</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={deductionsAreaM2}
                        onChange={(e) => setDeductionsAreaM2(parseFloat(e.target.value) || 0)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-center font-mono"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">إجمالي المسطح (م²)</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={directAreaM2}
                        onChange={(e) => setDirectAreaM2(parseFloat(e.target.value) || 0)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-center font-black font-mono text-orange-600"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">مخاصمات (م²)</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={deductionsAreaM2}
                        onChange={(e) => setDeductionsAreaM2(parseFloat(e.target.value) || 0)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-center font-mono"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">نوع ألواح الجبس</label>
                    <select
                      value={boardType}
                      onChange={(e) => setBoardType(e.target.value as 'regular_white' | 'moisture_green' | 'fire_red')}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                    >
                      <option value="regular_white">أبيض عادي</option>
                      <option value="moisture_green">أخضر مقاوم للرطوبة</option>
                      <option value="fire_red">أحمر مقاوم للحريق</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">عدد الطبقات</label>
                    <select
                      value={layersCount}
                      onChange={(e) => setLayersCount(Number(e.target.value) || 1)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                    >
                      <option value={1}>طبقة واحدة</option>
                      <option value={2}>طبقتين</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Step 3: Cove Light (بيت النور) */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 cursor-pointer font-black text-sm text-slate-900">
                <input
                  type="checkbox"
                  checked={coveEnabled}
                  onChange={(e) => setCoveEnabled(e.target.checked)}
                  className="w-4 h-4 accent-orange-600 rounded"
                />
                <Lightbulb className="w-4 h-4 text-orange-600" />
                <span>3. بيت النور (Cove Light)</span>
              </label>

              {coveEnabled && flatEnabled && result.flatPerimeterM > 0 && (
                <button
                  type="button"
                  onClick={() => setCoveLengthM(result.flatPerimeterM)}
                  className="text-[10px] font-bold px-2 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition-colors"
                >
                  استخدم محيط المسطح ({result.flatPerimeterM}م)
                </button>
              )}
            </div>

            {coveEnabled && (
              <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">الطول (م.ط)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={coveLengthM}
                    onChange={(e) => setCoveLengthM(parseFloat(e.target.value) || 0)}
                    className="w-full p-2 bg-orange-50/70 border border-orange-300 rounded-lg text-center font-black font-mono text-orange-700"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">السقوط (سم)</label>
                  <input
                    type="number"
                    min="5"
                    value={coveDropCm}
                    onChange={(e) => setCoveDropCm(parseFloat(e.target.value) || 20)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-center font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">الشفة (سم)</label>
                  <input
                    type="number"
                    min="5"
                    value={coveFasciaCm}
                    onChange={(e) => setCoveFasciaCm(parseFloat(e.target.value) || 15)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-center font-mono"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Step 4: Magnetic Track LED (ليد ماجنتيك) */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
            <label className="flex items-center gap-2 cursor-pointer font-black text-sm text-slate-900">
              <input
                type="checkbox"
                checked={magneticEnabled}
                onChange={(e) => setMagneticEnabled(e.target.checked)}
                className="w-4 h-4 accent-blue-600 rounded"
              />
              <Zap className="w-4 h-4 text-blue-600" />
              <span>4. ليد ماجنتيك (Magnetic Track)</span>
            </label>

            {magneticEnabled && (
              <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">الطول (م.ط)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={magneticLengthM}
                    onChange={(e) => setMagneticLengthM(parseFloat(e.target.value) || 0)}
                    className="w-full p-2 bg-blue-50/70 border border-blue-300 rounded-lg text-center font-black font-mono text-blue-700"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">نوع التركيب</label>
                  <select
                    value={magneticMountType}
                    onChange={(e) => setMagneticMountType(e.target.value as 'recessed' | 'surface' | 'suspended')}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                  >
                    <option value="recessed">غاطس في الجبس</option>
                    <option value="surface">ظاهر</option>
                    <option value="suspended">معلق</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">عدد الزوايا (L)</label>
                  <input
                    type="number"
                    min="0"
                    value={magneticCornersCount}
                    onChange={(e) => setMagneticCornersCount(parseInt(e.target.value) || 0)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-center font-mono font-bold"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Step 5: LED Profile (ليد بروفايل) */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
            <label className="flex items-center gap-2 cursor-pointer font-black text-sm text-slate-900">
              <input
                type="checkbox"
                checked={ledProfileEnabled}
                onChange={(e) => setLedProfileEnabled(e.target.checked)}
                className="w-4 h-4 accent-amber-600 rounded"
              />
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>5. ليد بروفايل (LED Profile)</span>
            </label>

            {ledProfileEnabled && (
              <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">الطول (م.ط)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={ledProfileLengthM}
                    onChange={(e) => setLedProfileLengthM(parseFloat(e.target.value) || 0)}
                    className="w-full p-2 bg-amber-50/70 border border-amber-300 rounded-lg text-center font-black font-mono text-amber-700"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">نوع البروفايل</label>
                  <select
                    value={ledProfileType}
                    onChange={(e) =>
                      setLedProfileType(e.target.value as 'recessed_gypsum' | 'corner_45' | 'surface_slim' | 'wide')
                    }
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                  >
                    <option value="recessed_gypsum">غاطس في الجبس بورد</option>
                    <option value="corner_45">زاوية 45 درجة</option>
                    <option value="surface_slim">ظاهر سليم</option>
                    <option value="wide">عريض إنارة رئيسية</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Save Action Box */}
          <div className="bg-slate-900 text-white p-4 rounded-2xl space-y-3 shadow-md">
            {isAdminView && activeEditingJobId && (
              <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-bold">
                <span>وضع تعديل شغلانة محفوظة</span>
                <button
                  type="button"
                  onClick={handleResetInputs}
                  className="text-white underline hover:text-amber-200"
                >
                  شغلانة جديدة
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveJob}
              className="w-full py-3 bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-white rounded-xl font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-600/25 transition-all"
            >
              <Save className="w-4 h-4" />
              <span>
                {isSaving
                  ? 'جاري الحفظ...'
                  : isAdminView
                  ? 'حفظ وتعديل الحسابات'
                  : 'حفظ الشغلانة'}
              </span>
            </button>

            {isAdminView && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleToggleInlineEdit}
                  className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-colors ${
                    inlineEditMode
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-slate-700'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{inlineEditMode ? 'إنهاء التعديل' : 'تعديل فوري'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-600 transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>تصدير Excel</span>
                </button>
              </div>
            )}

            {saveError && (
              <div className="p-2.5 rounded-xl bg-red-500/20 border border-red-400/40 text-red-200 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{saveError}</span>
              </div>
            )}

            {saveSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>{saveSuccess}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {onGoToMyJobs && (
                    <button
                      type="button"
                      onClick={onGoToMyJobs}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px]"
                    >
                      عرض في شغلاناتي
                    </button>
                  )}
                  {isAdminView && onGoToSharedHub && (
                    <button
                      type="button"
                      onClick={onGoToSharedHub}
                      className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-[11px]"
                    >
                      عرض في صفحة الإدارة والوالد
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RESULTS COLUMN (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Printable A4 Header */}
          <div className="print-only border-b-2 border-slate-900 pb-4 mb-4">
            <div className="flex justify-between items-start">
              <div>
                <h1 className="text-xl font-black">
                  {isAdminView
                    ? 'كشف حساب ومقايسة شغلانة جبس بورد وإضاءة'
                    : 'كشف مقاسات وكميات شغلانة جبس بورد وإضاءة'}
                </h1>
                <p className="text-xs text-slate-600">
                  {COMPANY_INFO.brandFullAr} ({COMPANY_INFO.brandShort})
                </p>
                <p className="text-[10px] text-blue-700 font-mono" dir="ltr">
                  {COMPANY_INFO.facebookPageUrl}
                </p>
              </div>
              <div className="text-left text-xs font-mono">
                <p><strong>الشغلانة:</strong> {jobName || 'شغلانة عامة'}</p>
                <p><strong>الفني / المسؤول:</strong> {currentUser?.fullName} ({currentUser?.phone})</p>
                <p><strong>التاريخ:</strong> {new Date().toLocaleDateString('ar-EG')}</p>
              </div>
            </div>
          </div>

          {/* 4 Measurement Summary Cards (Visible to Both Worker & Admin) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 block">مقاسات المسطح</span>
              <span className="text-xl font-black text-slate-900 tabular-nums mt-1 block">
                {result.flatNetAreaM2} <span className="text-xs font-semibold text-slate-500">م²</span>
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-orange-200 shadow-sm">
              <span className="text-[11px] font-bold text-orange-700 block">طول بيت النور</span>
              <span className="text-xl font-black text-orange-600 tabular-nums mt-1 block">
                {result.coveLengthM} <span className="text-xs font-semibold text-orange-500">م.ط</span>
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-blue-200 shadow-sm">
              <span className="text-[11px] font-bold text-blue-700 block">ليد ماجنتيك</span>
              <span className="text-xl font-black text-blue-600 tabular-nums mt-1 block">
                {result.magneticLengthM} <span className="text-xs font-semibold text-blue-500">م.ط</span>
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-amber-200 shadow-sm">
              <span className="text-[11px] font-bold text-amber-700 block">ليد بروفايل</span>
              <span className="text-xl font-black text-amber-600 tabular-nums mt-1 block">
                {result.ledProfileLengthM} <span className="text-xs font-semibold text-amber-500">م.ط</span>
              </span>
            </div>
          </div>

          {/* Redesigned Financial Summary Cards — ADMIN & FATHER ONLY */}
          {isAdminView && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 1. إجمالي التكلفة — Gradient Dark Orange to Warm Amber */}
              <div className="relative rounded-2xl bg-gradient-to-br from-orange-700 via-orange-600 to-amber-500 text-white p-5 shadow-lg shadow-orange-600/20 hover:-translate-y-0.5 hover:shadow-xl transition-all duration-200">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center border border-white/20">
                      <Wallet className="w-4 h-4 text-white" />
                    </span>
                    <span className="text-xs font-bold text-orange-50">إجمالي التكلفة</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleInlineEdit}
                    title="تعديل فوري للكميات والأسعار"
                    className="p-1.5 rounded-lg bg-white/10 text-white/90 hover:bg-white/25 hover:text-amber-100 transition-colors no-print"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight">
                    {formatNumberOnly(result.grandTotalCostEGP)}
                  </span>
                  <span className="text-xs font-semibold text-orange-100">ج.م</span>
                </div>
                {hasAnyOverride && (
                  <button
                    type="button"
                    onClick={clearOverrides}
                    className="mt-2 text-[10px] font-bold text-amber-100 underline hover:text-white no-print"
                  >
                    إعادة ضبط التعديلات اليدوية
                  </button>
                )}
              </div>

              {/* 2. تكلفة الخامات — Clean White + Thick Navy Bottom Border (#1E293B) */}
              <div className="rounded-2xl bg-white p-5 border border-slate-200 border-b-4 border-b-[#1E293B] shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-9 h-9 rounded-xl bg-slate-100 text-[#1E293B] flex items-center justify-center border border-slate-200">
                      <Package className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-bold text-slate-600">تكلفة الخامات</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleInlineEdit}
                    title="تعديل كميات وأسعار الخامات"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-orange-600 hover:bg-orange-50 transition-colors no-print"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-baseline gap-1.5 text-[#1E293B]">
                  <span className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight">
                    {formatNumberOnly(result.totalMaterialsCostEGP)}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">ج.م</span>
                </div>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  {result.materials.length} بند خامات
                </span>
              </div>

              {/* 3. تكلفة المصنعية — Clean White + Thick Emerald Bottom Border (#059669) */}
              <div className="rounded-2xl bg-white p-5 border border-slate-200 border-b-4 border-b-[#059669] shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-9 h-9 rounded-xl bg-emerald-50 text-[#059669] flex items-center justify-center border border-emerald-200/70">
                      <Wrench className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-bold text-slate-600">تكلفة المصنعية</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (editingLaborCard) {
                        setEditingLaborCard(false);
                      } else {
                        setLaborDraftValue(String(result.totalLaborCostEGP));
                        setEditingLaborCard(true);
                      }
                    }}
                    title="تعديل تكلفة المصنعية فوراً"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#059669] hover:bg-emerald-50 transition-colors no-print"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>

                {editingLaborCard ? (
                  <div className="space-y-2 no-print">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step="50"
                        autoFocus
                        value={laborDraftValue}
                        onChange={(e) => setLaborDraftValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            setCustomLaborOverride(Math.max(0, Number(laborDraftValue) || 0));
                            setEditingLaborCard(false);
                          } else if (e.key === 'Escape') {
                            setEditingLaborCard(false);
                          }
                        }}
                        className="w-full px-2.5 py-1.5 text-sm font-bold tabular-nums bg-emerald-50/50 border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setCustomLaborOverride(Math.max(0, Number(laborDraftValue) || 0));
                          setEditingLaborCard(false);
                        }}
                        className="p-1.5 rounded-lg bg-[#059669] text-white hover:bg-emerald-700"
                        title="تطبيق"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingLaborCard(false)}
                        className="p-1.5 rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200"
                        title="إلغاء"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-baseline gap-1.5 text-slate-900">
                    <span className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight">
                      {formatNumberOnly(result.totalLaborCostEGP)}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700">ج.م</span>
                  </div>
                )}

                {customLaborOverride !== null ? (
                  <button
                    type="button"
                    onClick={() => setCustomLaborOverride(null)}
                    className="text-[11px] font-bold text-[#059669] hover:underline mt-1 block no-print"
                  >
                    تعديل يدوي — اضغط للرجوع للتلقائي
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400 mt-1 block">حساب تلقائي من المقاسات</span>
                )}
              </div>
            </div>
          )}

          {/* Detailed Bill of Materials */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  كشف الخامات والكميات المطلوبة للشغلانة ({result.materials.length} بند)
                </h3>
                <span className="text-[11px] text-slate-500">
                  يشمل المسطح + بيت النور + الليد ماجنتيك + الليد بروفايل
                </span>
              </div>

              {isAdminView && inlineEditMode && (
                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold flex items-center gap-1 no-print">
                  <Pencil className="w-3 h-3" />
                  يمكنك تعديل الكمية والسعر مباشرة داخل الجدول
                </span>
              )}
            </div>

            {result.materials.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                أدخل مقاسات المسطح أو أي نظام إضاءة لعرض الكميات المطلوبة فوراً.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                      <th className="p-3">#</th>
                      <th className="p-3">البند / القسم</th>
                      <th className="p-3">بيان الخامة</th>
                      <th className="p-3">طريقة الحساب</th>
                      <th className="p-3 text-center">الوحدة</th>
                      <th className="p-3 text-center bg-orange-50 text-orange-900">الكمية المطلوبة</th>
                      {isAdminView && (
                        <>
                          <th className="p-3 text-center">السعر</th>
                          <th className="p-3 text-left font-mono">الإجمالي</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.materials.map((mat, idx) => {
                      const overrideKey = `${mat.itemCode}-${idx}`;
                      return (
                        <tr key={overrideKey} className="hover:bg-slate-50/80">
                          <td className="p-2.5 text-slate-400 tabular-nums font-mono">{idx + 1}</td>
                          <td className="p-2.5 whitespace-nowrap">{sectionBadge(mat.section)}</td>
                          <td className="p-2.5 font-semibold text-slate-800 min-w-[140px]">{mat.nameAr}</td>
                          <td className="p-2.5 text-[11px] text-slate-500 min-w-[170px] leading-relaxed">
                            {mat.formulaExplanation}
                          </td>
                          <td className="p-2.5 text-center text-slate-600 whitespace-nowrap">{mat.unit}</td>
                          <td className="p-2.5 text-center font-black text-slate-900 bg-orange-50/60 tabular-nums text-sm whitespace-nowrap">
                            {isAdminView && inlineEditMode ? (
                              <>
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={mat.roundedQuantity}
                                  onChange={(e) => {
                                    const val = Math.max(0, Number(e.target.value) || 0);
                                    setMaterialOverrides((prev) => ({
                                      ...prev,
                                      [overrideKey]: { ...prev[overrideKey], qty: val }
                                    }));
                                  }}
                                  className="w-20 p-1 text-center bg-white border border-orange-300 rounded-md font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500 no-print"
                                />
                                <span className="print-only">{mat.roundedQuantity}</span>
                              </>
                            ) : (
                              mat.roundedQuantity
                            )}
                          </td>
                          {isAdminView && (
                            <>
                              <td className="p-2.5 text-center tabular-nums font-mono text-slate-600 whitespace-nowrap">
                                {inlineEditMode ? (
                                  <>
                                    <input
                                      type="number"
                                      min="0"
                                      step="1"
                                      value={mat.unitPriceEGP}
                                      onChange={(e) => {
                                        const val = Math.max(0, Number(e.target.value) || 0);
                                        setMaterialOverrides((prev) => ({
                                          ...prev,
                                          [overrideKey]: { ...prev[overrideKey], price: val }
                                        }));
                                      }}
                                      className="w-20 p-1 text-center bg-white border border-slate-300 rounded-md font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500 no-print"
                                    />
                                    <span className="print-only">{mat.unitPriceEGP}</span>
                                  </>
                                ) : (
                                  mat.unitPriceEGP
                                )}
                              </td>
                              <td className="p-2.5 text-left font-black tabular-nums font-mono text-slate-900 whitespace-nowrap">
                                {formatEGP(mat.totalCostEGP)}
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                  {isAdminView && (
                    <tfoot>
                      <tr className="bg-slate-900 text-white font-bold">
                        <td colSpan={6} className="p-3">إجمالي الخامات (بدون المصنعية)</td>
                        <td colSpan={2} className="p-3 text-left tabular-nums font-mono text-base text-orange-400">
                          {formatEGP(result.totalMaterialsCostEGP)}
                        </td>
                      </tr>
                      <tr className="bg-slate-800 text-white font-bold">
                        <td colSpan={6} className="p-2.5 text-emerald-300">إجمالي المصنعية</td>
                        <td colSpan={2} className="p-2.5 text-left tabular-nums font-mono text-sm text-emerald-300">
                          {formatEGP(result.totalLaborCostEGP)}
                        </td>
                      </tr>
                      <tr className="bg-orange-600 text-white font-black">
                        <td colSpan={6} className="p-3">الإجمالي النهائي للشغلانة</td>
                        <td colSpan={2} className="p-3 text-left tabular-nums font-mono text-base">
                          {formatEGP(result.grandTotalCostEGP)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pricing & Assumptions Settings Modal (Admin / Father Only) */}
      {showSettingsModal && isAdminView && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <Settings2 className="w-5 h-5 text-orange-500" />
                إعدادات أسعار الخامات والمصنعيات (للإدارة والوالد فقط)
              </h3>
              <button onClick={() => setShowSettingsModal(false)} className="text-slate-400 font-bold">
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <h4 className="font-bold text-orange-600">أسعار الجبس بورد والمسطح وبيت النور (ج.م.):</h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">لوح أبيض عادي</label>
                  <input
                    type="number"
                    value={draftPricing.boardPriceWhite}
                    onChange={(e) => setDraftPricing({ ...draftPricing, boardPriceWhite: Number(e.target.value) || 0 })}
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">لوح أخضر رطوبة</label>
                  <input
                    type="number"
                    value={draftPricing.boardPriceGreen}
                    onChange={(e) => setDraftPricing({ ...draftPricing, boardPriceGreen: Number(e.target.value) || 0 })}
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">لوح أحمر حريق</label>
                  <input
                    type="number"
                    value={draftPricing.boardPriceRed}
                    onChange={(e) => setDraftPricing({ ...draftPricing, boardPriceRed: Number(e.target.value) || 0 })}
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">عود سي C-Channel 3م</label>
                  <input
                    type="number"
                    value={draftPricing.mainChannelPrice}
                    onChange={(e) => setDraftPricing({ ...draftPricing, mainChannelPrice: Number(e.target.value) || 0 })}
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">عود أوميجا 3م</label>
                  <input
                    type="number"
                    value={draftPricing.furringPrice}
                    onChange={(e) => setDraftPricing({ ...draftPricing, furringPrice: Number(e.target.value) || 0 })}
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">عود زاوية L 3م</label>
                  <input
                    type="number"
                    value={draftPricing.perimeterAnglePrice}
                    onChange={(e) => setDraftPricing({ ...draftPricing, perimeterAnglePrice: Number(e.target.value) || 0 })}
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">مصنعية المسطح / م²</label>
                  <input
                    type="number"
                    value={draftPricing.laborPerFlatM2}
                    onChange={(e) => setDraftPricing({ ...draftPricing, laborPerFlatM2: Number(e.target.value) || 0 })}
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center text-orange-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">مصنعية بيت النور / م.ط</label>
                  <input
                    type="number"
                    value={draftPricing.laborPerCoveM}
                    onChange={(e) => setDraftPricing({ ...draftPricing, laborPerCoveM: Number(e.target.value) || 0 })}
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center text-orange-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">نسبة الهالك (%)</label>
                  <input
                    type="number"
                    value={draftAssumptions.ceilingWastePercent}
                    onChange={(e) =>
                      setDraftAssumptions({ ...draftAssumptions, ceilingWastePercent: Number(e.target.value) || 0 })
                    }
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center"
                  />
                </div>
              </div>

              <h4 className="font-bold text-blue-600 pt-2 border-t">أسعار ليد ماجنتيك (Magnetic Track):</h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">سعر المتر مجرى</label>
                  <input
                    type="number"
                    value={draftPricing.magneticTrackPricePerM}
                    onChange={(e) =>
                      setDraftPricing({ ...draftPricing, magneticTrackPricePerM: Number(e.target.value) || 0 })
                    }
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">سعر الترانس 48V</label>
                  <input
                    type="number"
                    value={draftPricing.magneticDriverPrice}
                    onChange={(e) =>
                      setDraftPricing({ ...draftPricing, magneticDriverPrice: Number(e.target.value) || 0 })
                    }
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">سعر الزاوية / الكونكتور</label>
                  <input
                    type="number"
                    value={draftPricing.magneticConnectorPrice}
                    onChange={(e) =>
                      setDraftPricing({ ...draftPricing, magneticConnectorPrice: Number(e.target.value) || 0 })
                    }
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">مصنعية الماجنتيك / م.ط</label>
                  <input
                    type="number"
                    value={draftPricing.laborPerMagneticM}
                    onChange={(e) =>
                      setDraftPricing({ ...draftPricing, laborPerMagneticM: Number(e.target.value) || 0 })
                    }
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center text-blue-600"
                  />
                </div>
              </div>

              <h4 className="font-bold text-amber-600 pt-2 border-t">أسعار ليد بروفايل (LED Profile):</h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">متر ألومنيوم + غطاء</label>
                  <input
                    type="number"
                    value={draftPricing.ledProfilePricePerM}
                    onChange={(e) =>
                      setDraftPricing({ ...draftPricing, ledProfilePricePerM: Number(e.target.value) || 0 })
                    }
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">بكرة شريط ليد (5م)</label>
                  <input
                    type="number"
                    value={draftPricing.ledStripRollPrice}
                    onChange={(e) =>
                      setDraftPricing({ ...draftPricing, ledStripRollPrice: Number(e.target.value) || 0 })
                    }
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">سعر ترانس الليد</label>
                  <input
                    type="number"
                    value={draftPricing.ledDriverPrice}
                    onChange={(e) =>
                      setDraftPricing({ ...draftPricing, ledDriverPrice: Number(e.target.value) || 0 })
                    }
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">مصنعية بروفايل / م.ط</label>
                  <input
                    type="number"
                    value={draftPricing.laborPerLedProfileM}
                    onChange={(e) =>
                      setDraftPricing({ ...draftPricing, laborPerLedProfileM: Number(e.target.value) || 0 })
                    }
                    className="w-full p-2 border rounded-lg bg-slate-50 font-mono font-bold text-center text-amber-600"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-4 border-t">
              <button
                type="button"
                onClick={() => {
                  resetCalculatorDefaults();
                  setShowSettingsModal(false);
                }}
                className="text-xs text-slate-500 hover:text-slate-800 underline"
              >
                استعادة الأسعار الافتراضية
              </button>

              <button
                type="button"
                onClick={() => {
                  updateAssumptions(draftAssumptions);
                  updatePricingConfig(draftPricing);
                  setShowSettingsModal(false);
                }}
                className="px-5 py-2 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-xs font-bold"
              >
                حفظ الأسعار والفرضيات
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
