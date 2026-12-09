/**
 * Utilitários de data para organização semanal (Segunda a Domingo).
 */

const DAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const MONTH_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/**
 * Converte uma data em string no formato YYYY-MM-DD (horário local).
 * @param {Date} date
 * @returns {string}
 */
export function toIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Retorna a data da segunda-feira da semana informada.
 * @param {Date} [referenceDate=new Date()]
 * @returns {Date}
 */
export function getWeekStart(referenceDate = new Date()) {
  const date = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const dayOfWeek = date.getDay(); // 0 (Dom) a 6 (Sáb)
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  date.setDate(date.getDate() + diffToMonday);
  return date;
}

/**
 * Gera um identificador único para a semana (ex.: "2026-12-07", baseado na segunda-feira).
 * @param {Date} [referenceDate=new Date()]
 * @returns {string}
 */
export function getWeekKey(referenceDate = new Date()) {
  return toIsoDate(getWeekStart(referenceDate));
}

/**
 * Retorna os 7 dias da semana (Seg a Dom) com metadados úteis para a interface.
 * @param {Date} [referenceDate=new Date()]
 * @returns {Array<{index: number, label: string, dateStr: string, dayNumber: number, isToday: boolean, isFuture: boolean}>}
 */
export function getCurrentWeekDays(referenceDate = new Date()) {
  const start = getWeekStart(referenceDate);
  const todayStr = toIsoDate(referenceDate);

  return DAY_LABELS.map((label, index) => {
    const current = new Date(start);
    current.setDate(start.getDate() + index);
    const dateStr = toIsoDate(current);

    return {
      index,
      label,
      dateStr,
      dayNumber: current.getDate(),
      isToday: dateStr === todayStr,
      isFuture: dateStr > todayStr,
    };
  });
}

/**
 * Formata o intervalo da semana atual em português (ex.: "07 dez – 13 dez").
 * @param {Date} [referenceDate=new Date()]
 * @returns {string}
 */
export function formatWeekRange(referenceDate = new Date()) {
  const start = getWeekStart(referenceDate);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  const startStr = `${String(start.getDate()).padStart(2, '0')} ${MONTH_SHORT[start.getMonth()]}`;
  const endStr = `${String(end.getDate()).padStart(2, '0')} ${MONTH_SHORT[end.getMonth()]}`;
  return `${startStr} – ${endStr}`;
}

/**
 * Normaliza um número de telefone deixando apenas dígitos e removendo DDI +55 se presente.
 * @param {string} rawPhone
 * @returns {string}
 */
export function normalizePhone(rawPhone) {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length >= 12 && digits.length <= 13 && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  return digits;
}

/**
 * Formata um número de celular brasileiro progressivamente como (XX) XXXXX-XXXX ou (XX) XXXX-XXXX.
 * @param {string} rawPhone
 * @returns {string}
 */
export function formatPhoneBr(rawPhone) {
  const digits = normalizePhone(rawPhone).slice(0, 11);
  if (!digits) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/**
 * Formata uma data ISO para exibição amigável (DD/MM/AAAA).
 * @param {string} isoString
 * @returns {string}
 */
export function formatDateBr(isoString) {
  if (!isoString) return 'Sem prazo';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Data inválida';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}
