import { AppConfig } from './config.js';
import { DataService } from './dataService.js';
import {
  addDaysIso,
  formatPhoneBr,
  getCurrentWeekDays,
  getJourneyWeekNumber,
  getJourneyWeeks,
  getWeekEnd,
  getWeekKey,
  isSpecialMission,
  toIsoDate,
} from './dateUtils.js';
import { ADMIN_READINGS_PAGE_SIZE, UIController } from './uiController.js';

const dataService = new DataService();
const ui = new UIController();

const appState = {
  participant: null,
  currentView: 'auth',
  adminUnlocked: false,
  weekKey: getWeekKey(),
  weekDays: getCurrentWeekDays(),
  activeMissions: [],
  editingMissionId: null,
  editingReadingId: null,
  adminCache: {
    tokens: [],
    missions: [],
    readings: [],
    cutoffDate: '',
  },
  adminUi: {
    activeTab: 'missions',
    missionTypeFilter: 'weekly',
    missionStatusFilter: 'all',
    missionSearch: '',
    missionPage: 1,
    readingMonthFilter: 'all',
    readingSearch: '',
    readingPage: 1,
  },
};

/**
 * Re-renderiza a área de Organização a partir do cache mantendo paginação válida.
 * @returns {void}
 */
function renderAdminFromCache() {
  const todayIso = toIsoDate(new Date());
  const result = ui.renderAdminView(appState.adminCache, appState.adminUi, todayIso);
  appState.adminUi.missionPage = result.missionPage;
  appState.adminUi.readingPage = result.readingPage;
}

/**
 * Retorna a segunda e o domingo da semana atual no formato YYYY-MM-DD.
 * @returns {{start: string, end: string}}
 */
function getDefaultWeekBounds() {
  return {
    start: appState.weekKey,
    end: toIsoDate(getWeekEnd()),
  };
}

/**
 * Monta o link compartilhável contendo o token de acesso na query string.
 * @param {string} code
 * @returns {string}
 */
function buildShareLink(code) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('token', code);
  return url.toString();
}

/**
 * Carrega e renderiza os dados da visão ativa.
 * @param {'missions'|'dashboard'|'admin'} viewName
 * @returns {Promise<void>}
 */
async function loadViewData(viewName) {
  ui.setLoading(true);
  try {
    if (viewName === 'missions' && appState.participant) {
      const todayIso = toIsoDate(new Date());
      const [missions, allCheckins, todayReading, cutoffDate] = await Promise.all([
        dataService.getMissions({ includeInactive: false, todayIso }),
        dataService.getAllCheckins(),
        dataService.getDailyReading(todayIso),
        dataService.getCutoffDate(),
      ]);
      appState.activeMissions = missions;
      const userCheckins = allCheckins.filter(
        (c) =>
          c.participantId === appState.participant.id &&
          (!cutoffDate || c.dateStr >= cutoffDate),
      );
      const weeklyCount = userCheckins.filter(
        (c) => c.weekKey === appState.weekKey,
      ).length;
      ui.renderMissionsView({
        participant: appState.participant,
        missions,
        weekDays: appState.weekDays,
        userCheckins,
        weekKey: appState.weekKey,
        weeklyCount,
        todayReading,
      });
    } else if (viewName === 'dashboard') {
      const summary = await dataService.getCollectiveSummary(
        appState.weekKey,
        toIsoDate(new Date()),
      );
      ui.renderDashboardView(summary);
    } else if (viewName === 'admin' && appState.adminUnlocked) {
      const todayIso = toIsoDate(new Date());
      const [tokens, missions, readings, cutoffDate] = await Promise.all([
        dataService.getTokens(),
        dataService.getMissions({ includeInactive: true, todayIso }),
        dataService.getAllDailyReadings(),
        dataService.getCutoffDate(),
      ]);
      appState.adminCache = { tokens, missions, readings, cutoffDate };
      renderAdminFromCache();
    }
  } catch (err) {
    ui.showToast(err.message || 'Ocorreu um erro ao carregar os dados.', 'error');
  } finally {
    ui.setLoading(false);
  }
}

/**
 * Navega para uma tela específica garantindo consistência de sessão.
 * @param {'auth'|'missions'|'dashboard'|'admin'} viewName
 * @returns {Promise<void>}
 */
async function navigateTo(viewName) {
  if (viewName === 'missions' && !appState.participant) {
    appState.currentView = 'auth';
    ui.showView('auth');
    return;
  }

  appState.currentView = viewName;
  ui.showView(viewName);

  if (viewName !== 'auth') {
    await loadViewData(viewName);
  }
}

/**
 * Registra todos os eventos da aplicação usando delegação onde aplicável.
 * @returns {void}
 */
function bindEvents() {
  // Navegação por abas
  document.getElementById('main-nav').addEventListener('click', (event) => {
    const tab = event.target.closest('.nav-tab');
    if (!tab) return;
    navigateTo(tab.dataset.nav);
  });

  // Botão Sair
  document.getElementById('btn-logout').addEventListener('click', () => {
    dataService.clearSession();
    appState.participant = null;
    ui.setSessionControls(false, appState.adminUnlocked);
    ui.showToast('Sessão encerrada.');
    navigateTo('auth');
  });

  // Atalho para Admin na tela de acesso
  document.getElementById('btn-open-admin-from-auth').addEventListener('click', () => {
    navigateTo('admin');
  });

  // Máscara automática para o campo de celular
  document.getElementById('input-phone').addEventListener('input', (event) => {
    event.currentTarget.value = formatPhoneBr(event.currentTarget.value);
  });

  // Formulário de acesso (Token + Celular)
  document.getElementById('auth-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    ui.setAuthError('');

    const formData = new FormData(event.currentTarget);
    const tokenCode = String(formData.get('token') || '');
    const phone = String(formData.get('phone') || '');
    const nickname = String(formData.get('nickname') || '');

    ui.setLoading(true);
    try {
      const participant = await dataService.loginParticipant({ tokenCode, phone, nickname });
      appState.participant = participant;
      ui.setSessionControls(true, appState.adminUnlocked);
      ui.showToast('Bem-vindo(a) à Jornada da Semana!', 'success');
      await navigateTo('missions');
    } catch (err) {
      ui.setAuthError(err.message || 'Não foi possível entrar.');
    } finally {
      ui.setLoading(false);
    }
  });

  // Marcação diária ou check único de missões (delegação)
  document.getElementById('view-missions').addEventListener('click', async (event) => {
    const singleBtn = event.target.closest('[data-action="toggle-single-mission"]');
    if (singleBtn && appState.participant) {
      const mission = appState.activeMissions.find(
        (m) => m.id === singleBtn.dataset.missionId,
      );
      if (!mission) return;

      try {
        const checked = await dataService.toggleSingleMissionCheckin({
          participantId: appState.participant.id,
          mission,
          weekKey: appState.weekKey,
          todayIso: toIsoDate(new Date()),
        });
        await loadViewData('missions');
        ui.showToast(
          checked ? 'Missão concluída! Parabéns!' : 'Marcação removida.',
          checked ? 'success' : 'default',
        );
      } catch (err) {
        ui.showToast(err.message || 'Erro ao salvar marcação.', 'error');
      }
      return;
    }

    const button = event.target.closest('[data-action="toggle-checkin"]');
    if (!button || !appState.participant) return;

    const missionId = button.dataset.missionId;
    const dateStr = button.dataset.date;

    try {
      const checked = await dataService.toggleCheckin({
        participantId: appState.participant.id,
        missionId,
        weekKey: appState.weekKey,
        dateStr,
      });
      await loadViewData('missions');
      ui.showToast(checked ? 'Dia registrado! Parabéns!' : 'Marcação removida.', checked ? 'success' : 'default');
    } catch (err) {
      ui.showToast(err.message || 'Erro ao salvar marcação.', 'error');
    }
  });

  // Login do organizador (Admin)
  document.getElementById('admin-login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = document.getElementById('input-admin-passcode');
    if (input.value.trim() !== AppConfig.adminPasscode) {
      ui.setAdminError('Senha incorreta.');
      return;
    }

    ui.setAdminError('');
    input.value = '';
    appState.adminUnlocked = true;
    ui.setAdminUnlocked(true);
    ui.setSessionControls(Boolean(appState.participant), true);
    await loadViewData('admin');
  });

  // Criar token
  document.getElementById('token-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const codeInput = document.getElementById('input-new-token');
    const daysInput = document.getElementById('input-token-days');

    try {
      await dataService.createToken({
        code: codeInput.value,
        validDays: Number(daysInput.value),
      });
      codeInput.value = '';
      ui.showToast('Token criado com sucesso!', 'success');
      await loadViewData('admin');
    } catch (err) {
      ui.showToast(err.message || 'Erro ao criar token.', 'error');
    }
  });

  // Data de corte oficial (contabilização de registros)
  document.getElementById('cutoff-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const cutoffInput = document.getElementById('input-cutoff-date');
    try {
      await dataService.setCutoffDate(cutoffInput.value);
      ui.showToast('Data de corte salva!', 'success');
      await loadViewData('admin');
    } catch (err) {
      ui.showToast(err.message || 'Erro ao salvar data de corte.', 'error');
    }
  });

  document.getElementById('btn-cutoff-clear').addEventListener('click', async () => {
    try {
      await dataService.setCutoffDate('');
      ui.showToast('Data de corte removida.');
      await loadViewData('admin');
    } catch (err) {
      ui.showToast(err.message || 'Erro ao remover data de corte.', 'error');
    }
  });

  // Alternância dinâmica do formulário de missão (formato, categoria e semana da jornada)
  document.getElementById('input-mission-tracking').addEventListener('change', (event) => {
    const missionType = document.getElementById('input-mission-type').value;
    ui.syncMissionFormFields(event.currentTarget.value, missionType);
  });

  document.getElementById('input-mission-type').addEventListener('change', (event) => {
    const missionType = event.currentTarget.value;
    const trackingMode = document.getElementById('input-mission-tracking').value;
    ui.syncMissionFormFields(trackingMode, missionType);
    if (appState.editingMissionId) return;

    const startInput = document.getElementById('input-mission-start');
    const endInput = document.getElementById('input-mission-end');
    if (missionType === 'weekly') {
      const bounds = getDefaultWeekBounds();
      startInput.value = bounds.start;
      endInput.value = bounds.end;
    } else {
      startInput.value = '';
      endInput.value = '';
    }
    ui.syncMissionWeekSelectFromDates();
  });

  document.getElementById('input-mission-week').addEventListener('change', (event) => {
    const weekNumber = Number(event.currentTarget.value);
    if (!weekNumber) return;
    const weeks = getJourneyWeeks(
      AppConfig.journeyStartMonday || '2026-12-21',
      AppConfig.journeyTotalWeeks || 11,
    );
    const chosen = weeks.find((w) => w.weekNumber === weekNumber);
    if (!chosen) return;
    document.getElementById('input-mission-start').value = chosen.startDate;
    document.getElementById('input-mission-end').value = chosen.endDate;
  });

  document.getElementById('input-mission-start').addEventListener('change', () => {
    ui.syncMissionWeekSelectFromDates();
  });

  document.getElementById('input-mission-end').addEventListener('change', () => {
    ui.syncMissionWeekSelectFromDates();
  });

  // Filtros locais das sub-abas do Admin
  document.getElementById('admin-mission-status-filter').addEventListener('change', (event) => {
    appState.adminUi.missionStatusFilter = event.currentTarget.value;
    appState.adminUi.missionPage = 1;
    renderAdminFromCache();
  });

  document.getElementById('admin-mission-search').addEventListener('input', (event) => {
    appState.adminUi.missionSearch = event.currentTarget.value;
    appState.adminUi.missionPage = 1;
    renderAdminFromCache();
  });

  document.getElementById('admin-reading-search').addEventListener('input', (event) => {
    appState.adminUi.readingSearch = event.currentTarget.value;
    appState.adminUi.readingPage = 1;
    renderAdminFromCache();
  });

  document.getElementById('btn-reading-jump-today').addEventListener('click', () => {
    const todayIso = toIsoDate(new Date());
    const monthKey = todayIso.slice(0, 7);
    const allReadings = [...appState.adminCache.readings].sort((a, b) =>
      a.readingDate.localeCompare(b.readingDate),
    );
    const inMonth = allReadings.filter((r) => String(r.readingDate).startsWith(monthKey));
    const listToSearch = inMonth.length ? inMonth : allReadings;

    appState.adminUi.readingMonthFilter = inMonth.length ? monthKey : 'all';
    appState.adminUi.readingSearch = '';

    const exactIdx = listToSearch.findIndex((r) => r.readingDate >= todayIso);
    const targetIdx = exactIdx >= 0 ? exactIdx : Math.max(0, listToSearch.length - 1);
    appState.adminUi.readingPage = Math.floor(targetIdx / ADMIN_READINGS_PAGE_SIZE) + 1;
    renderAdminFromCache();
  });

  // Criar ou atualizar missão
  document.getElementById('mission-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const titleInput = document.getElementById('input-mission-title');
    const descInput = document.getElementById('input-mission-desc');
    const serraInput = document.getElementById('input-mission-serra');
    const typeSelect = document.getElementById('input-mission-type');
    const trackingSelect = document.getElementById('input-mission-tracking');
    const targetInput = document.getElementById('input-mission-target');
    const startInput = document.getElementById('input-mission-start');
    const endInput = document.getElementById('input-mission-end');
    const missionDetails = document.getElementById('mission-form-details');

    try {
      if (appState.editingMissionId) {
        await dataService.updateMission({
          missionId: appState.editingMissionId,
          title: titleInput.value,
          description: descInput.value,
          serraNote: serraInput.value,
          type: typeSelect.value,
          trackingMode: trackingSelect.value,
          targetDays: Number(targetInput.value),
          startDate: startInput.value,
          endDate: endInput.value,
        });
        appState.editingMissionId = null;
        ui.setMissionEditMode(null, getDefaultWeekBounds());
        if (missionDetails) missionDetails.open = false;
        ui.showToast('Missão atualizada!', 'success');
      } else {
        await dataService.createMission({
          title: titleInput.value,
          description: descInput.value,
          serraNote: serraInput.value,
          type: typeSelect.value,
          trackingMode: trackingSelect.value,
          targetDays: Number(targetInput.value),
          startDate: startInput.value,
          endDate: endInput.value,
        });
        if (appState.adminUi.missionTypeFilter !== 'all') {
          appState.adminUi.missionTypeFilter = typeSelect.value;
        }
        ui.setMissionEditMode(null, getDefaultWeekBounds());
        if (missionDetails) missionDetails.open = false;
        ui.showToast('Missão adicionada!', 'success');
      }
      await loadViewData('admin');
    } catch (err) {
      ui.showToast(err.message || 'Erro ao salvar missão.', 'error');
    }
  });

  document.getElementById('btn-mission-cancel').addEventListener('click', () => {
    appState.editingMissionId = null;
    ui.setMissionEditMode(null, getDefaultWeekBounds());
    const missionDetails = document.getElementById('mission-form-details');
    if (missionDetails) missionDetails.open = false;
  });

  // Salvar ou atualizar leitura do dia
  document.getElementById('daily-reading-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const dateInput = document.getElementById('input-reading-date');
    const titleInput = document.getElementById('input-reading-title');
    const contentInput = document.getElementById('input-reading-content');
    const citationInput = document.getElementById('input-reading-citation');
    const readingDetails = document.getElementById('reading-form-details');

    try {
      if (appState.editingReadingId) {
        await dataService.updateDailyReading({
          readingId: appState.editingReadingId,
          readingDate: dateInput.value,
          title: titleInput.value,
          content: contentInput.value,
          citation: citationInput.value,
        });
        appState.editingReadingId = null;
        ui.setReadingEditMode(null, toIsoDate(new Date()));
        if (readingDetails) readingDetails.open = false;
        ui.showToast('Leitura atualizada!', 'success');
      } else {
        await dataService.saveDailyReading({
          readingDate: dateInput.value,
          title: titleInput.value,
          content: contentInput.value,
          citation: citationInput.value,
        });
        ui.setReadingEditMode(null, toIsoDate(new Date()));
        if (readingDetails) readingDetails.open = false;
        ui.showToast('Leitura do dia salva!', 'success');
      }
      await loadViewData('admin');
    } catch (err) {
      ui.showToast(err.message || 'Erro ao salvar leitura do dia.', 'error');
    }
  });

  document.getElementById('btn-reading-cancel').addEventListener('click', () => {
    appState.editingReadingId = null;
    ui.setReadingEditMode(null, toIsoDate(new Date()));
    const readingDetails = document.getElementById('reading-form-details');
    if (readingDetails) readingDetails.open = false;
  });

  // Adicionar ou editar incentivo de uma missão (delegação de submit)
  document.getElementById('admin-panel').addEventListener('submit', async (event) => {
    const form = event.target.closest('[data-action="add-encouragement-form"]');
    if (!form) return;
    event.preventDefault();

    const missionId = form.dataset.missionId;
    const formData = new FormData(form);
    const encouragementId = String(formData.get('encouragementId') || '').trim();

    try {
      if (encouragementId) {
        await dataService.updateMissionEncouragement({
          missionId,
          encouragementId,
          text: String(formData.get('text') || ''),
          citation: String(formData.get('citation') || ''),
        });
        ui.showToast('Incentivo atualizado!', 'success');
      } else {
        await dataService.addMissionEncouragement({
          missionId,
          text: String(formData.get('text') || ''),
          citation: String(formData.get('citation') || ''),
        });
        ui.showToast('Incentivo adicionado à missão!', 'success');
      }
      await loadViewData('admin');
    } catch (err) {
      ui.showToast(err.message || 'Erro ao salvar incentivo.', 'error');
    }
  });

  // Ações da área Admin (delegação: sub-abas, filtros, paginação, ordenador e CRUD)
  document.getElementById('admin-panel').addEventListener('click', async (event) => {
    const subtabBtn = event.target.closest('[data-admin-tab]');
    if (subtabBtn) {
      appState.adminUi.activeTab = subtabBtn.dataset.adminTab;
      ui.setAdminTab(appState.adminUi.activeTab);
      return;
    }

    const button = event.target.closest('[data-action]');
    if (!button) return;

    const { action } = button.dataset;

    try {
      if (action === 'filter-mission-type') {
        appState.adminUi.missionTypeFilter = button.dataset.type || 'weekly';
        appState.adminUi.missionPage = 1;
        renderAdminFromCache();
      } else if (action === 'missions-prev-page') {
        appState.adminUi.missionPage = Math.max(1, appState.adminUi.missionPage - 1);
        renderAdminFromCache();
      } else if (action === 'missions-next-page') {
        appState.adminUi.missionPage += 1;
        renderAdminFromCache();
      } else if (action === 'filter-reading-month') {
        appState.adminUi.readingMonthFilter = button.dataset.month || 'all';
        appState.adminUi.readingPage = 1;
        renderAdminFromCache();
      } else if (action === 'readings-prev-page') {
        appState.adminUi.readingPage = Math.max(1, appState.adminUi.readingPage - 1);
        renderAdminFromCache();
      } else if (action === 'readings-next-page') {
        appState.adminUi.readingPage += 1;
        renderAdminFromCache();
      } else if (action === 'shift-mission-week') {
        const mission = appState.adminCache.missions.find(
          (m) => m.id === button.dataset.missionId,
        );
        if (!mission || mission.type !== 'weekly' || isSpecialMission(mission)) return;

        const direction = Number(button.dataset.direction) === -1 ? -1 : 1;
        const targetStart = addDaysIso(mission.startDate, direction * 7);
        const targetEnd = addDaysIso(mission.endDate, direction * 7);
        const startMonday = AppConfig.journeyStartMonday || '2026-12-21';
        const maxWeeks = AppConfig.journeyTotalWeeks || 11;
        const targetWeekNum = getJourneyWeekNumber(targetStart, targetEnd, startMonday);

        if (targetWeekNum !== null && (targetWeekNum < 1 || targetWeekNum > maxWeeks)) {
          return;
        }

        const occupant = appState.adminCache.missions.find(
          (m) =>
            m.id !== mission.id &&
            m.type === 'weekly' &&
            !isSpecialMission(m) &&
            m.startDate === targetStart &&
            m.endDate === targetEnd,
        );

        if (occupant) {
          await Promise.all([
            dataService.updateMissionDates(mission.id, targetStart, targetEnd),
            dataService.updateMissionDates(occupant.id, mission.startDate, mission.endDate),
          ]);
          ui.showToast('Semanas trocadas com sucesso!', 'success');
        } else {
          await dataService.updateMissionDates(mission.id, targetStart, targetEnd);
          ui.showToast(
            targetWeekNum
              ? `Missão movida para a Semana ${targetWeekNum}!`
              : 'Datas da missão atualizadas!',
            'success',
          );
        }
        await loadViewData('admin');
      } else if (action === 'copy-token-link') {
        const link = buildShareLink(button.dataset.code);
        await navigator.clipboard.writeText(link);
        ui.showToast('Link copiado! Agora é só colar no WhatsApp.', 'success');
      } else if (action === 'share-whatsapp') {
        const link = buildShareLink(button.dataset.code);
        const text = `Olá! Segue o link das nossas missões da semana (${AppConfig.appName}): ${link}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
      } else if (action === 'extend-token') {
        await dataService.updateToken({ tokenId: button.dataset.tokenId, extendDays: 7 });
        ui.showToast('Validade prorrogada em +7 dias!', 'success');
        await loadViewData('admin');
      } else if (action === 'toggle-token-active') {
        const nextActive = button.dataset.nextActive === 'true';
        await dataService.updateToken({ tokenId: button.dataset.tokenId, active: nextActive });
        ui.showToast(nextActive ? 'Token ativado!' : 'Token desativado.');
        await loadViewData('admin');
      } else if (action === 'edit-mission') {
        const mission = appState.adminCache.missions.find(
          (m) => m.id === button.dataset.missionId,
        );
        if (mission) {
          appState.editingMissionId = mission.id;
          ui.setMissionEditMode(mission);
        }
      } else if (action === 'toggle-mission-active') {
        const nextActive = button.dataset.nextActive === 'true';
        await dataService.toggleMissionActive(button.dataset.missionId, nextActive);
        ui.showToast(nextActive ? 'Missão ativada!' : 'Missão pausada.');
        await loadViewData('admin');
      } else if (action === 'delete-mission') {
        if (appState.editingMissionId === button.dataset.missionId) {
          appState.editingMissionId = null;
          ui.setMissionEditMode(null, getDefaultWeekBounds());
        }
        await dataService.deleteMission(button.dataset.missionId);
        ui.showToast('Missão removida.');
        await loadViewData('admin');
      } else if (action === 'edit-encouragement') {
        const mission = appState.adminCache.missions.find(
          (m) => m.id === button.dataset.missionId,
        );
        const encouragement = mission?.encouragements?.find(
          (e) => e.id === button.dataset.encouragementId,
        );
        const form = button
          .closest('.admin-mission-item')
          ?.querySelector('.admin-inline-enc-form');
        if (encouragement && form) {
          form.querySelector('input[name="encouragementId"]').value = encouragement.id;
          form.querySelector('[name="text"]').value = encouragement.text || '';
          form.querySelector('input[name="citation"]').value = encouragement.citation || '';
          form.querySelector('[data-role="enc-submit"]').textContent = 'Salvar incentivo';
          form
            .querySelector('[data-action="cancel-encouragement-edit"]')
            .classList.remove('is-hidden');
          form.querySelector('[name="text"]').focus();
        }
      } else if (action === 'cancel-encouragement-edit') {
        const form = button.closest('.admin-inline-enc-form');
        if (form) {
          form.reset();
          form.querySelector('input[name="encouragementId"]').value = '';
          form.querySelector('[data-role="enc-submit"]').textContent = 'Adicionar incentivo';
          button.classList.add('is-hidden');
        }
      } else if (action === 'delete-encouragement') {
        await dataService.deleteMissionEncouragement({
          missionId: button.dataset.missionId,
          encouragementId: button.dataset.encouragementId,
        });
        ui.showToast('Incentivo removido.');
        await loadViewData('admin');
      } else if (action === 'edit-reading') {
        const reading = appState.adminCache.readings.find(
          (r) => r.id === button.dataset.readingId,
        );
        if (reading) {
          appState.editingReadingId = reading.id;
          ui.setReadingEditMode(reading, toIsoDate(new Date()));
        }
      } else if (action === 'delete-reading') {
        if (appState.editingReadingId === button.dataset.readingId) {
          appState.editingReadingId = null;
          ui.setReadingEditMode(null, toIsoDate(new Date()));
        }
        await dataService.deleteDailyReading(button.dataset.readingId);
        ui.showToast('Leitura removida.');
        await loadViewData('admin');
      }
    } catch (err) {
      ui.showToast(err.message || 'Não foi possível concluir a ação.', 'error');
    }
  });
}

/**
 * Registra o Service Worker mínimo em segundo plano para permitir instalação opcional como app.
 * @returns {Promise<void>}
 */
async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
  try {
    await navigator.serviceWorker.register('./sw.js', { scope: './' });
  } catch {
    // Falha silenciosa: o app segue funcionando normalmente como site.
  }
}

/**
 * Inicialização principal da aplicação.
 * @returns {Promise<void>}
 */
async function bootstrap() {
  registerServiceWorker();
  await dataService.init();
  ui.applyConfigAndUnlock({ cloudMode: dataService.isCloudMode() });
  bindEvents();

  const readingDateInput = document.getElementById('input-reading-date');
  if (readingDateInput) {
    readingDateInput.value = toIsoDate(new Date());
  }
  ui.setMissionEditMode(null, getDefaultWeekBounds());

  const params = new URLSearchParams(window.location.search);
  const urlToken = params.get('token');
  if (urlToken) {
    ui.prefillToken(urlToken.toUpperCase(), true);
  } else if (!dataService.isCloudMode()) {
    ui.prefillToken(AppConfig.defaultTokenCode, false);
  }

  const savedSession = dataService.getSession();
  if (savedSession) {
    appState.participant = savedSession;
    ui.setSessionControls(true, false);
    await navigateTo('missions');
  } else {
    ui.setSessionControls(false, false);
    await navigateTo('auth');
  }
}

bootstrap();
