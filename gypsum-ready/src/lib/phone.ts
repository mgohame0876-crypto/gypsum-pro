export const normalizePhone = (p: string) =>
  p.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\D/g, '');
export const phoneToEmail = (p: string) => `${normalizePhone(p)}@staff.gypsum-pro.app`;
