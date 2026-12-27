export type UserRole = 'admin' | 'engineer' | 'contractor' | 'worker';
export type AppRole = 'owner' | 'admin' | 'worker';

export type JobStatus = 'new' | 'in_progress' | 'done';

export interface EmployeeAccount {
  id: string;
  fullName: string;
  phone: string;
  jobTitle?: string;
  canManageStaff?: boolean;
  role: AppRole;
  isActive: boolean;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  phone?: string;
  avatar_url?: string;
}

export type CeilingSystemType =
  | 'flat_ceiling'
  | 'cove_light_single'
  | 'cove_light_double'
  | 'curtain_box'
  | 'grid_tiles_60x60';

export type PartitionSystemType =
  | 'partition_single_layer'
  | 'partition_double_layer'
  | 'wall_lining';

export interface CalculationAssumptions {
  boardLength: number;
  boardWidth: number;
  boardThicknessMm: number;
  mainChannelSpacingCm: number;
  furringSpacingCm: number;
  hangerSpacingCm: number;
  studSpacingCm: number;
  ceilingWastePercent: number;
  partitionWastePercent: number;
  screwsPerM2: number;
  jointTapeMPerM2: number;
  puttyKgPerM2: number;
  boardType: 'regular_white' | 'moisture_green' | 'fire_red';
}

export interface CalculatorPricingConfig {
  // Gypsum Flat & Cove
  boardPriceWhite: number;
  boardPriceGreen: number;
  boardPriceRed: number;
  mainChannelPrice: number;
  furringPrice: number;
  perimeterAnglePrice: number;
  hangerSetPrice: number;
  screwBoxPrice: number;
  tapeRollPrice: number;
  puttyBagPrice: number;
  laborPerFlatM2: number;
  laborPerCoveM: number;

  // Magnetic Track LED
  magneticTrackPricePerM: number;     // سعر المتر مجرى ماجنتيك
  magneticDriverPrice: number;        // سعر الترانس/الباور سبلاي 48V
  magneticConnectorPrice: number;     // سعر الكونكتور / الزاوية
  magneticDriverWatt: number;         // قدرة الترانس بالوات (مثلاً 200 وات)
  magneticWattPerM: number;           // استهلاك المتر بالوات (مثلاً 24 وات/م)
  magneticBarLengthM: number;         // طول العود القياسي (2م أو 3م)
  laborPerMagneticM: number;          // مصنعية تأسيس وتركيب المتر الماجنتيك

  // LED Profile
  ledProfilePricePerM: number;        // سعر متر الألومنيوم بروفايل + الديفيوزر
  ledStripRollPrice: number;          // سعر بكرة شريط الليد (5م)
  ledStripRollLengthM: number;        // طول بكرة الليد (5م)
  ledDriverPrice: number;             // سعر ترانس الليد بروفايل 12V/24V
  ledDriverWatt: number;              // قدرة الترانس بالوات (مثلاً 120 وات)
  ledWattPerM: number;                // استهلاك شريط الليد (مثلاً 14.4 وات/م)
  ledProfileBarLengthM: number;       // طول عود البروفايل (2.5م أو 3م)
  laborPerLedProfileM: number;        // مصنعية تفريغ وتركيب المتر ليد بروفايل
}

export interface UnifiedCalculationInput {
  jobName: string;
  location?: string;
  notes?: string;

  // Flat Surface (المسطح)
  flatEnabled: boolean;
  areaInputMode: 'dimensions' | 'direct_area';
  length: number;
  width: number;
  directAreaM2: number;
  deductionsAreaM2: number;
  layersCount: number;
  boardType: 'regular_white' | 'moisture_green' | 'fire_red';

  // Cove Light (بيت النور)
  coveEnabled: boolean;
  coveLengthM: number;
  coveDropCm: number;
  coveFasciaCm: number;

  // Magnetic Track (ليد ماجنتيك)
  magneticEnabled: boolean;
  magneticLengthM: number;
  magneticMountType: 'recessed' | 'surface' | 'suspended';
  magneticCornersCount: number;

  // LED Profile (ليد بروفايل)
  ledProfileEnabled: boolean;
  ledProfileLengthM: number;
  ledProfileType: 'recessed_gypsum' | 'corner_45' | 'surface_slim' | 'wide';

  customAssumptions?: Partial<CalculationAssumptions>;
  customPricing?: Partial<CalculatorPricingConfig>;
}

export interface MaterialRequirement {
  itemCode: string;
  section: 'flat' | 'cove' | 'magnetic' | 'led_profile';
  nameAr: string;
  unit: string;
  calculatedQuantity: number;
  wasteAddedQuantity: number;
  roundedQuantity: number;
  unitPriceEGP: number;
  totalCostEGP: number;
  formulaExplanation: string;
}

export interface UnifiedCalculationResult {
  flatNetAreaM2: number;
  flatPerimeterM: number;
  coveLengthM: number;
  magneticLengthM: number;
  ledProfileLengthM: number;

  materials: MaterialRequirement[];

  flatMaterialsCostEGP: number;
  flatLaborCostEGP: number;
  coveMaterialsCostEGP: number;
  coveLaborCostEGP: number;
  magneticMaterialsCostEGP: number;
  magneticLaborCostEGP: number;
  ledProfileMaterialsCostEGP: number;
  ledProfileLaborCostEGP: number;

  totalMaterialsCostEGP: number;
  totalLaborCostEGP: number;
  grandTotalCostEGP: number;

  assumptionsUsed: CalculationAssumptions;
  pricingUsed: CalculatorPricingConfig;
}

export interface JobCalculationRecord {
  status: JobStatus;
  workerNotes: string;
  id: string;
  jobName: string;
  workerId: string;
  workerName: string;
  workerPhone: string;
  input: UnifiedCalculationInput;
  result: UnifiedCalculationResult;
  createdAt: string;
  updatedAt: string;
}

// Legacy interfaces kept for reference compatibility
export interface CalculationInput {
  roomName: string;
  length: number;
  width: number;
  height?: number;
  systemType: CeilingSystemType | PartitionSystemType;
  coveLengthMeters?: number;
  coveDropCm?: number;
  coveFasciaWidthCm?: number;
  deductionsAreaM2?: number;
  layersCount: number;
  customAssumptions?: Partial<CalculationAssumptions>;
  materialUnitPrices?: Record<string, number>;
}

export interface CalculationResult {
  surfaceAreaM2: number;
  netAreaM2: number;
  perimeterLinearM: number;
  coveLinearM: number;
  materials: Omit<MaterialRequirement, 'section'>[];
  totalMaterialsCostEGP: number;
  totalLaborCostEGP: number;
  grandTotalCostEGP: number;
  costPerSquareMeterEGP: number;
  wastePercentageApplied: number;
  assumptionsUsed: CalculationAssumptions;
}
