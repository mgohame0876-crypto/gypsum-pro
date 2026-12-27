/**
 * Arabic number-to-words (Tafqeet) helper for Egyptian Pound financial documents
 */
export function tafqeetEGP(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded === 0) return 'صفر جنيه مصري';

  const ones = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
  const teens = ['عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  const tens = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const hundreds = ['', 'مائة', 'مئتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];

  function convertGroup(n: number): string {
    const h = Math.floor(n / 100);
    const t = Math.floor((n % 100) / 10);
    const o = n % 10;
    const parts: string[] = [];

    if (h > 0) parts.push(hundreds[h]);

    if (t === 1) {
      parts.push(teens[o]);
    } else {
      if (o > 0) parts.push(ones[o]);
      if (t > 1) parts.push(tens[t]);
    }

    return parts.join(' و');
  }

  const thousands = Math.floor(rounded / 1000);
  const remainder = rounded % 1000;
  const resultParts: string[] = [];

  if (thousands > 0) {
    if (thousands === 1) {
      resultParts.push('ألف');
    } else if (thousands === 2) {
      resultParts.push('ألفان');
    } else if (thousands >= 3 && thousands <= 10) {
      resultParts.push(`${convertGroup(thousands)} آلاف`);
    } else {
      resultParts.push(`${convertGroup(thousands)} ألفاً`);
    }
  }

  if (remainder > 0) {
    resultParts.push(convertGroup(remainder));
  }

  return `فقط ${resultParts.join(' و')} جنيهاً مصرياً لا غير`;
}
