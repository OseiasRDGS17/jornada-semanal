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
 * Retorna a data do domingo da semana informada.
 * @param {Date} [referenceDate=new Date()]
 * @returns {Date}
 */
export function getWeekEnd(referenceDate = new Date()) {
  const start = getWeekStart(referenceDate);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return end;
}

/**
 * Calcula a diferença inteira em dias corridos entre a data de referência e uma data alvo (YYYY-MM-DD).
 * @param {string} targetIsoDate
 * @param {Date} [referenceDate=new Date()]
 * @returns {number}
 */
export function getDaysUntil(targetIsoDate, referenceDate = new Date()) {
  const [year, month, day] = String(targetIsoDate || '').split('-').map(Number);
  if (!year || !month || !day) return 0;
  const start = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const target = new Date(year, month - 1, day);
  return Math.round((target.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Formata uma chave de semana (YYYY-MM-DD) de modo compacto (ex.: "07 dez").
 * @param {string} weekKeyIso
 * @returns {string}
 */
export function formatShortWeekLabel(weekKeyIso) {
  const date = new Date(`${weekKeyIso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return weekKeyIso;
  const day = String(date.getDate()).padStart(2, '0');
  const month = MONTH_SHORT[date.getMonth()];
  return `${day} ${month}`;
}

/**
 * Determina o status atual de uma missão considerando flag `active` e janela `startDate`..`endDate`.
 * @param {{active: boolean, startDate?: string, endDate?: string}} mission
 * @param {string} todayIso
 * @returns {{code: 'paused'|'scheduled'|'ended'|'active', label: string, pillClass: string, visibleToParticipants: boolean}}
 */
export function getMissionStatus(mission, todayIso) {
  if (!mission.active) {
    return { code: 'paused', label: 'Pausada', pillClass: 'pill--neutral', visibleToParticipants: false };
  }
  if (mission.startDate && todayIso < mission.startDate) {
    return { code: 'scheduled', label: 'Agendada', pillClass: 'pill--yellow', visibleToParticipants: false };
  }
  if (mission.endDate && todayIso > mission.endDate) {
    return { code: 'ended', label: 'Encerrada', pillClass: 'pill--neutral', visibleToParticipants: false };
  }
  return { code: 'active', label: 'Ativa', pillClass: 'pill--blue', visibleToParticipants: true };
}

/**
 * Verifica se um check-in pertence ao ciclo vigente de uma missão.
 * Missões de check único com validade preservam a marcação durante toda a janela (mesmo virando a semana).
 * @param {{weekKey: string, dateStr: string}} checkin
 * @param {{trackingMode?: string, startDate?: string, endDate?: string}} mission
 * @param {string} currentWeekKey
 * @returns {boolean}
 */
export function isCheckinInMissionCycle(checkin, mission, currentWeekKey) {
  if (mission.trackingMode === 'single' && (mission.startDate || mission.endDate)) {
    const afterStart = !mission.startDate || checkin.dateStr >= mission.startDate;
    const beforeEnd = !mission.endDate || checkin.dateStr <= mission.endDate;
    return afterStart && beforeEnd;
  }
  return checkin.weekKey === currentWeekKey;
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

/**
 * Converte YYYY-MM-DD para milissegundos UTC ao meio-dia (evita desvios de fuso/horário de verão).
 * @param {string} isoDate
 * @returns {number | null}
 */
function parseIsoUtcNoon(isoDate) {
  const [year, month, day] = String(isoDate || '').split('-').map(Number);
  if (!year || !month || !day) return null;
  return Date.UTC(year, month - 1, day, 12, 0, 0);
}

/**
 * Soma ou subtrai dias em uma data no formato YYYY-MM-DD.
 * @param {string} isoDate
 * @param {number} days
 * @returns {string}
 */
export function addDaysIso(isoDate, days) {
  const [year, month, day] = String(isoDate || '').split('-').map(Number);
  if (!year || !month || !day) return '';
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + Number(days || 0));
  return toIsoDate(date);
}

/**
 * Formata uma data YYYY-MM-DD de forma compacta (DD/MM).
 * @param {string} isoDate
 * @returns {string}
 */
export function formatDayMonthBr(isoDate) {
  const [, month, day] = String(isoDate || '').split('-');
  if (!day || !month) return '';
  return `${day}/${month}`;
}

/**
 * Verifica se um par de datas corresponde exatamente a uma semana fechada (Segunda a Domingo).
 * @param {string} startIso
 * @param {string} endIso
 * @returns {boolean}
 */
export function isMondayToSunday(startIso, endIso) {
  if (!startIso || !endIso) return false;
  const [year, month, day] = String(startIso).split('-').map(Number);
  if (!year || !month || !day) return false;
  const startDate = new Date(year, month - 1, day);
  if (startDate.getDay() !== 1) return false;
  return addDaysIso(startIso, 6) === endIso;
}

/**
 * Gera a lista ordenada de semanas da jornada a partir da segunda-feira inicial.
 * @param {string} startMondayIso
 * @param {number} totalWeeks
 * @returns {Array<{weekNumber: number, startDate: string, endDate: string, label: string, shortLabel: string, monthKey: string}>}
 */
export function getJourneyWeeks(startMondayIso, totalWeeks = 11) {
  const weeks = [];
  for (let i = 0; i < totalWeeks; i += 1) {
    const startDate = addDaysIso(startMondayIso, i * 7);
    const endDate = addDaysIso(startDate, 6);
    const rangeText = `${formatDayMonthBr(startDate)} – ${formatDayMonthBr(endDate)}`;
    weeks.push({
      weekNumber: i + 1,
      startDate,
      endDate,
      label: `Semana ${i + 1} (${rangeText})`,
      shortLabel: `Semana ${i + 1} • ${rangeText}`,
      monthKey: startDate.slice(0, 7),
    });
  }
  return weeks;
}

/**
 * Retorna o número da semana da jornada (1-based) se o intervalo for Seg–Dom alinhado ao início.
 * @param {string} startIso
 * @param {string} endIso
 * @param {string} startMondayIso
 * @returns {number | null}
 */
export function getJourneyWeekNumber(startIso, endIso, startMondayIso) {
  if (!isMondayToSunday(startIso, endIso)) return null;
  const baseMs = parseIsoUtcNoon(startMondayIso);
  const startMs = parseIsoUtcNoon(startIso);
  if (baseMs === null || startMs === null) return null;
  const diffDays = Math.round((startMs - baseMs) / 86400000);
  if (diffDays < 0 || diffDays % 7 !== 0) return null;
  return diffDays / 7 + 1;
}

/**
 * Indica se uma missão semanal possui calendário especial (fora de uma janela padrão Seg–Dom).
 * @param {{type: string, startDate?: string, endDate?: string}} mission
 * @returns {boolean}
 */
export function isSpecialMission(mission) {
  return mission.type === 'weekly' && !isMondayToSunday(mission.startDate || '', mission.endDate || '');
}

/**
 * Formata uma chave YYYY-MM para rótulo curto em português (ex.: "Dez/26").
 * @param {string} monthKey
 * @returns {string}
 */
export function formatMonthYearBr(monthKey) {
  const [year, monthStr] = String(monthKey || '').split('-');
  const monthIndex = Number(monthStr) - 1;
  if (!year || Number.isNaN(monthIndex) || !MONTH_SHORT[monthIndex]) return monthKey;
  const short = MONTH_SHORT[monthIndex];
  const capitalized = short.charAt(0).toUpperCase() + short.slice(1);
  return `${capitalized}/${year.slice(-2)}`;
}
