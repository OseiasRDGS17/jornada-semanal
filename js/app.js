import { AppConfig } from './config.js';
import { DataService } from './dataService.js';
import {
  formatPhoneBr,
  getCurrentWeekDays,
  getWeekEnd,
  getWeekKey,
  toIsoDate,
} from './dateUtils.js';
import { UIController } from './uiController.js';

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
  },
};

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
      const [missions, allCheckins, todayReading] = await Promise.all([
        dataService.getMissions({ includeInactive: false, todayIso }),
        dataService.getAllCheckins(),
        dataService.getDailyReading(todayIso),
      ]);
      appState.activeMissions = missions;
      const userCheckins = allCheckins.filter(
        (c) => c.participantId === appState.participant.id,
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
      const [tokens, missions, readings] = await Promise.all([
        dataService.getTokens(),
        dataService.getMissions({ includeInactive: true, todayIso }),
        dataService.getAllDailyReadings(),
      ]);
      appState.adminCache = { tokens, missions, readings };
      ui.renderAdminView({ tokens, missions, readings }, todayIso);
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

  // Alternância dinâmica do formulário de missão (formato e preenchimento semanal automático)
  document.getElementById('input-mission-tracking').addEventListener('change', (event) => {
    ui.syncMissionFormFields(event.currentTarget.value);
  });

  document.getElementById('input-mission-type').addEventListener('change', (event) => {
    if (appState.editingMissionId) return;
    const startInput = document.getElementById('input-mission-start');
    const endInput = document.getElementById('input-mission-end');
    if (event.currentTarget.value === 'weekly') {
      const bounds = getDefaultWeekBounds();
      startInput.value = bounds.start;
      endInput.value = bounds.end;
    } else {
      startInput.value = '';
      endInput.value = '';
    }
  });

  // Criar ou atualizar missão
  document.getElementById('mission-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const titleInput = document.getElementById('input-mission-title');
    const descInput = document.getElementById('input-mission-desc');
    const typeSelect = document.getElementById('input-mission-type');
    const trackingSelect = document.getElementById('input-mission-tracking');
    const targetInput = document.getElementById('input-mission-target');
    const startInput = document.getElementById('input-mission-start');
    const endInput = document.getElementById('input-mission-end');

    try {
      if (appState.editingMissionId) {
        await dataService.updateMission({
          missionId: appState.editingMissionId,
          title: titleInput.value,
          description: descInput.value,
          type: typeSelect.value,
          trackingMode: trackingSelect.value,
          targetDays: Number(targetInput.value),
          startDate: startInput.value,
          endDate: endInput.value,
        });
        appState.editingMissionId = null;
        ui.setMissionEditMode(null, getDefaultWeekBounds());
        ui.showToast('Missão atualizada!', 'success');
      } else {
        await dataService.createMission({
          title: titleInput.value,
          description: descInput.value,
          type: typeSelect.value,
          trackingMode: trackingSelect.value,
          targetDays: Number(targetInput.value),
          startDate: startInput.value,
          endDate: endInput.value,
        });
        ui.setMissionEditMode(null, getDefaultWeekBounds());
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
  });

  // Salvar ou atualizar leitura do dia
  document.getElementById('daily-reading-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const dateInput = document.getElementById('input-reading-date');
    const titleInput = document.getElementById('input-reading-title');
    const contentInput = document.getElementById('input-reading-content');
    const citationInput = document.getElementById('input-reading-citation');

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
        ui.showToast('Leitura atualizada!', 'success');
      } else {
        await dataService.saveDailyReading({
          readingDate: dateInput.value,
          title: titleInput.value,
          content: contentInput.value,
          citation: citationInput.value,
        });
        ui.setReadingEditMode(null, toIsoDate(new Date()));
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

  // Ações da área Admin (delegação)
  document.getElementById('admin-panel').addEventListener('click', async (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;

    const { action } = button.dataset;

    try {
      if (action === 'copy-token-link') {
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
 * Inicialização principal da aplicação.
 * @returns {Promise<void>}
 */
async function bootstrap() {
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
