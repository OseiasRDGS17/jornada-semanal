import { AppConfig } from './config.js';
import {
  formatShortWeekLabel,
  getMissionStatus,
  isCheckinInMissionCycle,
  normalizePhone,
  toIsoDate,
} from './dateUtils.js';

const KEYS = {
  missions: `${AppConfig.storagePrefix}_missions`,
  tokens: `${AppConfig.storagePrefix}_tokens`,
  participants: `${AppConfig.storagePrefix}_participants`,
  checkins: `${AppConfig.storagePrefix}_checkins`,
  dailyReadings: `${AppConfig.storagePrefix}_daily_readings`,
  session: `${AppConfig.storagePrefix}_session`,
  cutoffDate: `${AppConfig.storagePrefix}_cutoff_date`,
};

const CONFIG_PREFIX = '__CONFIG_';
const CUTOFF_TOKEN_CODE = '__CONFIG_CUTOFF__';

const SERRA_MARKER = '\n\n[SERRA]\n';

/**
 * Separa a descrição principal da conexão opcional com a Serra Gaúcha armazenada em texto.
 * @param {string} rawText
 * @returns {{description: string, serraNote: string}}
 */
function parseDescriptionAndSerra(rawText) {
  const normalized = String(rawText || '').replace(/\r\n/g, '\n');
  const markerIndex = normalized.indexOf(SERRA_MARKER);
  if (markerIndex === -1) {
    return { description: normalized.trim(), serraNote: '' };
  }
  return {
    description: normalized.slice(0, markerIndex).trim(),
    serraNote: normalized.slice(markerIndex + SERRA_MARKER.length).trim(),
  };
}

/**
 * Combina descrição e nota opcional da Serra Gaúcha em um único campo de texto para persistência.
 * @param {string} description
 * @param {string} serraNote
 * @returns {string}
 */
function combineDescriptionAndSerra(description, serraNote) {
  const cleanDesc = String(description || '').trim();
  const cleanSerra = String(serraNote || '').trim();
  if (!cleanSerra) return cleanDesc;
  return `${cleanDesc}${SERRA_MARKER}${cleanSerra}`;
}

/**
 * Gera um identificador único simples para o modo local.
 * @param {string} prefix
 * @returns {string}
 */
function generateId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Lê e desserializa um valor do localStorage com fallback seguro.
 * @template T
 * @param {string} key
 * @param {T} fallback
 * @returns {T}
 */
function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Salva um valor serializado no localStorage.
 * @param {string} key
 * @param {unknown} value
 * @returns {void}
 */
function writeLocal(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

/**
 * Serviço de dados híbrido: funciona imediatamente em modo local (localStorage)
 * e migra automaticamente para o Supabase quando as credenciais são preenchidas em config.js.
 */
export class DataService {
  constructor() {
    this.supabase = null;
    this.cloudMode = false;
  }

  /**
   * Inicializa o cliente Supabase (se configurado) ou prepara os dados iniciais locais.
   * @returns {Promise<void>}
   */
  async init() {
    if (AppConfig.supabaseUrl && AppConfig.supabaseAnonKey) {
      const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
      this.supabase = createClient(AppConfig.supabaseUrl, AppConfig.supabaseAnonKey);
      this.cloudMode = true;
      return;
    }

    this.cloudMode = false;
    this.#seedLocalDataIfNeeded();
  }

  /**
   * Indica se o aplicativo está conectado ao Supabase na nuvem.
   * @returns {boolean}
   */
  isCloudMode() {
    return this.cloudMode;
  }

  /**
   * Cria missões e token de exemplo no primeiro uso em modo local.
   * @returns {void}
   */
  #seedLocalDataIfNeeded() {
    if (!localStorage.getItem(KEYS.missions)) {
      writeLocal(KEYS.missions, AppConfig.defaultMissions);
    }

    if (!localStorage.getItem(KEYS.tokens)) {
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 14);
      writeLocal(KEYS.tokens, [
        {
          id: generateId('tok'),
          code: AppConfig.defaultTokenCode,
          expiresAt: expiresAt.toISOString(),
          active: true,
        },
      ]);
    }

    if (!localStorage.getItem(KEYS.participants)) {
      writeLocal(KEYS.participants, []);
    }

    if (!localStorage.getItem(KEYS.checkins)) {
      writeLocal(KEYS.checkins, []);
    }

    if (!localStorage.getItem(KEYS.dailyReadings)) {
      writeLocal(KEYS.dailyReadings, [
        {
          id: generateId('read'),
          readingDate: toIsoDate(new Date()),
          title: AppConfig.defaultDailyReading.title,
          content: AppConfig.defaultDailyReading.content,
          citation: AppConfig.defaultDailyReading.citation,
        },
      ]);
    }
  }

  /**
   * Recupera a sessão atual do participante salva no navegador.
   * @returns {{id: string, phone: string, nickname: string} | null}
   */
  getSession() {
    return readLocal(KEYS.session, null);
  }

  /**
   * Encerra a sessão local do participante.
   * @returns {void}
   */
  clearSession() {
    localStorage.removeItem(KEYS.session);
  }

  /**
   * Valida se um token de acesso existe, está ativo e dentro da validade.
   * @param {string} rawCode
   * @returns {Promise<{valid: boolean, reason?: string}>}
   */
  async validateToken(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code || code.startsWith(CONFIG_PREFIX)) {
      return { valid: false, reason: 'Informe o código de acesso recebido no WhatsApp.' };
    }

    if (this.cloudMode) {
      const { data, error } = await this.supabase
        .from('access_tokens')
        .select('id, code, expires_at, active')
        .eq('code', code)
        .maybeSingle();

      if (error) {
        return { valid: false, reason: 'Não foi possível validar o código agora. Tente novamente.' };
      }
      if (!data || !data.active) {
        return { valid: false, reason: 'Código de acesso não encontrado ou desativado.' };
      }
      if (data.expires_at && new Date(data.expires_at) < new Date()) {
        return { valid: false, reason: 'Este código expirou. Peça o novo link no grupo.' };
      }
      return { valid: true };
    }

    const tokens = readLocal(KEYS.tokens, []);
    const found = tokens.find((item) => item.code.toUpperCase() === code);
    if (!found || !found.active) {
      return { valid: false, reason: `Código inválido. No modo local, use "${AppConfig.defaultTokenCode}" ou crie um na aba Organizar.` };
    }
    if (found.expiresAt && new Date(found.expiresAt) < new Date()) {
      return { valid: false, reason: 'Este código expirou. Peça o novo link no grupo.' };
    }
    return { valid: true };
  }

  /**
   * Realiza o acesso do participante validando o token e evitando duplicidade pelo celular.
   * @param {{tokenCode: string, phone: string, nickname: string}} params
   * @returns {Promise<{id: string, phone: string, nickname: string}>}
   */
  async loginParticipant({ tokenCode, phone, nickname }) {
    const tokenCheck = await this.validateToken(tokenCode);
    if (!tokenCheck.valid) {
      throw new Error(tokenCheck.reason);
    }

    const normalized = normalizePhone(phone);
    if (normalized.length < 10 || normalized.length > 11) {
      throw new Error('Informe um celular válido com DDD (10 ou 11 dígitos, ex.: (51) 99999-9999).');
    }

    const cleanNickname = String(nickname || '').trim();

    if (this.cloudMode) {
      const { data: existing, error: selectErr } = await this.supabase
        .from('participants')
        .select('id, phone, nickname')
        .eq('phone', normalized)
        .maybeSingle();

      if (selectErr) throw new Error('Erro ao consultar cadastro no servidor.');

      let participant = existing;
      if (!participant) {
        const { data: created, error: insertErr } = await this.supabase
          .from('participants')
          .insert({ phone: normalized, nickname: cleanNickname })
          .select('id, phone, nickname')
          .single();

        if (insertErr) throw new Error('Erro ao registrar participante.');
        participant = created;
      } else if (cleanNickname && cleanNickname !== participant.nickname) {
        const { data: updated } = await this.supabase
          .from('participants')
          .update({ nickname: cleanNickname })
          .eq('id', participant.id)
          .select('id, phone, nickname')
          .single();
        if (updated) participant = updated;
      }

      writeLocal(KEYS.session, participant);
      return participant;
    }

    const participants = readLocal(KEYS.participants, []);
    let participant = participants.find((p) => p.phone === normalized);

    if (!participant) {
      participant = {
        id: generateId('usr'),
        phone: normalized,
        nickname: cleanNickname,
      };
      participants.push(participant);
    } else if (cleanNickname) {
      participant.nickname = cleanNickname;
    }

    writeLocal(KEYS.participants, participants);
    writeLocal(KEYS.session, participant);
    return participant;
  }

  /**
   * Lista as missões cadastradas juntamente com seus incentivos vinculados e janela de validade.
   * @param {{includeInactive?: boolean, todayIso?: string}} [options]
   * @returns {Promise<Array<{id: string, title: string, description: string, type: 'weekly'|'fixed', trackingMode: 'daily'|'single', targetDays: number, startDate: string, endDate: string, active: boolean, encouragements: Array<{id: string, text: string, citation: string}>}>>}
   */
  async getMissions({ includeInactive = false, todayIso = toIsoDate(new Date()) } = {}) {
    if (this.cloudMode) {
      let query = this.supabase
        .from('missions')
        .select('*, mission_encouragements(id, text, citation)')
        .order('created_at', { ascending: true });

      if (!includeInactive) {
        query = query.eq('active', true);
      }

      const { data, error } = await query;
      if (error) throw new Error('Não foi possível carregar as missões.');

      const normalized = (data || []).map((row) => {
        const trackingMode = row.tracking_mode === 'single' ? 'single' : 'daily';
        const parsed = parseDescriptionAndSerra(row.description);
        return {
          id: row.id,
          title: row.title,
          description: parsed.description,
          serraNote: parsed.serraNote,
          type: row.type,
          trackingMode,
          targetDays: trackingMode === 'single' ? 1 : row.target_days || 7,
          startDate: row.start_date || '',
          endDate: row.end_date || '',
          active: row.active,
          encouragements: (row.mission_encouragements || []).map((enc) => ({
            id: enc.id,
            text: enc.text,
            citation: enc.citation || '',
          })),
        };
      });

      return includeInactive
        ? normalized
        : normalized.filter((m) => getMissionStatus(m, todayIso).visibleToParticipants);
    }

    const missions = readLocal(KEYS.missions, []).map((m) => {
      const trackingMode = m.trackingMode === 'single' ? 'single' : 'daily';
      const parsed = m.serraNote
        ? { description: m.description || '', serraNote: m.serraNote }
        : parseDescriptionAndSerra(m.description);
      return {
        ...m,
        description: parsed.description,
        serraNote: parsed.serraNote,
        trackingMode,
        targetDays: trackingMode === 'single' ? 1 : m.targetDays || 7,
        startDate: m.startDate || '',
        endDate: m.endDate || '',
        encouragements: Array.isArray(m.encouragements) ? m.encouragements : [],
      };
    });

    return includeInactive
      ? missions
      : missions.filter((m) => getMissionStatus(m, todayIso).visibleToParticipants);
  }

  /**
   * Busca todos os registros de check-in armazenados (usado em missões especiais e no gráfico semanal).
   * @returns {Promise<Array<{id?: string, participantId: string, missionId: string, weekKey: string, dateStr: string}>>}
   */
  async getAllCheckins() {
    if (this.cloudMode) {
      const { data, error } = await this.supabase
        .from('checkins')
        .select('id, participant_id, mission_id, week_key, checkin_date');

      if (error) throw new Error('Não foi possível carregar os registros.');

      return (data || []).map((row) => ({
        id: row.id,
        participantId: row.participant_id,
        missionId: row.mission_id,
        weekKey: row.week_key,
        dateStr: row.checkin_date,
      }));
    }

    return readLocal(KEYS.checkins, []);
  }

  /**
   * Busca todos os registros de check-in de uma semana específica.
   * @param {string} weekKey
   * @returns {Promise<Array<{participantId: string, missionId: string, weekKey: string, dateStr: string}>>}
   */
  async getWeekCheckins(weekKey) {
    if (this.cloudMode) {
      const { data, error } = await this.supabase
        .from('checkins')
        .select('participant_id, mission_id, week_key, checkin_date')
        .eq('week_key', weekKey);

      if (error) throw new Error('Não foi possível carregar os registros da semana.');

      return (data || []).map((row) => ({
        participantId: row.participant_id,
        missionId: row.mission_id,
        weekKey: row.week_key,
        dateStr: row.checkin_date,
      }));
    }

    const checkins = readLocal(KEYS.checkins, []);
    return checkins.filter((c) => c.weekKey === weekKey);
  }

  /**
   * Marca ou desmarca a realização de uma missão em um dia específico.
   * @param {{participantId: string, missionId: string, weekKey: string, dateStr: string}} params
   * @returns {Promise<boolean>} Retorna true se ficou marcado, false se foi desmarcado.
   */
  async toggleCheckin({ participantId, missionId, weekKey, dateStr }) {
    if (this.cloudMode) {
      const { data: existing, error: selectErr } = await this.supabase
        .from('checkins')
        .select('id')
        .eq('participant_id', participantId)
        .eq('mission_id', missionId)
        .eq('checkin_date', dateStr)
        .maybeSingle();

      if (selectErr) throw new Error('Erro ao atualizar marcação.');

      if (existing) {
        const { error: delErr } = await this.supabase
          .from('checkins')
          .delete()
          .eq('id', existing.id);
        if (delErr) throw new Error('Erro ao desmarcar dia.');
        return false;
      }

      const { error: insErr } = await this.supabase.from('checkins').insert({
        participant_id: participantId,
        mission_id: missionId,
        week_key: weekKey,
        checkin_date: dateStr,
      });
      if (insErr) throw new Error('Erro ao registrar dia.');
      return true;
    }

    const checkins = readLocal(KEYS.checkins, []);
    const existingIndex = checkins.findIndex(
      (c) =>
        c.participantId === participantId &&
        c.missionId === missionId &&
        c.dateStr === dateStr,
    );

    if (existingIndex >= 0) {
      checkins.splice(existingIndex, 1);
      writeLocal(KEYS.checkins, checkins);
      return false;
    }

    checkins.push({ participantId, missionId, weekKey, dateStr });
    writeLocal(KEYS.checkins, checkins);
    return true;
  }

  /**
   * Marca ou desmarca uma missão de check único dentro do seu ciclo de validade.
   * @param {{participantId: string, mission: {id: string, trackingMode?: string, startDate?: string, endDate?: string}, weekKey: string, todayIso: string}} params
   * @returns {Promise<boolean>}
   */
  async toggleSingleMissionCheckin({ participantId, mission, weekKey, todayIso }) {
    if (this.cloudMode) {
      const { data: existingRows, error: selectErr } = await this.supabase
        .from('checkins')
        .select('id, week_key, checkin_date')
        .eq('participant_id', participantId)
        .eq('mission_id', mission.id);

      if (selectErr) throw new Error('Erro ao consultar marcação da missão.');

      const matchingIds = (existingRows || [])
        .filter((row) =>
          isCheckinInMissionCycle(
            { weekKey: row.week_key, dateStr: row.checkin_date },
            mission,
            weekKey,
          ),
        )
        .map((row) => row.id);

      if (matchingIds.length > 0) {
        const { error: delErr } = await this.supabase
          .from('checkins')
          .delete()
          .in('id', matchingIds);
        if (delErr) throw new Error('Erro ao desmarcar missão.');
        return false;
      }

      const { error: insErr } = await this.supabase.from('checkins').insert({
        participant_id: participantId,
        mission_id: mission.id,
        week_key: weekKey,
        checkin_date: todayIso,
      });
      if (insErr) throw new Error('Erro ao registrar missão.');
      return true;
    }

    const checkins = readLocal(KEYS.checkins, []);
    const remaining = checkins.filter(
      (c) =>
        !(
          c.participantId === participantId &&
          c.missionId === mission.id &&
          isCheckinInMissionCycle(c, mission, weekKey)
        ),
    );

    if (remaining.length < checkins.length) {
      writeLocal(KEYS.checkins, remaining);
      return false;
    }

    checkins.push({
      participantId,
      missionId: mission.id,
      weekKey,
      dateStr: todayIso,
    });
    writeLocal(KEYS.checkins, checkins);
    return true;
  }

  /**
   * Obtém a data de corte opcional (YYYY-MM-DD) usada para contabilizar registros oficiais.
   * @returns {Promise<string>}
   */
  async getCutoffDate() {
    if (this.cloudMode) {
      const { data, error } = await this.supabase
        .from('access_tokens')
        .select('expires_at')
        .eq('code', CUTOFF_TOKEN_CODE)
        .maybeSingle();

      if (error || !data?.expires_at) return '';
      return String(data.expires_at).slice(0, 10);
    }

    return String(readLocal(KEYS.cutoffDate, '') || '');
  }

  /**
   * Salva ou remove a data de corte oficial sem apagar nenhum registro histórico.
   * @param {string} isoDate
   * @returns {Promise<string>}
   */
  async setCutoffDate(isoDate) {
    const cleanDate = String(isoDate || '').trim();
    if (cleanDate && !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      throw new Error('Informe uma data de corte válida.');
    }

    if (this.cloudMode) {
      if (!cleanDate) {
        const { error } = await this.supabase
          .from('access_tokens')
          .delete()
          .eq('code', CUTOFF_TOKEN_CODE);
        if (error) throw new Error('Não foi possível limpar a data de corte.');
        return '';
      }

      const { error } = await this.supabase
        .from('access_tokens')
        .upsert(
          {
            code: CUTOFF_TOKEN_CODE,
            expires_at: `${cleanDate}T00:00:00.000Z`,
            active: false,
          },
          { onConflict: 'code' },
        );
      if (error) throw new Error('Não foi possível salvar a data de corte.');
      return cleanDate;
    }

    if (!cleanDate) {
      localStorage.removeItem(KEYS.cutoffDate);
      return '';
    }
    writeLocal(KEYS.cutoffDate, cleanDate);
    return cleanDate;
  }

  /**
   * Calcula o resumo coletivo anônimo da semana e a evolução semanal de participantes únicos.
   * @param {string} weekKey
   * @param {string} [todayIso]
   * @returns {Promise<{activeParticipants: number, totalCheckins: number, cutoffDate: string, missions: Array, weeklyEvolution: Array<{weekKey: string, label: string, participantsCount: number, isCurrentWeek: boolean}>}>}
   */
  async getCollectiveSummary(weekKey, todayIso = toIsoDate(new Date())) {
    const [missions, allCheckins, cutoffDate] = await Promise.all([
      this.getMissions({ includeInactive: false, todayIso }),
      this.getAllCheckins(),
      this.getCutoffDate(),
    ]);

    const effectiveCheckins = cutoffDate
      ? allCheckins.filter((c) => c.dateStr >= cutoffDate)
      : allCheckins;

    const currentWeekCheckins = effectiveCheckins.filter((c) => c.weekKey === weekKey);
    const activeParticipantIds = new Set(currentWeekCheckins.map((c) => c.participantId));

    const missionStats = missions.map((mission) => {
      const missionCheckins = effectiveCheckins.filter(
        (c) =>
          c.missionId === mission.id && isCheckinInMissionCycle(c, mission, weekKey),
      );
      const countByParticipant = new Map();

      for (const item of missionCheckins) {
        if (mission.trackingMode === 'single') {
          activeParticipantIds.add(item.participantId);
        }
        countByParticipant.set(
          item.participantId,
          (countByParticipant.get(item.participantId) || 0) + 1,
        );
      }

      let completedGoalCount = 0;
      for (const daysCount of countByParticipant.values()) {
        if (daysCount >= mission.targetDays) {
          completedGoalCount += 1;
        }
      }

      return {
        id: mission.id,
        title: mission.title,
        type: mission.type,
        trackingMode: mission.trackingMode,
        targetDays: mission.targetDays,
        participantsCount: countByParticipant.size,
        completedGoalCount,
        totalCheckins: missionCheckins.length,
      };
    });

    const participantsByWeek = new Map();
    participantsByWeek.set(weekKey, new Set());
    for (const checkin of effectiveCheckins) {
      if (!checkin.weekKey) continue;
      if (!participantsByWeek.has(checkin.weekKey)) {
        participantsByWeek.set(checkin.weekKey, new Set());
      }
      participantsByWeek.get(checkin.weekKey).add(checkin.participantId);
    }

    const weeklyEvolution = Array.from(participantsByWeek.keys())
      .sort((a, b) => a.localeCompare(b))
      .map((wk) => ({
        weekKey: wk,
        label: formatShortWeekLabel(wk),
        participantsCount: participantsByWeek.get(wk).size,
        isCurrentWeek: wk === weekKey,
      }));

    return {
      activeParticipants: activeParticipantIds.size,
      totalCheckins: currentWeekCheckins.length,
      cutoffDate,
      missions: missionStats,
      weeklyEvolution,
    };
  }

  /**
   * Lista os tokens de acesso cadastrados (uso do organizador), ignorando registros internos de configuração.
   * @returns {Promise<Array<{id: string, code: string, expiresAt: string, active: boolean}>>}
   */
  async getTokens() {
    if (this.cloudMode) {
      const { data, error } = await this.supabase
        .from('access_tokens')
        .select('id, code, expires_at, active')
        .order('created_at', { ascending: false });

      if (error) throw new Error('Não foi possível listar os tokens.');

      return (data || [])
        .filter((row) => !String(row.code || '').startsWith(CONFIG_PREFIX))
        .map((row) => ({
          id: row.id,
          code: row.code,
          expiresAt: row.expires_at,
          active: row.active,
        }));
    }

    return readLocal(KEYS.tokens, []).filter(
      (tok) => !String(tok.code || '').startsWith(CONFIG_PREFIX),
    );
  }

  /**
   * Cria um novo token de acesso com validade em dias.
   * @param {{code: string, validDays: number}} params
   * @returns {Promise<{id: string, code: string, expiresAt: string, active: boolean}>}
   */
  async createToken({ code, validDays }) {
    const cleanCode = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
    if (cleanCode.length < 3 || cleanCode.startsWith(CONFIG_PREFIX)) {
      throw new Error('Informe um código válido com pelo menos 3 caracteres.');
    }

    const days = Math.max(1, Math.min(90, Number(validDays) || 7));
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + days);

    if (this.cloudMode) {
      const { data, error } = await this.supabase
        .from('access_tokens')
        .insert({
          code: cleanCode,
          expires_at: expiresAt.toISOString(),
          active: true,
        })
        .select('id, code, expires_at, active')
        .single();

      if (error) throw new Error('Não foi possível criar o token (verifique se o código já existe).');
      return {
        id: data.id,
        code: data.code,
        expiresAt: data.expires_at,
        active: data.active,
      };
    }

    const tokens = readLocal(KEYS.tokens, []);
    if (tokens.some((t) => t.code.toUpperCase() === cleanCode)) {
      throw new Error('Já existe um token com esse código.');
    }

    const created = {
      id: generateId('tok'),
      code: cleanCode,
      expiresAt: expiresAt.toISOString(),
      active: true,
    };
    tokens.unshift(created);
    writeLocal(KEYS.tokens, tokens);
    return created;
  }

  /**
   * Atualiza um token (prorroga validade em dias e/ou ativa/desativa).
   * @param {{tokenId: string, active?: boolean, extendDays?: number}} params
   * @returns {Promise<void>}
   */
  async updateToken({ tokenId, active, extendDays }) {
    const daysToAdd = Number(extendDays);

    if (this.cloudMode) {
      if (daysToAdd > 0) {
        const { data: current, error: fetchErr } = await this.supabase
          .from('access_tokens')
          .select('expires_at')
          .eq('id', tokenId)
          .single();
        if (fetchErr) throw new Error('Não foi possível localizar o token.');

        const baseDate =
          current?.expires_at && new Date(current.expires_at) > new Date()
            ? new Date(current.expires_at)
            : new Date();
        baseDate.setDate(baseDate.getDate() + daysToAdd);

        const { error: updErr } = await this.supabase
          .from('access_tokens')
          .update({ expires_at: baseDate.toISOString(), active: true })
          .eq('id', tokenId);
        if (updErr) throw new Error('Não foi possível prorrogar o token.');
        return;
      }

      if (typeof active === 'boolean') {
        const { error } = await this.supabase
          .from('access_tokens')
          .update({ active })
          .eq('id', tokenId);
        if (error) throw new Error('Não foi possível atualizar o status do token.');
      }
      return;
    }

    const tokens = readLocal(KEYS.tokens, []);
    const updated = tokens.map((t) => {
      if (t.id !== tokenId) return t;
      if (daysToAdd > 0) {
        const baseDate =
          t.expiresAt && new Date(t.expiresAt) > new Date()
            ? new Date(t.expiresAt)
            : new Date();
        baseDate.setDate(baseDate.getDate() + daysToAdd);
        return { ...t, expiresAt: baseDate.toISOString(), active: true };
      }
      if (typeof active === 'boolean') {
        return { ...t, active };
      }
      return t;
    });
    writeLocal(KEYS.tokens, updated);
  }

  /**
   * Desativa um token de acesso.
   * @param {string} tokenId
   * @returns {Promise<void>}
   */
  async revokeToken(tokenId) {
    return this.updateToken({ tokenId, active: false });
  }

  /**
   * Cria uma nova missão semanal ou fixa com modo diário/check único e janela de validade opcional.
   * @param {{title: string, description: string, serraNote?: string, type: 'weekly'|'fixed', trackingMode?: 'daily'|'single', targetDays: number, startDate?: string, endDate?: string}} params
   * @returns {Promise<void>}
   */
  async createMission({
    title,
    description,
    serraNote = '',
    type,
    trackingMode = 'daily',
    targetDays,
    startDate = '',
    endDate = '',
  }) {
    const cleanTitle = String(title || '').trim();
    if (cleanTitle.length < 3) {
      throw new Error('Informe um título com pelo menos 3 caracteres.');
    }

    const cleanDesc = String(description || '').trim();
    const cleanSerra = String(serraNote || '').trim();
    const storedDesc = combineDescriptionAndSerra(cleanDesc, cleanSerra);
    const safeType = type === 'fixed' ? 'fixed' : 'weekly';
    const safeTracking = trackingMode === 'single' ? 'single' : 'daily';
    const safeTarget = safeTracking === 'single' ? 1 : Math.max(1, Math.min(7, Number(targetDays) || 7));
    const safeStart = String(startDate || '').trim() || null;
    const safeEnd = String(endDate || '').trim() || null;

    if (safeStart && safeEnd && safeEnd < safeStart) {
      throw new Error('A data final não pode ser anterior à data inicial.');
    }

    if (this.cloudMode) {
      const { error } = await this.supabase.from('missions').insert({
        title: cleanTitle,
        description: storedDesc,
        type: safeType,
        tracking_mode: safeTracking,
        target_days: safeTarget,
        start_date: safeStart,
        end_date: safeEnd,
        active: true,
      });
      if (error) throw new Error('Erro ao cadastrar missão.');
      return;
    }

    const missions = readLocal(KEYS.missions, []);
    missions.push({
      id: generateId(safeType),
      title: cleanTitle,
      description: cleanDesc,
      serraNote: cleanSerra,
      type: safeType,
      trackingMode: safeTracking,
      targetDays: safeTarget,
      startDate: safeStart || '',
      endDate: safeEnd || '',
      active: true,
      encouragements: [],
    });
    writeLocal(KEYS.missions, missions);
  }

  /**
   * Atualiza os dados de uma missão existente preservando marcações e incentivos.
   * @param {{missionId: string, title: string, description: string, serraNote?: string, type: 'weekly'|'fixed', trackingMode?: 'daily'|'single', targetDays: number, startDate?: string, endDate?: string}} params
   * @returns {Promise<void>}
   */
  async updateMission({
    missionId,
    title,
    description,
    serraNote = '',
    type,
    trackingMode = 'daily',
    targetDays,
    startDate = '',
    endDate = '',
  }) {
    const cleanTitle = String(title || '').trim();
    if (cleanTitle.length < 3) {
      throw new Error('Informe um título com pelo menos 3 caracteres.');
    }

    const cleanDesc = String(description || '').trim();
    const cleanSerra = String(serraNote || '').trim();
    const storedDesc = combineDescriptionAndSerra(cleanDesc, cleanSerra);
    const safeType = type === 'fixed' ? 'fixed' : 'weekly';
    const safeTracking = trackingMode === 'single' ? 'single' : 'daily';
    const safeTarget = safeTracking === 'single' ? 1 : Math.max(1, Math.min(7, Number(targetDays) || 7));
    const safeStart = String(startDate || '').trim() || null;
    const safeEnd = String(endDate || '').trim() || null;

    if (safeStart && safeEnd && safeEnd < safeStart) {
      throw new Error('A data final não pode ser anterior à data inicial.');
    }

    if (this.cloudMode) {
      const { error } = await this.supabase
        .from('missions')
        .update({
          title: cleanTitle,
          description: storedDesc,
          type: safeType,
          tracking_mode: safeTracking,
          target_days: safeTarget,
          start_date: safeStart,
          end_date: safeEnd,
        })
        .eq('id', missionId);
      if (error) throw new Error('Erro ao atualizar missão.');
      return;
    }

    const missions = readLocal(KEYS.missions, []);
    const updated = missions.map((m) =>
      m.id === missionId
        ? {
            ...m,
            title: cleanTitle,
            description: cleanDesc,
            serraNote: cleanSerra,
            type: safeType,
            trackingMode: safeTracking,
            targetDays: safeTarget,
            startDate: safeStart || '',
            endDate: safeEnd || '',
          }
        : m,
    );
    writeLocal(KEYS.missions, updated);
  }

  /**
   * Atualiza apenas as datas de início e fim de uma missão (usado pelo ordenador semanal).
   * @param {string} missionId
   * @param {string} startDate
   * @param {string} endDate
   * @returns {Promise<void>}
   */
  async updateMissionDates(missionId, startDate, endDate) {
    const safeStart = String(startDate || '').trim() || null;
    const safeEnd = String(endDate || '').trim() || null;

    if (this.cloudMode) {
      const { error } = await this.supabase
        .from('missions')
        .update({ start_date: safeStart, end_date: safeEnd })
        .eq('id', missionId);
      if (error) throw new Error('Erro ao atualizar datas da missão.');
      return;
    }

    const missions = readLocal(KEYS.missions, []);
    const updated = missions.map((m) =>
      m.id === missionId
        ? { ...m, startDate: safeStart || '', endDate: safeEnd || '' }
        : m,
    );
    writeLocal(KEYS.missions, updated);
  }

  /**
   * Adiciona uma frase de incentivo com citação a uma missão específica.
   * @param {{missionId: string, text: string, citation: string}} params
   * @returns {Promise<void>}
   */
  async addMissionEncouragement({ missionId, text, citation }) {
    const cleanText = String(text || '').trim();
    const cleanCitation = String(citation || '').trim();
    if (cleanText.length < 3) {
      throw new Error('Informe a frase de incentivo (pelo menos 3 caracteres).');
    }

    if (this.cloudMode) {
      const { error } = await this.supabase.from('mission_encouragements').insert({
        mission_id: missionId,
        text: cleanText,
        citation: cleanCitation,
      });
      if (error) throw new Error('Erro ao adicionar incentivo à missão.');
      return;
    }

    const missions = readLocal(KEYS.missions, []);
    const updated = missions.map((m) => {
      if (m.id !== missionId) return m;
      const list = Array.isArray(m.encouragements) ? m.encouragements : [];
      return {
        ...m,
        encouragements: [
          ...list,
          { id: generateId('enc'), text: cleanText, citation: cleanCitation },
        ],
      };
    });
    writeLocal(KEYS.missions, updated);
  }

  /**
   * Atualiza uma frase de incentivo vinculada a uma missão.
   * @param {{missionId: string, encouragementId: string, text: string, citation: string}} params
   * @returns {Promise<void>}
   */
  async updateMissionEncouragement({ missionId, encouragementId, text, citation }) {
    const cleanText = String(text || '').trim();
    const cleanCitation = String(citation || '').trim();
    if (cleanText.length < 3) {
      throw new Error('Informe a frase de incentivo (pelo menos 3 caracteres).');
    }

    if (this.cloudMode) {
      const { error } = await this.supabase
        .from('mission_encouragements')
        .update({
          text: cleanText,
          citation: cleanCitation,
        })
        .eq('id', encouragementId);
      if (error) throw new Error('Erro ao atualizar incentivo.');
      return;
    }

    const missions = readLocal(KEYS.missions, []);
    const updated = missions.map((m) => {
      if (m.id !== missionId) return m;
      const list = Array.isArray(m.encouragements) ? m.encouragements : [];
      return {
        ...m,
        encouragements: list.map((enc) =>
          enc.id === encouragementId
            ? { ...enc, text: cleanText, citation: cleanCitation }
            : enc,
        ),
      };
    });
    writeLocal(KEYS.missions, updated);
  }

  /**
   * Remove uma frase de incentivo vinculada a uma missão.
   * @param {{missionId: string, encouragementId: string}} params
   * @returns {Promise<void>}
   */
  async deleteMissionEncouragement({ missionId, encouragementId }) {
    if (this.cloudMode) {
      const { error } = await this.supabase
        .from('mission_encouragements')
        .delete()
        .eq('id', encouragementId);
      if (error) throw new Error('Erro ao remover incentivo.');
      return;
    }

    const missions = readLocal(KEYS.missions, []);
    const updated = missions.map((m) => {
      if (m.id !== missionId) return m;
      const list = Array.isArray(m.encouragements) ? m.encouragements : [];
      return {
        ...m,
        encouragements: list.filter((enc) => enc.id !== encouragementId),
      };
    });
    writeLocal(KEYS.missions, updated);
  }

  /**
   * Busca a leitura cadastrada para uma data específica (YYYY-MM-DD).
   * @param {string} dateStr
   * @returns {Promise<{id: string, readingDate: string, title: string, content: string, citation: string} | null>}
   */
  async getDailyReading(dateStr) {
    if (this.cloudMode) {
      const { data, error } = await this.supabase
        .from('daily_readings')
        .select('id, reading_date, title, content, citation')
        .eq('reading_date', dateStr)
        .maybeSingle();

      if (error || !data) return null;
      return {
        id: data.id,
        readingDate: data.reading_date,
        title: data.title || '',
        content: data.content,
        citation: data.citation || '',
      };
    }

    const readings = readLocal(KEYS.dailyReadings, []);
    return readings.find((r) => r.readingDate === dateStr) || null;
  }

  /**
   * Lista todas as leituras diárias cadastradas ordenadas por data.
   * @returns {Promise<Array<{id: string, readingDate: string, title: string, content: string, citation: string}>>}
   */
  async getAllDailyReadings() {
    if (this.cloudMode) {
      const { data, error } = await this.supabase
        .from('daily_readings')
        .select('id, reading_date, title, content, citation')
        .order('reading_date', { ascending: true });

      if (error) throw new Error('Não foi possível listar as leituras diárias.');
      return (data || []).map((row) => ({
        id: row.id,
        readingDate: row.reading_date,
        title: row.title || '',
        content: row.content,
        citation: row.citation || '',
      }));
    }

    const readings = readLocal(KEYS.dailyReadings, []);
    return [...readings].sort((a, b) => a.readingDate.localeCompare(b.readingDate));
  }

  /**
   * Cadastra ou atualiza a leitura para uma data específica.
   * @param {{readingDate: string, title: string, content: string, citation: string}} params
   * @returns {Promise<void>}
   */
  async saveDailyReading({ readingDate, title, content, citation }) {
    const cleanDate = String(readingDate || '').trim();
    const cleanContent = String(content || '').trim();
    const cleanTitle = String(title || '').trim();
    const cleanCitation = String(citation || '').trim();

    if (!cleanDate) throw new Error('Selecione a data da leitura.');
    if (cleanContent.length < 5) throw new Error('Informe o texto da leitura do dia.');

    if (this.cloudMode) {
      const { error } = await this.supabase
        .from('daily_readings')
        .upsert(
          {
            reading_date: cleanDate,
            title: cleanTitle,
            content: cleanContent,
            citation: cleanCitation,
          },
          { onConflict: 'reading_date' },
        );
      if (error) throw new Error('Erro ao salvar leitura do dia.');
      return;
    }

    const readings = readLocal(KEYS.dailyReadings, []);
    const existingIndex = readings.findIndex((r) => r.readingDate === cleanDate);
    if (existingIndex >= 0) {
      readings[existingIndex] = {
        ...readings[existingIndex],
        title: cleanTitle,
        content: cleanContent,
        citation: cleanCitation,
      };
    } else {
      readings.push({
        id: generateId('read'),
        readingDate: cleanDate,
        title: cleanTitle,
        content: cleanContent,
        citation: cleanCitation,
      });
    }
    writeLocal(KEYS.dailyReadings, readings);
  }

  /**
   * Atualiza uma leitura diária existente pelo ID (permitindo alterar inclusive a data).
   * @param {{readingId: string, readingDate: string, title: string, content: string, citation: string}} params
   * @returns {Promise<void>}
   */
  async updateDailyReading({ readingId, readingDate, title, content, citation }) {
    const cleanDate = String(readingDate || '').trim();
    const cleanContent = String(content || '').trim();
    const cleanTitle = String(title || '').trim();
    const cleanCitation = String(citation || '').trim();

    if (!cleanDate) throw new Error('Selecione a data da leitura.');
    if (cleanContent.length < 5) throw new Error('Informe o texto da leitura do dia.');

    if (this.cloudMode) {
      const { error } = await this.supabase
        .from('daily_readings')
        .update({
          reading_date: cleanDate,
          title: cleanTitle,
          content: cleanContent,
          citation: cleanCitation,
        })
        .eq('id', readingId);
      if (error) throw new Error('Erro ao atualizar leitura do dia (verifique se já existe outro registro nesta data).');
      return;
    }

    const readings = readLocal(KEYS.dailyReadings, []);
    const updated = readings.map((r) =>
      r.id === readingId
        ? {
            ...r,
            readingDate: cleanDate,
            title: cleanTitle,
            content: cleanContent,
            citation: cleanCitation,
          }
        : r,
    );
    writeLocal(KEYS.dailyReadings, updated);
  }

  /**
   * Remove uma leitura diária cadastrada.
   * @param {string} readingId
   * @returns {Promise<void>}
   */
  async deleteDailyReading(readingId) {
    if (this.cloudMode) {
      const { error } = await this.supabase
        .from('daily_readings')
        .delete()
        .eq('id', readingId);
      if (error) throw new Error('Erro ao remover leitura do dia.');
      return;
    }

    const readings = readLocal(KEYS.dailyReadings, []);
    writeLocal(
      KEYS.dailyReadings,
      readings.filter((r) => r.id !== readingId),
    );
  }

  /**
   * Ativa ou pausa uma missão.
   * @param {string} missionId
   * @param {boolean} active
   * @returns {Promise<void>}
   */
  async toggleMissionActive(missionId, active) {
    if (this.cloudMode) {
      const { error } = await this.supabase
        .from('missions')
        .update({ active })
        .eq('id', missionId);
      if (error) throw new Error('Erro ao atualizar status da missão.');
      return;
    }

    const missions = readLocal(KEYS.missions, []);
    const updated = missions.map((m) => (m.id === missionId ? { ...m, active } : m));
    writeLocal(KEYS.missions, updated);
  }

  /**
   * Remove uma missão cadastrada.
   * @param {string} missionId
   * @returns {Promise<void>}
   */
  async deleteMission(missionId) {
    if (this.cloudMode) {
      const { error } = await this.supabase.from('missions').delete().eq('id', missionId);
      if (error) throw new Error('Erro ao remover missão.');
      return;
    }

    const missions = readLocal(KEYS.missions, []);
    writeLocal(
      KEYS.missions,
      missions.filter((m) => m.id !== missionId),
    );
  }
}
