import { EmployeeAccount, JobCalculationRecord } from '@/types';
import { calculateUnifiedJob } from './calculations/gypsumCalculator';

export const INITIAL_EMPLOYEES: EmployeeAccount[] = [
  {
    id: 'emp-admin-01',
    fullName: 'م. أحمد عبد العظيم',
    phone: '01001234567',
    pin: '1111',
    role: 'admin',
    isActive: true,
    createdAt: '2026-11-01T09:00:00Z'
  },
  {
    id: 'emp-father-01',
    fullName: 'الحاج عبد العظيم (صفحة الوالد المشتركة)',
    phone: '01007654321',
    pin: '2222',
    role: 'father',
    isActive: true,
    createdAt: '2026-11-01T09:05:00Z'
  },
  {
    id: 'emp-worker-01',
    fullName: 'الأسطى إبراهيم حلمي',
    phone: '01098761234',
    role: 'worker',
    isActive: true,
    createdAt: '2026-11-10T10:00:00Z'
  },
  {
    id: 'emp-worker-02',
    fullName: 'الصنايعي محمود ناصر',
    phone: '01122334455',
    role: 'worker',
    isActive: true,
    createdAt: '2026-11-12T11:00:00Z'
  }
];

const sampleInput1 = {
  jobName: 'فيلا التجمع الخامس - ريسبشن رئيسي',
  location: 'ميفيدا - القاهرة الجديدة',
  notes: 'تشطيب جبس مع تأسيس ماجنتيك وبروفايل وبيت نور',
  flatEnabled: true,
  areaInputMode: 'dimensions' as const,
  length: 8.5,
  width: 5.5,
  directAreaM2: 46.75,
  deductionsAreaM2: 0,
  layersCount: 1,
  boardType: 'regular_white' as const,
  coveEnabled: true,
  coveLengthM: 28,
  coveDropCm: 20,
  coveFasciaCm: 15,
  magneticEnabled: true,
  magneticLengthM: 14,
  magneticMountType: 'recessed' as const,
  magneticCornersCount: 2,
  ledProfileEnabled: true,
  ledProfileLengthM: 18,
  ledProfileType: 'recessed_gypsum' as const
};

const sampleInput2 = {
  jobName: 'شقة فرع الزقازيق - صالة وغرف',
  location: 'الزقازيق - القومية',
  notes: 'تركيب مسطح فلات + ليد بروفايل حول الشاشة + بيت نور',
  flatEnabled: true,
  areaInputMode: 'direct_area' as const,
  length: 6,
  width: 4,
  directAreaM2: 64,
  deductionsAreaM2: 2,
  layersCount: 1,
  boardType: 'regular_white' as const,
  coveEnabled: true,
  coveLengthM: 22,
  coveDropCm: 18,
  coveFasciaCm: 12,
  magneticEnabled: false,
  magneticLengthM: 0,
  magneticMountType: 'recessed' as const,
  magneticCornersCount: 0,
  ledProfileEnabled: true,
  ledProfileLengthM: 24,
  ledProfileType: 'recessed_gypsum' as const
};

export const INITIAL_JOB_CALCULATIONS: JobCalculationRecord[] = [
  {
    id: 'job-sample-01',
    jobName: sampleInput1.jobName,
    workerId: 'emp-worker-01',
    workerName: 'الأسطى إبراهيم حلمي',
    workerPhone: '01098761234',
    input: sampleInput1,
    result: calculateUnifiedJob(sampleInput1),
    createdAt: '2026-12-18T14:20:00Z',
    updatedAt: '2026-12-18T14:20:00Z'
  },
  {
    id: 'job-sample-02',
    jobName: sampleInput2.jobName,
    workerId: 'emp-worker-02',
    workerName: 'الصنايعي محمود ناصر',
    workerPhone: '01122334455',
    input: sampleInput2,
    result: calculateUnifiedJob(sampleInput2),
    createdAt: '2026-12-20T17:45:00Z',
    updatedAt: '2026-12-20T17:45:00Z'
  }
];
