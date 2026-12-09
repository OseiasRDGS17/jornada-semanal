import { AppConfig } from './config.js';
import { DataService } from './dataService.js';
import { getCurrentWeekDays, getWeekKey, toIsoDate } from './dateUtils.js';
import { UIController } from './uiController.js';

const dataService = new DataService();
const ui = new UIController();

const appState = {
  participant: null,
  currentView: 'auth',
  adminUnlocked: false,
  weekKey: getWeekKey(),
  weekDays: getCurrentWeekDays(),
};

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
        dataService.getMissions({ includeInactive: false }),
        dataService.getWeekCheckins(appState.weekKey),
        dataService.getDailyReading(todayIso),
      ]);
      const userCheckins = allCheckins.filter(
        (c) => c.participantId === appState.participant.id,
      );
      ui.renderMissionsView({
        participant: appState.participant,
        missions,
        weekDays: appState.weekDays,
        userCheckins,
        todayReading,
      });
    } else if (viewName === 'dashboard') {
      const summary = await dataService.getCollectiveSummary(appState.weekKey);
      ui.renderDashboardView(summary);
    } else if (viewName === 'admin' && appState.adminUnlocked) {
      const [tokens, missions, readings] = await Promise.all([
        dataService.getTokens(),
        dataService.getMissions({ includeInactive: true }),
        dataService.getAllDailyReadings(),
      ]);
      ui.renderAdminView({ tokens, missions, readings });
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

  // Marcação diária de missões (delegação)
  document.getElementById('view-missions').addEventListener('click', async (event) => {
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

  // Criar missão
  document.getElementById('mission-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const titleInput = document.getElementById('input-mission-title');
    const descInput = document.getElementById('input-mission-desc');
    const typeSelect = document.getElementById('input-mission-type');
    const targetInput = document.getElementById('input-mission-target');

    try {
      await dataService.createMission({
        title: titleInput.value,
        description: descInput.value,
        type: typeSelect.value,
        targetDays: Number(targetInput.value),
      });
      titleInput.value = '';
      descInput.value = '';
      ui.showToast('Missão adicionada!', 'success');
      await loadViewData('admin');
    } catch (err) {
      ui.showToast(err.message || 'Erro ao adicionar missão.', 'error');
    }
  });

  // Salvar leitura do dia
  document.getElementById('daily-reading-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const dateInput = document.getElementById('input-reading-date');
    const titleInput = document.getElementById('input-reading-title');
    const contentInput = document.getElementById('input-reading-content');
    const citationInput = document.getElementById('input-reading-citation');

    try {
      await dataService.saveDailyReading({
        readingDate: dateInput.value,
        title: titleInput.value,
        content: contentInput.value,
        citation: citationInput.value,
      });
      titleInput.value = '';
      contentInput.value = '';
      citationInput.value = '';
      ui.showToast('Leitura do dia salva!', 'success');
      await loadViewData('admin');
    } catch (err) {
      ui.showToast(err.message || 'Erro ao salvar leitura do dia.', 'error');
    }
  });

  // Adicionar incentivo a uma missão (delegação de submit)
  document.getElementById('admin-panel').addEventListener('submit', async (event) => {
    const form = event.target.closest('[data-action="add-encouragement-form"]');
    if (!form) return;
    event.preventDefault();

    const missionId = form.dataset.missionId;
    const formData = new FormData(form);
    try {
      await dataService.addMissionEncouragement({
        missionId,
        text: String(formData.get('text') || ''),
        citation: String(formData.get('citation') || ''),
      });
      ui.showToast('Incentivo adicionado à missão!', 'success');
      await loadViewData('admin');
    } catch (err) {
      ui.showToast(err.message || 'Erro ao adicionar incentivo.', 'error');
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
      } else if (action === 'revoke-token') {
        await dataService.revokeToken(button.dataset.tokenId);
        ui.showToast('Token desativado.');
        await loadViewData('admin');
      } else if (action === 'toggle-mission-active') {
        const nextActive = button.dataset.nextActive === 'true';
        await dataService.toggleMissionActive(button.dataset.missionId, nextActive);
        ui.showToast(nextActive ? 'Missão ativada!' : 'Missão pausada.');
        await loadViewData('admin');
      } else if (action === 'delete-mission') {
        await dataService.deleteMission(button.dataset.missionId);
        ui.showToast('Missão removida.');
        await loadViewData('admin');
      } else if (action === 'delete-encouragement') {
        await dataService.deleteMissionEncouragement({
          missionId: button.dataset.missionId,
          encouragementId: button.dataset.encouragementId,
        });
        ui.showToast('Incentivo removido.');
        await loadViewData('admin');
      } else if (action === 'delete-reading') {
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
