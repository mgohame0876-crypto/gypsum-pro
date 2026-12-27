import {
  CalculationAssumptions,
  CalculatorPricingConfig,
  MaterialRequirement,
  UnifiedCalculationInput,
  UnifiedCalculationResult
} from '@/types';

export const DEFAULT_ASSUMPTIONS: CalculationAssumptions = {
  boardLength: 2.40,
  boardWidth: 1.20,
  boardThicknessMm: 12.5,
  mainChannelSpacingCm: 85,
  furringSpacingCm: 60,
  hangerSpacingCm: 85,
  studSpacingCm: 60,
  ceilingWastePercent: 10,
  partitionWastePercent: 8,
  screwsPerM2: 20,
  jointTapeMPerM2: 1.5,
  puttyKgPerM2: 0.9,
  boardType: 'regular_white'
};

export const DEFAULT_PRICING_CONFIG: CalculatorPricingConfig = {
  // Gypsum Flat & Cove
  boardPriceWhite: 240,
  boardPriceGreen: 320,
  boardPriceRed: 350,
  mainChannelPrice: 65,
  furringPrice: 55,
  perimeterAnglePrice: 45,
  hangerSetPrice: 15,
  screwBoxPrice: 180,
  tapeRollPrice: 90,
  puttyBagPrice: 210,
  laborPerFlatM2: 75,
  laborPerCoveM: 95,

  // Magnetic Track LED
  magneticTrackPricePerM: 420,
  magneticDriverPrice: 850,
  magneticConnectorPrice: 110,
  magneticDriverWatt: 200,
  magneticWattPerM: 24,
  magneticBarLengthM: 2,
  laborPerMagneticM: 120,

  // LED Profile
  ledProfilePricePerM: 135,
  ledStripRollPrice: 260,
  ledStripRollLengthM: 5,
  ledDriverPrice: 380,
  ledDriverWatt: 120,
  ledWattPerM: 14.4,
  ledProfileBarLengthM: 2.5,
  laborPerLedProfileM: 85
};

export function calculateUnifiedJob(input: UnifiedCalculationInput): UnifiedCalculationResult {
  const assumptions: CalculationAssumptions = {
    ...DEFAULT_ASSUMPTIONS,
    ...(input.customAssumptions || {}),
    boardType: input.boardType
  };

  const pricing: CalculatorPricingConfig = {
    ...DEFAULT_PRICING_CONFIG,
    ...(input.customPricing || {})
  };

  const materials: MaterialRequirement[] = [];
  const boardUnitArea = assumptions.boardLength * assumptions.boardWidth; // 2.88 m²
  const wasteFactor = 1 + assumptions.ceilingWastePercent / 100;

  const boardPrice =
    input.boardType === 'moisture_green'
      ? pricing.boardPriceGreen
      : input.boardType === 'fire_red'
      ? pricing.boardPriceRed
      : pricing.boardPriceWhite;

  const boardTypeLabel =
    input.boardType === 'moisture_green'
      ? 'أخضر مقاوم للرطوبة'
      : input.boardType === 'fire_red'
      ? 'أحمر مقاوم للحريق'
      : 'أبيض عادي';

  // ------------------------------------------------------------------
  // 1. FLAT GYPSUM SURFACE (المسطح)
  // ------------------------------------------------------------------
  let flatNetAreaM2 = 0;
  let flatPerimeterM = 0;
  let flatMaterialsCostEGP = 0;
  let flatLaborCostEGP = 0;

  if (input.flatEnabled) {
    const rawArea =
      input.areaInputMode === 'direct_area'
        ? Math.max(0, input.directAreaM2)
        : Math.max(0, input.length * input.width);

    flatNetAreaM2 = Math.max(0, rawArea - (input.deductionsAreaM2 || 0));

    if (input.areaInputMode === 'direct_area') {
      // Estimate equivalent square perimeter if only area was provided
      const sideEst = Math.sqrt(flatNetAreaM2);
      flatPerimeterM = Number((4 * sideEst).toFixed(2));
    } else {
      flatPerimeterM = Number((2 * (input.length + input.width)).toFixed(2));
    }

    if (flatNetAreaM2 > 0) {
      const layers = Math.max(1, input.layersCount || 1);
      const totalFlatBoardArea = flatNetAreaM2 * layers;

      // Boards
      const rawBoards = totalFlatBoardArea / boardUnitArea;
      const wasteBoards = rawBoards * wasteFactor;
      const roundedBoards = Math.ceil(wasteBoards);
      materials.push({
        itemCode: 'FLAT-GB',
        section: 'flat',
        nameAr: `ألواح جبس بورد (${boardTypeLabel}) ${assumptions.boardLength}×${assumptions.boardWidth}م`,
        unit: 'لوح',
        calculatedQuantity: Number(rawBoards.toFixed(2)),
        wasteAddedQuantity: Number(wasteBoards.toFixed(2)),
        roundedQuantity: roundedBoards,
        unitPriceEGP: boardPrice,
        totalCostEGP: roundedBoards * boardPrice,
        formulaExplanation: `مساحة المسطح ${flatNetAreaM2.toFixed(1)}م² × ${layers} طبقة ÷ ${boardUnitArea.toFixed(2)}م² + هالك ${assumptions.ceilingWastePercent}%`
      });

      // Perimeter L-Angle
      const rawAngles = flatPerimeterM / 3.0;
      const roundedAngles = Math.ceil(rawAngles * 1.08);
      materials.push({
        itemCode: 'FLAT-ANG',
        section: 'flat',
        nameAr: 'زاوية ارتكاز محيطية L-Angle (طول 3م)',
        unit: 'عود (3م)',
        calculatedQuantity: Number(rawAngles.toFixed(2)),
        wasteAddedQuantity: Number((rawAngles * 1.08).toFixed(2)),
        roundedQuantity: roundedAngles,
        unitPriceEGP: pricing.perimeterAnglePrice,
        totalCostEGP: roundedAngles * pricing.perimeterAnglePrice,
        formulaExplanation: `محيط المسطح ${flatPerimeterM.toFixed(1)}م ÷ 3م + 8% هالك وصلات`
      });

      // Main C-Channels
      const spanShort =
        input.areaInputMode === 'dimensions' ? Math.min(input.length, input.width) : Math.sqrt(flatNetAreaM2);
      const spanLong =
        input.areaInputMode === 'dimensions' ? Math.max(input.length, input.width) : Math.sqrt(flatNetAreaM2);

      const mainSpacingM = assumptions.mainChannelSpacingCm / 100;
      const mainLines = Math.ceil(spanShort / mainSpacingM) + 1;
      const rawMain = (mainLines * spanLong) / 3.0;
      const roundedMain = Math.ceil(rawMain * 1.07);
      materials.push({
        itemCode: 'FLAT-MAIN',
        section: 'flat',
        nameAr: `قطاعات سي حامل رئيسي C-Channel (تباعد ${assumptions.mainChannelSpacingCm}سم)`,
        unit: 'عود (3م)',
        calculatedQuantity: Number(rawMain.toFixed(2)),
        wasteAddedQuantity: Number((rawMain * 1.07).toFixed(2)),
        roundedQuantity: roundedMain,
        unitPriceEGP: pricing.mainChannelPrice,
        totalCostEGP: roundedMain * pricing.mainChannelPrice,
        formulaExplanation: `${mainLines} خطوط رئيسية بطول ${spanLong.toFixed(1)}م ÷ 3م + 7% هالك`
      });

      // Furring Omega
      const furringSpacingM = assumptions.furringSpacingCm / 100;
      const furringLines = Math.ceil(spanLong / furringSpacingM) + 1;
      const rawFurring = (furringLines * spanShort) / 3.0;
      const roundedFurring = Math.ceil(rawFurring * 1.08);
      materials.push({
        itemCode: 'FLAT-FURR',
        section: 'flat',
        nameAr: `قطاعات أوميجا ثانوي Furring (تباعد ${assumptions.furringSpacingCm}سم)`,
        unit: 'عود (3م)',
        calculatedQuantity: Number(rawFurring.toFixed(2)),
        wasteAddedQuantity: Number((rawFurring * 1.08).toFixed(2)),
        roundedQuantity: roundedFurring,
        unitPriceEGP: pricing.furringPrice,
        totalCostEGP: roundedFurring * pricing.furringPrice,
        formulaExplanation: `${furringLines} خطوط أوميجا بطول ${spanShort.toFixed(1)}م ÷ 3م + 8% هالك`
      });

      // Suspension Hanger Sets
      const hangerSpacingM = assumptions.hangerSpacingCm / 100;
      const hangersPerLine = Math.ceil(spanLong / hangerSpacingM) + 1;
      const rawHangers = mainLines * hangersPerLine;
      const roundedHangers = Math.ceil(rawHangers * 1.05);
      materials.push({
        itemCode: 'FLAT-HANG',
        section: 'flat',
        nameAr: 'أطقم تعليق سقف (سيخ + أكمون + علاقة)',
        unit: 'طقم',
        calculatedQuantity: rawHangers,
        wasteAddedQuantity: roundedHangers,
        roundedQuantity: roundedHangers,
        unitPriceEGP: pricing.hangerSetPrice,
        totalCostEGP: roundedHangers * pricing.hangerSetPrice,
        formulaExplanation: `شبكة تعليق (${mainLines} × ${hangersPerLine} نقطة كل ${assumptions.hangerSpacingCm}سم) + 5% احتياطي`
      });

      // Screws, Tape, Putty
      const totalScrews = Math.ceil(totalFlatBoardArea * assumptions.screwsPerM2 * 1.1);
      const screwBoxes = Math.max(1, Math.ceil(totalScrews / 1000));
      materials.push({
        itemCode: 'FLAT-SCRW',
        section: 'flat',
        nameAr: 'مسامير سن صاج 25مم (علبة 1000 مسمار)',
        unit: 'علبة',
        calculatedQuantity: Number((totalScrews / 1000).toFixed(2)),
        wasteAddedQuantity: Number((totalScrews / 1000).toFixed(2)),
        roundedQuantity: screwBoxes,
        unitPriceEGP: pricing.screwBoxPrice,
        totalCostEGP: screwBoxes * pricing.screwBoxPrice,
        formulaExplanation: `${totalFlatBoardArea.toFixed(1)}م² × ${assumptions.screwsPerM2} مسمار + 10% = ${totalScrews} مسمار`
      });

      const tapeMeters = totalFlatBoardArea * assumptions.jointTapeMPerM2 * 1.1;
      const tapeRolls = Math.max(1, Math.ceil(tapeMeters / 90));
      materials.push({
        itemCode: 'FLAT-TAPE',
        section: 'flat',
        nameAr: 'شريط فايبر فواصل (بكرة 90م)',
        unit: 'بكرة',
        calculatedQuantity: Number((tapeMeters / 90).toFixed(2)),
        wasteAddedQuantity: Number((tapeMeters / 90).toFixed(2)),
        roundedQuantity: tapeRolls,
        unitPriceEGP: pricing.tapeRollPrice,
        totalCostEGP: tapeRolls * pricing.tapeRollPrice,
        formulaExplanation: `${tapeMeters.toFixed(1)} متر طولي فواصل ÷ 90م للبكرة`
      });

      const puttyKg = totalFlatBoardArea * assumptions.puttyKgPerM2 * 1.15;
      const puttyBags = Math.max(1, Math.ceil(puttyKg / 20));
      materials.push({
        itemCode: 'FLAT-PUTTY',
        section: 'flat',
        nameAr: 'معجون فواصل ممتاز (شيكارة 20 كجم)',
        unit: 'شيكارة',
        calculatedQuantity: Number((puttyKg / 20).toFixed(2)),
        wasteAddedQuantity: Number((puttyKg / 20).toFixed(2)),
        roundedQuantity: puttyBags,
        unitPriceEGP: pricing.puttyBagPrice,
        totalCostEGP: puttyBags * pricing.puttyBagPrice,
        formulaExplanation: `${puttyKg.toFixed(1)} كجم معجون ÷ 20 كجم للشيكارة`
      });

      flatLaborCostEGP = Math.round(flatNetAreaM2 * pricing.laborPerFlatM2);
      flatMaterialsCostEGP = materials
        .filter((m) => m.section === 'flat')
        .reduce((s, m) => s + m.totalCostEGP, 0);
    }
  }

  // ------------------------------------------------------------------
  // 2. COVE LIGHT (بيت النور)
  // ------------------------------------------------------------------
  const coveLengthM = input.coveEnabled ? Math.max(0, input.coveLengthM) : 0;
  let coveMaterialsCostEGP = 0;
  let coveLaborCostEGP = 0;

  if (input.coveEnabled && coveLengthM > 0) {
    const stripHeightM = ((input.coveDropCm || 20) + (input.coveFasciaCm || 15)) / 100;
    const coveBoardArea = coveLengthM * stripHeightM;
    const rawCoveBoards = coveBoardArea / boardUnitArea;
    const roundedCoveBoards = Math.ceil(rawCoveBoards * wasteFactor);

    materials.push({
      itemCode: 'COVE-GB',
      section: 'cove',
      nameAr: `ألواح جبس شرائح بيت النور (سقوط ${input.coveDropCm}سم + شفة ${input.coveFasciaCm}سم)`,
      unit: 'لوح',
      calculatedQuantity: Number(rawCoveBoards.toFixed(2)),
      wasteAddedQuantity: Number((rawCoveBoards * wasteFactor).toFixed(2)),
      roundedQuantity: roundedCoveBoards,
      unitPriceEGP: boardPrice,
      totalCostEGP: roundedCoveBoards * boardPrice,
      formulaExplanation: `${coveLengthM} م.ط × ارتفاع شرائح ${stripHeightM.toFixed(2)}م = ${coveBoardArea.toFixed(1)}م² ÷ 2.88م² + هالك ${assumptions.ceilingWastePercent}%`
    });

    const rawCoveAngles = (coveLengthM * 2) / 3.0;
    const roundedCoveAngles = Math.ceil(rawCoveAngles * 1.08);
    materials.push({
      itemCode: 'COVE-ANG',
      section: 'cove',
      nameAr: 'زوايا L لبيت النور وشفة الإضاءة (عود 3م)',
      unit: 'عود (3م)',
      calculatedQuantity: Number(rawCoveAngles.toFixed(2)),
      wasteAddedQuantity: Number((rawCoveAngles * 1.08).toFixed(2)),
      roundedQuantity: roundedCoveAngles,
      unitPriceEGP: pricing.perimeterAnglePrice,
      totalCostEGP: roundedCoveAngles * pricing.perimeterAnglePrice,
      formulaExplanation: `مسار مزدوج لبيت النور (${coveLengthM} × 2 = ${(coveLengthM * 2).toFixed(1)}م) ÷ 3م + 8% هالك`
    });

    const rawCoveFurring = (coveLengthM * 1.5) / 3.0;
    const roundedCoveFurring = Math.ceil(rawCoveFurring * 1.08);
    materials.push({
      itemCode: 'COVE-FURR',
      section: 'cove',
      nameAr: 'قطاعات أوميجا تدعيم بيت النور (عود 3م)',
      unit: 'عود (3م)',
      calculatedQuantity: Number(rawCoveFurring.toFixed(2)),
      wasteAddedQuantity: Number((rawCoveFurring * 1.08).toFixed(2)),
      roundedQuantity: roundedCoveFurring,
      unitPriceEGP: pricing.furringPrice,
      totalCostEGP: roundedCoveFurring * pricing.furringPrice,
      formulaExplanation: `تدعيم وتقوية شفة بيت النور (${(coveLengthM * 1.5).toFixed(1)}م ÷ 3م) + 8% هالك`
    });

    coveLaborCostEGP = Math.round(coveLengthM * pricing.laborPerCoveM);
    coveMaterialsCostEGP = materials
      .filter((m) => m.section === 'cove')
      .reduce((s, m) => s + m.totalCostEGP, 0);
  }

  // ------------------------------------------------------------------
  // 3. MAGNETIC TRACK LED (ليد ماجنتيك)
  // ------------------------------------------------------------------
  const magneticLengthM = input.magneticEnabled ? Math.max(0, input.magneticLengthM) : 0;
  let magneticMaterialsCostEGP = 0;
  let magneticLaborCostEGP = 0;

  if (input.magneticEnabled && magneticLengthM > 0) {
    const mountLabel =
      input.magneticMountType === 'recessed'
        ? 'غاطس في الجبس (Recessed)'
        : input.magneticMountType === 'suspended'
        ? 'معلق (Suspended)'
        : 'ظاهر (Surface)';

    const roundedMagMeters = Math.ceil(magneticLengthM * 1.05);
    const barLen = Math.max(1, pricing.magneticBarLengthM);
    const barsCount = Math.ceil(roundedMagMeters / barLen);

    materials.push({
      itemCode: 'MAG-TRK',
      section: 'magnetic',
      nameAr: `مجرى تراك ليد ماجنتيك ${mountLabel} (${barsCount} عود × ${barLen}م)`,
      unit: 'متر طولي',
      calculatedQuantity: magneticLengthM,
      wasteAddedQuantity: Number((magneticLengthM * 1.05).toFixed(2)),
      roundedQuantity: roundedMagMeters,
      unitPriceEGP: pricing.magneticTrackPricePerM,
      totalCostEGP: roundedMagMeters * pricing.magneticTrackPricePerM,
      formulaExplanation: `${magneticLengthM} م.ط + 5% هالك قص = ${roundedMagMeters} م.ط (${barsCount} عود طول ${barLen}م)`
    });

    const totalWatts = magneticLengthM * pricing.magneticWattPerM * 1.2; // 20% headroom
    const driversCount = Math.max(1, Math.ceil(totalWatts / pricing.magneticDriverWatt));
    materials.push({
      itemCode: 'MAG-DRV',
      section: 'magnetic',
      nameAr: `ترانس / باور سبلاي ماجنتيك 48V قدرة ${pricing.magneticDriverWatt} وات`,
      unit: 'قطعة',
      calculatedQuantity: Number((totalWatts / pricing.magneticDriverWatt).toFixed(2)),
      wasteAddedQuantity: driversCount,
      roundedQuantity: driversCount,
      unitPriceEGP: pricing.magneticDriverPrice,
      totalCostEGP: driversCount * pricing.magneticDriverPrice,
      formulaExplanation: `قدرة مطلوبة ${Math.round(totalWatts)} وات (${magneticLengthM}م × ${pricing.magneticWattPerM} وات + 20% أمان) ÷ ${pricing.magneticDriverWatt} وات`
    });

    const straightJoints = Math.max(0, barsCount - 1);
    const cornersCount = Math.max(0, input.magneticCornersCount || 0);
    const totalConnectors = Math.max(1, straightJoints + cornersCount);
    materials.push({
      itemCode: 'MAG-CON',
      section: 'magnetic',
      nameAr: `وصلات وكونكتورات وزوايا تراك ماجنتيك (${cornersCount} زاوية + ${straightJoints} وصلة مستقيمة)`,
      unit: 'قطعة',
      calculatedQuantity: totalConnectors,
      wasteAddedQuantity: totalConnectors,
      roundedQuantity: totalConnectors,
      unitPriceEGP: pricing.magneticConnectorPrice,
      totalCostEGP: totalConnectors * pricing.magneticConnectorPrice,
      formulaExplanation: `${cornersCount} زاوية حرف L + ${straightJoints} وصلة ربط بين الأعواد`
    });

    magneticLaborCostEGP = Math.round(magneticLengthM * pricing.laborPerMagneticM);
    magneticMaterialsCostEGP = materials
      .filter((m) => m.section === 'magnetic')
      .reduce((s, m) => s + m.totalCostEGP, 0);
  }

  // ------------------------------------------------------------------
  // 4. LED PROFILE (ليد بروفايل)
  // ------------------------------------------------------------------
  const ledProfileLengthM = input.ledProfileEnabled ? Math.max(0, input.ledProfileLengthM) : 0;
  let ledProfileMaterialsCostEGP = 0;
  let ledProfileLaborCostEGP = 0;

  if (input.ledProfileEnabled && ledProfileLengthM > 0) {
    const profileLabel =
      input.ledProfileType === 'corner_45'
        ? 'زاوية 45 درجة'
        : input.ledProfileType === 'surface_slim'
        ? 'ظاهر سليم'
        : input.ledProfileType === 'wide'
        ? 'عريض إنارة رئيسية'
        : 'غاطس في الجبس بورد';

    const roundedLedMeters = Math.ceil(ledProfileLengthM * 1.05);
    const barLen = Math.max(1, pricing.ledProfileBarLengthM);
    const barsCount = Math.ceil(roundedLedMeters / barLen);

    materials.push({
      itemCode: 'LED-PRF',
      section: 'led_profile',
      nameAr: `بروفايل ألومنيوم + غطاء ديفيوزر (${profileLabel} - ${barsCount} عود × ${barLen}م)`,
      unit: 'متر طولي',
      calculatedQuantity: ledProfileLengthM,
      wasteAddedQuantity: Number((ledProfileLengthM * 1.05).toFixed(2)),
      roundedQuantity: roundedLedMeters,
      unitPriceEGP: pricing.ledProfilePricePerM,
      totalCostEGP: roundedLedMeters * pricing.ledProfilePricePerM,
      formulaExplanation: `${ledProfileLengthM} م.ط + 5% هالك قص = ${roundedLedMeters} م.ط (${barsCount} عود ألومنيوم)`
    });

    const rollLen = Math.max(1, pricing.ledStripRollLengthM);
    const stripRolls = Math.max(1, Math.ceil((ledProfileLengthM * 1.05) / rollLen));
    materials.push({
      itemCode: 'LED-STRP',
      section: 'led_profile',
      nameAr: `بكرة شريط ليد عالية الإضاءة (${rollLen} متر/بكرة - ${pricing.ledWattPerM} وات/م)`,
      unit: 'بكرة',
      calculatedQuantity: Number((ledProfileLengthM / rollLen).toFixed(2)),
      wasteAddedQuantity: Number(((ledProfileLengthM * 1.05) / rollLen).toFixed(2)),
      roundedQuantity: stripRolls,
      unitPriceEGP: pricing.ledStripRollPrice,
      totalCostEGP: stripRolls * pricing.ledStripRollPrice,
      formulaExplanation: `${ledProfileLengthM} م.ط + 5% هالك ÷ ${rollLen}م للبكرة = ${stripRolls} بكرة`
    });

    const ledWatts = ledProfileLengthM * pricing.ledWattPerM * 1.2;
    const ledDrivers = Math.max(1, Math.ceil(ledWatts / pricing.ledDriverWatt));
    materials.push({
      itemCode: 'LED-DRV',
      section: 'led_profile',
      nameAr: `ترانس / محول ليد بروفايل قدرة ${pricing.ledDriverWatt} وات`,
      unit: 'قطعة',
      calculatedQuantity: Number((ledWatts / pricing.ledDriverWatt).toFixed(2)),
      wasteAddedQuantity: ledDrivers,
      roundedQuantity: ledDrivers,
      unitPriceEGP: pricing.ledDriverPrice,
      totalCostEGP: ledDrivers * pricing.ledDriverPrice,
      formulaExplanation: `حمل ${Math.round(ledWatts)} وات (${ledProfileLengthM}م × ${pricing.ledWattPerM} وات + 20% أمان) ÷ ${pricing.ledDriverWatt} وات`
    });

    ledProfileLaborCostEGP = Math.round(ledProfileLengthM * pricing.laborPerLedProfileM);
    ledProfileMaterialsCostEGP = materials
      .filter((m) => m.section === 'led_profile')
      .reduce((s, m) => s + m.totalCostEGP, 0);
  }

  const totalMaterialsCostEGP =
    flatMaterialsCostEGP + coveMaterialsCostEGP + magneticMaterialsCostEGP + ledProfileMaterialsCostEGP;
  const totalLaborCostEGP =
    flatLaborCostEGP + coveLaborCostEGP + magneticLaborCostEGP + ledProfileLaborCostEGP;
  const grandTotalCostEGP = totalMaterialsCostEGP + totalLaborCostEGP;

  return {
    flatNetAreaM2: Number(flatNetAreaM2.toFixed(2)),
    flatPerimeterM: Number(flatPerimeterM.toFixed(2)),
    coveLengthM,
    magneticLengthM,
    ledProfileLengthM,
    materials,
    flatMaterialsCostEGP: Math.round(flatMaterialsCostEGP),
    flatLaborCostEGP: Math.round(flatLaborCostEGP),
    coveMaterialsCostEGP: Math.round(coveMaterialsCostEGP),
    coveLaborCostEGP: Math.round(coveLaborCostEGP),
    magneticMaterialsCostEGP: Math.round(magneticMaterialsCostEGP),
    magneticLaborCostEGP: Math.round(magneticLaborCostEGP),
    ledProfileMaterialsCostEGP: Math.round(ledProfileMaterialsCostEGP),
    ledProfileLaborCostEGP: Math.round(ledProfileLaborCostEGP),
    totalMaterialsCostEGP: Math.round(totalMaterialsCostEGP),
    totalLaborCostEGP: Math.round(totalLaborCostEGP),
    grandTotalCostEGP: Math.round(grandTotalCostEGP),
    assumptionsUsed: assumptions,
    pricingUsed: pricing
  };
}

export function formatEGP(amount: number): string {
  return new Intl.NumberFormat('ar-EG', {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 0
  }).format(amount);
}
