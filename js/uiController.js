import { AppConfig } from './config.js';
import {
  formatDateBr,
  formatDayMonthBr,
  formatMonthYearBr,
  formatWeekRange,
  getDaysUntil,
  getJourneyWeekNumber,
  getJourneyWeeks,
  getMissionStatus,
  isCheckinInMissionCycle,
  isSpecialMission,
  toIsoDate,
} from './dateUtils.js';

export const ADMIN_MISSIONS_PAGE_SIZE = 3;
export const ADMIN_READINGS_PAGE_SIZE = 5;

/**
 * Escapa caracteres especiais HTML para evitar injeção de código em textos dinâmicos.
 * @param {string} text
 * @returns {string}
 */
function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Controlador centralizado de interface (UIController).
 * Responsável por visibilidade de telas, estados de carregamento, toasts e renderização.
 */
export class UIController {
  constructor() {
    this.el = {
      appShell: document.getElementById('app-shell'),
      appTitle: document.getElementById('app-title'),
      appSubtitle: document.getElementById('app-subtitle'),
      footerNote: document.getElementById('footer-note'),
      modeBadge: document.getElementById('mode-badge'),
      btnLogout: document.getElementById('btn-logout'),
      mainNav: document.getElementById('main-nav'),
      navTabs: document.querySelectorAll('.nav-tab'),
      globalLoader: document.getElementById('global-loader'),
      toastRegion: document.getElementById('toast-region'),

      // Brand & Event Banner
      brandEmblem: document.getElementById('brand-emblem'),
      brandLogo: document.getElementById('brand-logo'),
      eventNameLabel: document.getElementById('event-name-label'),
      eventThemeText: document.getElementById('event-theme-text'),
      countdownNumber: document.getElementById('countdown-number'),
      countdownLabel: document.getElementById('countdown-label'),

      // Views
      views: {
        auth: document.getElementById('view-auth'),
        missions: document.getElementById('view-missions'),
        dashboard: document.getElementById('view-dashboard'),
        admin: document.getElementById('view-admin'),
      },

      // Auth
      inputToken: document.getElementById('input-token'),
      tokenHint: document.getElementById('token-hint'),
      authError: document.getElementById('auth-error'),

      // Missions
      participantGreeting: document.getElementById('participant-greeting'),
      weekRangeLabel: document.getElementById('week-range-label'),
      personalProgressCount: document.getElementById('personal-progress-count'),
      dailyReadingContainer: document.getElementById('daily-reading-container'),
      weeklyList: document.getElementById('weekly-missions-list'),
      fixedList: document.getElementById('fixed-missions-list'),

      // Dashboard
      statActiveParticipants: document.getElementById('stat-active-participants'),
      statActiveParticipantsLabel: document.getElementById('stat-active-participants-label'),
      statTotalCheckins: document.getElementById('stat-total-checkins'),
      statTotalCheckinsLabel: document.getElementById('stat-total-checkins-label'),
      dashboardCutoffNote: document.getElementById('dashboard-cutoff-note'),
      weeklyEvolutionChart: document.getElementById('weekly-evolution-chart'),
      dashboardList: document.getElementById('dashboard-missions-list'),

      // Admin
      adminGateCard: document.getElementById('admin-gate-card'),
      adminPanel: document.getElementById('admin-panel'),
      adminLoginError: document.getElementById('admin-login-error'),
      adminSubtabs: document.querySelectorAll('[data-admin-tab]'),
      adminReadingsTabCount: document.getElementById('admin-readings-tab-count'),
      adminTabPanels: {
        missions: document.getElementById('admin-tab-missions'),
        readings: document.getElementById('admin-tab-readings'),
        tokens: document.getElementById('admin-tab-tokens'),
      },
      adminMissionTypePills: document.getElementById('admin-mission-type-pills'),
      adminMissionStatusFilter: document.getElementById('admin-mission-status-filter'),
      adminMissionSearch: document.getElementById('admin-mission-search'),
      adminMissionsPagination: document.getElementById('admin-missions-pagination'),
      adminReadingsMonths: document.getElementById('admin-readings-months'),
      adminReadingSearch: document.getElementById('admin-reading-search'),
      adminReadingsPagination: document.getElementById('admin-readings-pagination'),
      adminTokensList: document.getElementById('admin-tokens-list'),
      inputCutoffDate: document.getElementById('input-cutoff-date'),
      btnCutoffClear: document.getElementById('btn-cutoff-clear'),
      cutoffStatusText: document.getElementById('cutoff-status-text'),
      adminMissionsList: document.getElementById('admin-missions-list'),
      adminReadingsList: document.getElementById('admin-readings-list'),

      // Admin Forms (Create / Edit)
      missionFormDetails: document.getElementById('mission-form-details'),
      missionFormTitle: document.getElementById('mission-form-title'),
      btnMissionSubmit: document.getElementById('btn-mission-submit'),
      btnMissionCancel: document.getElementById('btn-mission-cancel'),
      inputMissionTitle: document.getElementById('input-mission-title'),
      inputMissionDesc: document.getElementById('input-mission-desc'),
      inputMissionSerra: document.getElementById('input-mission-serra'),
      inputMissionType: document.getElementById('input-mission-type'),
      inputMissionTracking: document.getElementById('input-mission-tracking'),
      missionTargetField: document.getElementById('mission-target-field'),
      inputMissionTarget: document.getElementById('input-mission-target'),
      missionWeekField: document.getElementById('mission-week-field'),
      inputMissionWeek: document.getElementById('input-mission-week'),
      inputMissionStart: document.getElementById('input-mission-start'),
      inputMissionEnd: document.getElementById('input-mission-end'),

      readingFormDetails: document.getElementById('reading-form-details'),
      readingFormTitle: document.getElementById('reading-form-title'),
      btnReadingSubmit: document.getElementById('btn-reading-submit'),
      btnReadingCancel: document.getElementById('btn-reading-cancel'),
      inputReadingDate: document.getElementById('input-reading-date'),
      inputReadingTitle: document.getElementById('input-reading-title'),
      inputReadingContent: document.getElementById('input-reading-content'),
      inputReadingCitation: document.getElementById('input-reading-citation'),
    };
  }

  /**
   * Aplica configurações do AppConfig no DOM e desbloqueia a interface (anti-FOUC).
   * @param {{cloudMode: boolean}} options
   * @returns {void}
   */
  applyConfigAndUnlock({ cloudMode }) {
    document.title = AppConfig.appName;
    this.el.appTitle.textContent = AppConfig.appName;
    this.el.appSubtitle.textContent = AppConfig.appSubtitle;
    this.el.footerNote.textContent = AppConfig.footerNote;

    if (AppConfig.eventLogoUrl) {
      this.el.brandLogo.src = AppConfig.eventLogoUrl;
      this.el.brandLogo.alt = AppConfig.eventName || 'Logo do Encontro';
      this.el.brandLogo.classList.remove('is-hidden');
      this.el.brandEmblem.classList.add('is-hidden');
    } else {
      this.el.brandLogo.classList.add('is-hidden');
      this.el.brandEmblem.classList.remove('is-hidden');
    }

    this.el.eventNameLabel.textContent = AppConfig.eventName || 'Encontro';
    this.el.eventThemeText.textContent = `“${AppConfig.eventTheme}”`;

    const daysToStart = getDaysUntil(AppConfig.eventDate);
    const daysToEnd = getDaysUntil(AppConfig.eventEndDate || AppConfig.eventDate);

    if (daysToStart > 1) {
      this.el.countdownNumber.textContent = `Faltam ${daysToStart}`;
      this.el.countdownLabel.textContent = 'dias para o Encontro';
    } else if (daysToStart === 1) {
      this.el.countdownNumber.textContent = 'É amanhã!';
      this.el.countdownLabel.textContent = 'contagem final';
    } else if (daysToEnd >= 0) {
      this.el.countdownNumber.textContent = 'É hoje!';
      this.el.countdownLabel.textContent = AppConfig.eventName;
    } else {
      this.el.countdownNumber.textContent = 'Concluído';
      this.el.countdownLabel.textContent = 'gratos pela jornada!';
    }

    if (cloudMode) {
      this.el.modeBadge.textContent = 'Online';
      this.el.modeBadge.classList.remove('badge--neutral');
      this.el.modeBadge.classList.add('badge--cloud');
    } else {
      this.el.modeBadge.textContent = 'Modo local';
    }

    this.#populateJourneyWeekOptions();
    this.el.appShell.removeAttribute('inert');
    this.el.appShell.classList.remove('layout-locked');
  }

  /**
   * Popula o seletor rápido de semanas da jornada no formulário de missão.
   * @returns {void}
   */
  #populateJourneyWeekOptions() {
    if (!this.el.inputMissionWeek) return;
    const weeks = getJourneyWeeks(
      AppConfig.journeyStartMonday || '2026-12-21',
      AppConfig.journeyTotalWeeks || 11,
    );
    const optionsHtml = [
      '<option value="">Personalizada / Missão Especial</option>',
      ...weeks.map(
        (w) => `<option value="${w.weekNumber}">${escapeHtml(w.label)}</option>`,
      ),
    ];
    this.el.inputMissionWeek.innerHTML = optionsHtml.join('');
  }

  /**
   * Controla a exibição do indicador global de carregamento.
   * @param {boolean} isLoading
   * @returns {void}
   */
  setLoading(isLoading) {
    this.el.globalLoader.classList.toggle('is-hidden', !isLoading);
  }

  /**
   * Exibe ou oculta elementos dependentes de autenticação (navegação e botão sair).
   * @param {boolean} isAuthenticated
   * @param {boolean} [adminUnlocked=false]
   * @returns {void}
   */
  setSessionControls(isAuthenticated, adminUnlocked = false) {
    const showNav = isAuthenticated || adminUnlocked;
    this.el.mainNav.classList.toggle('is-hidden', !showNav);
    this.el.btnLogout.classList.toggle('is-hidden', !isAuthenticated);
  }

  /**
   * Alterna a tela ativa e atualiza o estado visual das abas.
   * @param {'auth'|'missions'|'dashboard'|'admin'} viewName
   * @returns {void}
   */
  showView(viewName) {
    Object.entries(this.el.views).forEach(([key, section]) => {
      section.classList.toggle('is-hidden', key !== viewName);
    });

    this.el.navTabs.forEach((tab) => {
      const isActive = tab.dataset.nav === viewName;
      tab.classList.toggle('is-active', isActive);
      tab.setAttribute('aria-pressed', String(isActive));
    });
  }

  /**
   * Preenche o campo de token (ex.: quando veio pelo link do WhatsApp).
   * @param {string} tokenCode
   * @param {boolean} fromUrl
   * @returns {void}
   */
  prefillToken(tokenCode, fromUrl) {
    if (!tokenCode) return;
    this.el.inputToken.value = tokenCode;
    if (fromUrl) {
      this.el.tokenHint.textContent = 'Código preenchido automaticamente pelo link recebido!';
    }
  }

  /**
   * Exibe ou limpa erro no formulário de autenticação.
   * @param {string} message
   * @returns {void}
   */
  setAuthError(message) {
    this.el.authError.textContent = message || '';
    this.el.authError.classList.toggle('is-hidden', !message);
  }

  /**
   * Exibe ou limpa erro na senha do organizador.
   * @param {string} message
   * @returns {void}
   */
  setAdminError(message) {
    this.el.adminLoginError.textContent = message || '';
    this.el.adminLoginError.classList.toggle('is-hidden', !message);
  }

  /**
   * Alterna entre o cadeado e o painel completo da área de organização.
   * @param {boolean} unlocked
   * @returns {void}
   */
  setAdminUnlocked(unlocked) {
    this.el.adminGateCard.classList.toggle('is-hidden', unlocked);
    this.el.adminPanel.classList.toggle('is-hidden', !unlocked);
  }

  /**
   * Exibe ou oculta campos condicionais conforme formato de marcação e categoria da missão.
   * @param {'daily'|'single'} trackingMode
   * @param {'weekly'|'fixed'} [missionType]
   * @returns {void}
   */
  syncMissionFormFields(trackingMode, missionType = this.el.inputMissionType.value) {
    this.el.missionTargetField.classList.toggle('is-hidden', trackingMode === 'single');
    if (this.el.missionWeekField) {
      this.el.missionWeekField.classList.toggle('is-hidden', missionType === 'fixed');
    }
  }

  /**
   * Sincroniza o seletor de Semana da Jornada a partir das datas atuais do formulário.
   * @returns {void}
   */
  syncMissionWeekSelectFromDates() {
    if (!this.el.inputMissionWeek) return;
    const weekNumber = getJourneyWeekNumber(
      this.el.inputMissionStart.value,
      this.el.inputMissionEnd.value,
      AppConfig.journeyStartMonday || '2026-12-21',
    );
    const maxWeeks = AppConfig.journeyTotalWeeks || 11;
    this.el.inputMissionWeek.value =
      weekNumber && weekNumber >= 1 && weekNumber <= maxWeeks ? String(weekNumber) : '';
  }

  /**
   * Preenche o formulário de missão para edição ou restaura para criação quando null.
   * @param {{id: string, title: string, description: string, serraNote?: string, type: string, trackingMode?: string, targetDays: number, startDate?: string, endDate?: string} | null} mission
   * @param {{start: string, end: string}} [defaultWeekBounds={start: '', end: ''}]
   * @returns {void}
   */
  setMissionEditMode(mission, defaultWeekBounds = { start: '', end: '' }) {
    if (mission) {
      const mode = mission.trackingMode === 'single' ? 'single' : 'daily';
      const missionType = mission.type === 'fixed' ? 'fixed' : 'weekly';
      this.el.missionFormTitle.textContent = 'Editando Missão';
      this.el.btnMissionSubmit.textContent = 'Salvar alterações';
      this.el.btnMissionCancel.classList.remove('is-hidden');
      this.el.inputMissionTitle.value = mission.title || '';
      this.el.inputMissionDesc.value = mission.description || '';
      if (this.el.inputMissionSerra) {
        this.el.inputMissionSerra.value = mission.serraNote || '';
      }
      this.el.inputMissionType.value = missionType;
      this.el.inputMissionTracking.value = mode;
      this.el.inputMissionTarget.value = String(mission.targetDays || 7);
      this.el.inputMissionStart.value = mission.startDate || '';
      this.el.inputMissionEnd.value = mission.endDate || '';
      this.syncMissionFormFields(mode, missionType);
      this.syncMissionWeekSelectFromDates();
      if (this.el.missionFormDetails) {
        this.el.missionFormDetails.open = true;
      }
      this.el.missionFormTitle.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this.el.inputMissionTitle.focus();
      return;
    }

    this.el.missionFormTitle.textContent = 'Nova Missão';
    this.el.btnMissionSubmit.textContent = 'Adicionar missão';
    this.el.btnMissionCancel.classList.add('is-hidden');
    this.el.inputMissionTitle.value = '';
    this.el.inputMissionDesc.value = '';
    if (this.el.inputMissionSerra) {
      this.el.inputMissionSerra.value = '';
    }
    this.el.inputMissionType.value = 'weekly';
    this.el.inputMissionTracking.value = 'daily';
    this.el.inputMissionTarget.value = '7';
    this.el.inputMissionStart.value = defaultWeekBounds.start || '';
    this.el.inputMissionEnd.value = defaultWeekBounds.end || '';
    this.syncMissionFormFields('daily', 'weekly');
    this.syncMissionWeekSelectFromDates();
  }

  /**
   * Preenche o formulário de leitura do dia para edição ou restaura para criação quando null.
   * @param {{id: string, readingDate: string, title: string, content: string, citation: string} | null} reading
   * @param {string} defaultDateIso
   * @returns {void}
   */
  setReadingEditMode(reading, defaultDateIso) {
    if (reading) {
      this.el.readingFormTitle.textContent = 'Editando Leitura do Dia';
      this.el.btnReadingSubmit.textContent = 'Salvar alterações';
      this.el.btnReadingCancel.classList.remove('is-hidden');
      this.el.inputReadingDate.value = reading.readingDate || defaultDateIso;
      this.el.inputReadingTitle.value = reading.title || '';
      this.el.inputReadingContent.value = reading.content || '';
      this.el.inputReadingCitation.value = reading.citation || '';
      if (this.el.readingFormDetails) {
        this.el.readingFormDetails.open = true;
      }
      this.el.readingFormTitle.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this.el.inputReadingTitle.focus();
      return;
    }

    this.el.readingFormTitle.textContent = 'Leitura do Dia ("Dia de hoje")';
    this.el.btnReadingSubmit.textContent = 'Salvar leitura do dia';
    this.el.btnReadingCancel.classList.add('is-hidden');
    this.el.inputReadingDate.value = defaultDateIso;
    this.el.inputReadingTitle.value = '';
    this.el.inputReadingContent.value = '';
    this.el.inputReadingCitation.value = '';
  }

  /**
   * Exibe uma notificação temporária na parte inferior da tela.
   * @param {string} message
   * @param {'default'|'success'|'error'} [variant='default']
   * @returns {void}
   */
  showToast(message, variant = 'default') {
    const toast = document.createElement('div');
    toast.className = 'toast';
    if (variant === 'success') toast.classList.add('toast--success');
    if (variant === 'error') toast.classList.add('toast--error');
    toast.textContent = message;

    this.el.toastRegion.replaceChildren(toast);
    if (this._toastTimer) {
      window.clearTimeout(this._toastTimer);
    }
    this._toastTimer = window.setTimeout(() => {
      toast.remove();
    }, 2600);
  }

  /**
   * Renderiza a tela "Minhas Missões" com leitura do dia opcional e missões (diárias ou check único).
   * @param {{participant: {id: string, nickname: string}, missions: Array, weekDays: Array, userCheckins: Array, weekKey: string, weeklyCount: number, todayReading: {readingDate: string, title: string, content: string, citation: string} | null}} data
   * @returns {void}
   */
  renderMissionsView({
    participant,
    missions,
    weekDays,
    userCheckins,
    weekKey,
    weeklyCount,
    todayReading,
  }) {
    const greetingName = participant.nickname ? `, ${participant.nickname}` : '';
    this.el.participantGreeting.textContent = `Olá${greetingName}!`;
    this.el.weekRangeLabel.textContent = `Semana de ${formatWeekRange()}`;
    this.el.personalProgressCount.textContent = String(weeklyCount);

    this.#renderDailyReadingWidget(todayReading);

    const checkinSet = new Set(userCheckins.map((c) => `${c.missionId}::${c.dateStr}`));
    const weeklyMissions = missions.filter((m) => m.type === 'weekly');
    const fixedMissions = missions.filter((m) => m.type === 'fixed');

    this.el.weeklyList.innerHTML = weeklyMissions.length
      ? weeklyMissions
          .map((m) => this.#buildMissionCardHtml(m, weekDays, checkinSet, userCheckins, weekKey))
          .join('')
      : '<p class="empty-state">Nenhuma missão semanal ativa neste momento.</p>';

    this.el.fixedList.innerHTML = fixedMissions.length
      ? fixedMissions
          .map((m) => this.#buildMissionCardHtml(m, weekDays, checkinSet, userCheckins, weekKey))
          .join('')
      : '<p class="empty-state">Nenhuma missão fixa ativa neste momento.</p>';
  }

  /**
   * Renderiza o botão expansível "Dia de hoje" quando houver leitura cadastrada para a data atual.
   * @param {{readingDate: string, title: string, content: string, citation: string} | null} reading
   * @returns {void}
   */
  #renderDailyReadingWidget(reading) {
    if (!reading) {
      this.el.dailyReadingContainer.classList.add('is-hidden');
      this.el.dailyReadingContainer.innerHTML = '';
      return;
    }

    const formattedDate = formatDateBr(`${reading.readingDate}T12:00:00`);
    this.el.dailyReadingContainer.classList.remove('is-hidden');
    this.el.dailyReadingContainer.innerHTML = `
      <details class="daily-reading-card">
        <summary class="daily-reading-card__summary">
          <div class="daily-reading-card__summary-top">
            <div class="daily-reading-card__summary-left">
              <span class="pill pill--yellow">Dia de hoje</span>
              <span class="daily-reading-card__title-btn">Leitura opcional</span>
              <span class="daily-reading-card__date">(${formattedDate})</span>
            </div>
            <div class="daily-reading-card__toggle">
              <span class="daily-reading-card__cta-closed">Ler completo</span>
              <span class="daily-reading-card__cta-open">Recolher</span>
              <span class="daily-reading-card__chevron" aria-hidden="true">▼</span>
            </div>
          </div>
          <p class="daily-reading-card__preview">${escapeHtml(reading.content)}</p>
        </summary>
        <div class="daily-reading-card__body">
          ${reading.title ? `<h3 class="daily-reading-card__heading">${escapeHtml(reading.title)}</h3>` : ''}
          <p class="daily-reading-card__content">${escapeHtml(reading.content)}</p>
          ${reading.citation ? `<p class="daily-reading-card__citation">— ${escapeHtml(reading.citation)}</p>` : ''}
        </div>
      </details>
    `;
  }

  /**
   * Monta o HTML dos incentivos com prévia inicial sempre visível e expansão sob demanda.
   * @param {Array<{id: string, text: string, citation: string}>} encouragements
   * @returns {string}
   */
  #buildEncouragementsHtml(encouragements) {
    if (!encouragements.length) return '';

    const first = encouragements[0];
    const isShortSingle =
      encouragements.length === 1 &&
      first.text.length <= 140 &&
      !first.text.includes('\n');

    if (isShortSingle) {
      return `
        <div class="mission-encouragements" aria-label="Incentivo da missão">
          <p class="mission-encouragement-item">
            <span class="mission-encouragement-item__quote">“${escapeHtml(first.text)}”</span>
            ${first.citation ? `<span class="mission-encouragement-item__citation">(${escapeHtml(first.citation)})</span>` : ''}
          </p>
        </div>
      `;
    }

    const extraCount = encouragements.length - 1;
    const closedCta = extraCount > 0 ? `Ler completo (+${extraCount})` : 'Ler completo';

    const itemsHtml = encouragements
      .map(
        (enc) => `
        <p class="mission-encouragement-item mission-encouragement-item--multiline">
          <span class="mission-encouragement-item__quote">“${escapeHtml(enc.text)}”</span>
          ${enc.citation ? `<span class="mission-encouragement-item__citation">(${escapeHtml(enc.citation)})</span>` : ''}
        </p>
      `,
      )
      .join('');

    return `
      <details class="mission-enc-details">
        <summary class="mission-enc-details__summary">
          <div class="mission-enc-preview">
            <p class="mission-enc-preview__quote">“${escapeHtml(first.text)}”</p>
            ${first.citation ? `<span class="mission-enc-preview__citation">(${escapeHtml(first.citation)})</span>` : ''}
          </div>
          <div class="mission-enc-details__footer">
            <span class="mission-enc-details__cta-closed">${closedCta}</span>
            <span class="mission-enc-details__cta-open">Recolher</span>
            <span class="mission-enc-details__chevron" aria-hidden="true">▼</span>
          </div>
        </summary>
        <div class="mission-enc-details__body">
          ${itemsHtml}
        </div>
      </details>
    `;
  }

  /**
   * Monta o bloco opcional de conexão com a Serra Gaúcha exibido abaixo dos incentivos.
   * @param {string} serraNote
   * @returns {string}
   */
  #buildSerraNoteHtml(serraNote) {
    if (!serraNote) return '';
    return `
      <div class="mission-serra-box" aria-label="Relação com a Serra Gaúcha">
        <span class="pill pill--serra">Serra Gaúcha</span>
        <p class="mission-serra-box__text">${escapeHtml(serraNote)}</p>
      </div>
    `;
  }

  /**
   * Monta o HTML de um card de missão (diária Seg–Dom ou check único 1 toque).
   * @param {{id: string, title: string, description: string, serraNote?: string, type: string, trackingMode?: string, targetDays: number, endDate?: string, encouragements?: Array<{id: string, text: string, citation: string}>}} mission
   * @param {Array} weekDays
   * @param {Set<string>} checkinSet
   * @param {Array} userCheckins
   * @param {string} weekKey
   * @returns {string}
   */
  #buildMissionCardHtml(mission, weekDays, checkinSet, userCheckins, weekKey) {
    const encouragements = Array.isArray(mission.encouragements) ? mission.encouragements : [];
    const encouragementsHtml = this.#buildEncouragementsHtml(encouragements);
    const serraHtml = this.#buildSerraNoteHtml(mission.serraNote || '');
    const weeklyHighlightClass = mission.type === 'weekly' ? 'mission-card--weekly' : '';

    if (mission.trackingMode === 'single') {
      const isCompleted = userCheckins.some(
        (c) =>
          c.missionId === mission.id &&
          isCheckinInMissionCycle(c, mission, weekKey),
      );
      const validityHint = mission.endDate
        ? `<p class="mission-validity-note">Disponível até ${formatDateBr(`${mission.endDate}T12:00:00`)}</p>`
        : '';

      return `
        <article class="mission-card ${weeklyHighlightClass} ${isCompleted ? 'mission-card--completed' : ''}">
          <div class="mission-card__top">
            <div>
              <h4 class="mission-card__title">${escapeHtml(mission.title)}</h4>
              ${mission.description ? `<p class="mission-card__desc">${escapeHtml(mission.description)}</p>` : ''}
            </div>
            <span class="mission-counter ${isCompleted ? 'mission-counter--done' : ''}">
              ${isCompleted ? 'Realizada' : 'Pendente'}
            </span>
          </div>

          ${encouragementsHtml}
          ${serraHtml}
          ${validityHint}

          <button
            type="button"
            class="btn-single-check ${isCompleted ? 'btn-single-check--done' : ''}"
            data-action="toggle-single-mission"
            data-mission-id="${escapeHtml(mission.id)}"
            aria-pressed="${isCompleted}"
          >
            <span aria-hidden="true">${isCompleted ? '✓' : '○'}</span>
            <span>${isCompleted ? 'Missão realizada!' : 'Marcar como realizada'}</span>
          </button>
        </article>
      `;
    }

    const doneCount = weekDays.reduce(
      (acc, day) => acc + (checkinSet.has(`${mission.id}::${day.dateStr}`) ? 1 : 0),
      0,
    );
    const isCompleted = doneCount >= mission.targetDays;
    const progressPercent = Math.min(100, Math.round((doneCount / mission.targetDays) * 100));

    const daysHtml = weekDays
      .map((day) => {
        const checked = checkinSet.has(`${mission.id}::${day.dateStr}`);
        const classes = ['day-btn'];
        if (day.isToday) classes.push('day-btn--today');
        if (checked) classes.push('day-btn--checked');

        return `
          <button
            type="button"
            class="${classes.join(' ')}"
            data-action="toggle-checkin"
            data-mission-id="${escapeHtml(mission.id)}"
            data-date="${escapeHtml(day.dateStr)}"
            aria-pressed="${checked}"
            aria-label="${escapeHtml(mission.title)} - ${day.label} dia ${day.dayNumber}"
          >
            <span class="day-btn__label">${day.label}</span>
            <span class="day-btn__check" aria-hidden="true">${checked ? '✓' : day.dayNumber}</span>
          </button>
        `;
      })
      .join('');

    return `
      <article class="mission-card ${weeklyHighlightClass} ${isCompleted ? 'mission-card--completed' : ''}">
        <div class="mission-card__top">
          <div>
            <h4 class="mission-card__title">${escapeHtml(mission.title)}</h4>
            ${mission.description ? `<p class="mission-card__desc">${escapeHtml(mission.description)}</p>` : ''}
          </div>
          <span class="mission-counter ${isCompleted ? 'mission-counter--done' : ''}">
            ${doneCount}/${mission.targetDays}
          </span>
        </div>

        ${encouragementsHtml}
        ${serraHtml}

        <progress
          class="progress-track progress-native ${isCompleted ? 'progress-native--done' : ''}"
          max="100"
          value="${progressPercent}"
          aria-label="Progresso da missão: ${doneCount} de ${mission.targetDays} dias"
        ></progress>

        <div class="days-grid">
          ${daysHtml}
        </div>
      </article>
    `;
  }

  /**
   * Renderiza o painel coletivo anônimo da semana e o gráfico SVG de evolução semanal.
   * @param {{activeParticipants: number, totalCheckins: number, cutoffDate?: string, missions: Array, weeklyEvolution?: Array}} summary
   * @returns {void}
   */
  renderDashboardView(summary) {
    this.el.statActiveParticipants.textContent = String(summary.activeParticipants);
    this.el.statActiveParticipantsLabel.textContent =
      summary.activeParticipants === 1 ? 'pessoa participando' : 'pessoas participando';
    this.el.statTotalCheckins.textContent = String(summary.totalCheckins);
    this.el.statTotalCheckinsLabel.textContent =
      summary.totalCheckins === 1 ? 'registro na semana' : 'registros na semana';

    if (this.el.dashboardCutoffNote) {
      if (summary.cutoffDate) {
        this.el.dashboardCutoffNote.textContent = `Contabilizando registros a partir de ${formatDateBr(`${summary.cutoffDate}T12:00:00`)}.`;
        this.el.dashboardCutoffNote.classList.remove('is-hidden');
      } else {
        this.el.dashboardCutoffNote.textContent = '';
        this.el.dashboardCutoffNote.classList.add('is-hidden');
      }
    }

    this.#renderWeeklyEvolutionChart(summary.weeklyEvolution || []);

    if (!summary.missions.length) {
      this.el.dashboardList.innerHTML =
        '<p class="empty-state">Nenhuma missão ativa nesta semana ainda.</p>';
      return;
    }

    const baseParticipants = Math.max(1, summary.activeParticipants);

    this.el.dashboardList.innerHTML = summary.missions
      .map((item) => {
        const sharePercent = Math.min(
          100,
          Math.round((item.participantsCount / baseParticipants) * 100),
        );
        const typeLabel = item.type === 'weekly' ? 'Semanal' : 'Fixa';
        const pillClass = item.type === 'weekly' ? 'pill--yellow' : 'pill--blue';

        const metricsHtml =
          item.trackingMode === 'single'
            ? `<span><strong>${item.participantsCount}</strong> ${item.participantsCount === 1 ? 'pessoa realizou' : 'pessoas realizaram'}</span>`
            : `
              <span><strong>${item.participantsCount}</strong> ${item.participantsCount === 1 ? 'pessoa realizou' : 'pessoas realizaram'}</span>
              <span><strong>${item.totalCheckins}</strong> ${item.totalCheckins === 1 ? 'dia registrado' : 'dias registrados'}</span>
              ${
                item.completedGoalCount > 0
                  ? `<span><strong>${item.completedGoalCount}</strong> ${item.completedGoalCount === 1 ? 'completou' : 'completaram'} ${item.targetDays}/${item.targetDays}</span>`
                  : ''
              }
            `;

        return `
          <article class="collective-card">
            <div class="collective-card__top">
              <h4 class="mission-card__title">${escapeHtml(item.title)}</h4>
              <span class="pill ${pillClass}">${typeLabel}</span>
            </div>

            <div class="collective-card__metrics">
              ${metricsHtml}
            </div>

            <progress
              class="progress-track progress-native"
              max="100"
              value="${item.participantsCount > 0 ? sharePercent : 0}"
              aria-label="${item.participantsCount} pessoas participando desta missão"
            ></progress>
          </article>
        `;
      })
      .join('');
  }

  /**
   * Renderiza o gráfico SVG leve de evolução semanal de participantes únicos.
   * @param {Array<{weekKey: string, label: string, participantsCount: number, isCurrentWeek: boolean}>} weeks
   * @returns {void}
   */
  #renderWeeklyEvolutionChart(weeks) {
    if (!weeks.length) {
      this.el.weeklyEvolutionChart.innerHTML =
        '<p class="empty-state">Os dados semanais aparecerão aqui conforme o grupo registrar missões.</p>';
      return;
    }

    const maxCount = Math.max(1, ...weeks.map((w) => w.participantsCount));
    const barSlot = 64;
    const svgWidth = Math.max(300, weeks.length * barSlot + 24);
    const svgHeight = 152;
    const baselineY = 114;
    const maxBarHeight = 76;

    const barsHtml = weeks
      .map((week, idx) => {
        const xCenter = 12 + idx * barSlot + barSlot / 2;
        const barWidth = 28;
        const barX = xCenter - barWidth / 2;
        const barHeight =
          week.participantsCount > 0
            ? Math.max(8, Math.round((week.participantsCount / maxCount) * maxBarHeight))
            : 3;
        const barY = baselineY - barHeight;
        const fill = week.isCurrentWeek ? '#313659' : '#b9bdd4';
        const labelFill = week.isCurrentWeek ? '#313659' : '#575a72';
        const labelWeight = week.isCurrentWeek ? '700' : '500';

        return `
          <g>
            <text x="${xCenter}" y="${barY - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="${labelFill}">
              ${week.participantsCount}
            </text>
            <rect x="${barX}" y="${barY}" width="${barWidth}" height="${barHeight}" rx="6" fill="${fill}">
              <title>Semana de ${escapeHtml(week.label)}: ${week.participantsCount} participantes</title>
            </rect>
            <text x="${xCenter}" y="${baselineY + 18}" text-anchor="middle" font-size="11" font-weight="${labelWeight}" fill="${labelFill}">
              ${escapeHtml(week.label)}
            </text>
          </g>
        `;
      })
      .join('');

    this.el.weeklyEvolutionChart.innerHTML = `
      <svg
        class="evolution-svg"
        viewBox="0 0 ${svgWidth} ${svgHeight}"
        width="${svgWidth}"
        height="${svgHeight}"
        role="img"
        aria-label="Gráfico de evolução semanal de participantes"
      >
        <line x1="10" y1="${baselineY}" x2="${svgWidth - 10}" y2="${baselineY}" stroke="#e5e7eb" stroke-width="1" />
        ${barsHtml}
      </svg>
    `;
  }

  /**
   * Alterna a sub-aba visível na área de Organização (Missões, Diário ou Links & Tokens).
   * @param {'missions'|'readings'|'tokens'} activeTab
   * @returns {void}
   */
  setAdminTab(activeTab) {
    this.el.adminSubtabs.forEach((btn) => {
      const isCurrent = btn.dataset.adminTab === activeTab;
      btn.classList.toggle('is-active', isCurrent);
      btn.setAttribute('aria-pressed', String(isCurrent));
    });

    Object.entries(this.el.adminTabPanels).forEach(([tabKey, panel]) => {
      if (panel) {
        panel.classList.toggle('is-hidden', tabKey !== activeTab);
      }
    });
  }

  /**
   * Renderiza a barra de paginação com setas Anterior/Próxima.
   * @param {HTMLElement} container
   * @param {{page: number, totalPages: number, totalItems: number, unitLabel: string, prevAction: string, nextAction: string}} info
   * @returns {void}
   */
  #renderPaginationBar(container, { page, totalPages, totalItems, unitLabel, prevAction, nextAction }) {
    if (!container) return;
    if (totalItems === 0 || totalPages <= 1) {
      container.classList.add('is-hidden');
      container.innerHTML = '';
      return;
    }

    container.classList.remove('is-hidden');
    container.innerHTML = `
      <button type="button" class="btn btn--secondary btn--sm pager-btn" data-action="${prevAction}" ${page <= 1 ? 'disabled' : ''}>
        ◀ Anterior
      </button>
      <span class="pager-bar__info">Página ${page} de ${totalPages} • ${totalItems} ${unitLabel}</span>
      <button type="button" class="btn btn--secondary btn--sm pager-btn" data-action="${nextAction}" ${page >= totalPages ? 'disabled' : ''}>
        Próxima ▶
      </button>
    `;
  }

  /**
   * Renderiza a área do Organizador com sub-abas, filtros, ordenador semanal e paginação por setas.
   * @param {{tokens: Array, missions: Array, readings: Array, cutoffDate?: string}} data
   * @param {{activeTab: 'missions'|'readings'|'tokens', missionTypeFilter: 'weekly'|'fixed'|'all', missionStatusFilter: string, missionSearch: string, missionPage: number, readingMonthFilter: string, readingSearch: string, readingPage: number}} adminUiState
   * @param {string} [todayIso]
   * @returns {{missionPage: number, totalMissionPages: number, readingPage: number, totalReadingPages: number}}
   */
  renderAdminView({ tokens, missions, readings, cutoffDate = '' }, adminUiState, todayIso = toIsoDate(new Date())) {
    this.setAdminTab(adminUiState.activeTab || 'missions');
    if (this.el.adminReadingsTabCount) {
      this.el.adminReadingsTabCount.textContent = readings.length ? `(${readings.length})` : '';
    }

    this.#renderCutoffConfig(cutoffDate);
    this.#renderAdminTokens(tokens);
    const missionPager = this.#renderAdminMissions(missions, adminUiState, todayIso);
    const readingPager = this.#renderAdminReadings(readings, adminUiState);

    return {
      ...missionPager,
      ...readingPager,
    };
  }

  /**
   * Atualiza o estado visual do formulário de data de corte na sub-aba Config. & Links.
   * @param {string} cutoffDate
   * @returns {void}
   */
  #renderCutoffConfig(cutoffDate) {
    if (this.el.inputCutoffDate) {
      this.el.inputCutoffDate.value = cutoffDate || '';
    }
    if (this.el.btnCutoffClear) {
      this.el.btnCutoffClear.classList.toggle('is-hidden', !cutoffDate);
    }
    if (this.el.cutoffStatusText) {
      this.el.cutoffStatusText.textContent = cutoffDate
        ? `Ativa: ignorando registros de teste anteriores a ${formatDateBr(`${cutoffDate}T12:00:00`)}.`
        : 'Sem data de corte definida — todos os registros estão sendo contabilizados.';
    }
  }

  /**
   * Renderiza a lista de tokens na sub-aba Links & Tokens.
   * @param {Array} tokens
   * @returns {void}
   */
  #renderAdminTokens(tokens) {
    if (!tokens.length) {
      this.el.adminTokensList.innerHTML =
        '<p class="empty-state">Nenhum token criado ainda.</p>';
      return;
    }

    this.el.adminTokensList.innerHTML = tokens
      .map((tok) => {
        const isExpired = tok.expiresAt && new Date(tok.expiresAt) < new Date();
        const statusLabel = !tok.active ? 'Desativado' : isExpired ? 'Expirado' : 'Ativo';
        const statusClass = !tok.active || isExpired ? 'pill--red' : 'pill--blue';

        return `
          <div class="token-item">
            <div class="token-item__header">
              <span class="token-code">${escapeHtml(tok.code)}</span>
              <span class="pill ${statusClass}">${statusLabel}</span>
            </div>
            <span class="token-meta">Validade: até ${formatDateBr(tok.expiresAt)}</span>
            <div class="item-actions">
              <button type="button" class="btn btn--secondary btn--sm" data-action="copy-token-link" data-code="${escapeHtml(tok.code)}">
                Copiar link
              </button>
              <button type="button" class="btn btn--secondary btn--sm" data-action="share-whatsapp" data-code="${escapeHtml(tok.code)}">
                Enviar no WhatsApp
              </button>
              <button type="button" class="btn btn--secondary btn--sm" data-action="extend-token" data-token-id="${escapeHtml(tok.id)}">
                Prorrogar +7d
              </button>
              <button
                type="button"
                class="btn ${tok.active ? 'btn--danger-ghost' : 'btn--secondary'} btn--sm"
                data-action="toggle-token-active"
                data-token-id="${escapeHtml(tok.id)}"
                data-next-active="${String(!tok.active)}"
              >
                ${tok.active ? 'Desativar' : 'Ativar'}
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  /**
   * Filtra, ordena cronologicamente e pagina as missões na sub-aba Missões do Admin.
   * @param {Array} missions
   * @param {{missionTypeFilter: string, missionStatusFilter: string, missionSearch: string, missionPage: number}} state
   * @param {string} todayIso
   * @returns {{missionPage: number, totalMissionPages: number}}
   */
  #renderAdminMissions(missions, state, todayIso) {
    if (this.el.adminMissionTypePills) {
      this.el.adminMissionTypePills
        .querySelectorAll('[data-action="filter-mission-type"]')
        .forEach((btn) => {
          const isActive = btn.dataset.type === state.missionTypeFilter;
          btn.classList.toggle('is-active', isActive);
          btn.setAttribute('aria-pressed', String(isActive));
        });
    }
    if (this.el.adminMissionStatusFilter) {
      this.el.adminMissionStatusFilter.value = state.missionStatusFilter || 'all';
    }
    if (this.el.adminMissionSearch && this.el.adminMissionSearch.value !== (state.missionSearch || '')) {
      this.el.adminMissionSearch.value = state.missionSearch || '';
    }

    const search = String(state.missionSearch || '').trim().toLowerCase();

    const filtered = missions.filter((mission) => {
      if (state.missionTypeFilter !== 'all' && mission.type !== state.missionTypeFilter) {
        return false;
      }
      const status = getMissionStatus(mission, todayIso);
      if (state.missionStatusFilter !== 'all' && status.code !== state.missionStatusFilter) {
        return false;
      }
      if (search) {
        const haystack = `${mission.title} ${mission.description} ${mission.serraNote || ''}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === 'weekly' ? -1 : 1;
      }
      if (a.type === 'weekly') {
        const aDate = a.startDate || '9999-12-31';
        const bDate = b.startDate || '9999-12-31';
        if (aDate !== bDate) return aDate.localeCompare(bDate);
        const aSpecial = isSpecialMission(a) ? 1 : 0;
        const bSpecial = isSpecialMission(b) ? 1 : 0;
        if (aSpecial !== bSpecial) return aSpecial - bSpecial;
      }
      return 0;
    });

    const totalMissionPages = Math.max(1, Math.ceil(sorted.length / ADMIN_MISSIONS_PAGE_SIZE));
    const missionPage = Math.max(1, Math.min(state.missionPage || 1, totalMissionPages));
    const startIdx = (missionPage - 1) * ADMIN_MISSIONS_PAGE_SIZE;
    const paged = sorted.slice(startIdx, startIdx + ADMIN_MISSIONS_PAGE_SIZE);

    this.#renderPaginationBar(this.el.adminMissionsPagination, {
      page: missionPage,
      totalPages: totalMissionPages,
      totalItems: sorted.length,
      unitLabel: sorted.length === 1 ? 'missão' : 'missões',
      prevAction: 'missions-prev-page',
      nextAction: 'missions-next-page',
    });

    if (!paged.length) {
      this.el.adminMissionsList.innerHTML =
        '<p class="empty-state">Nenhuma missão encontrada para esse filtro.</p>';
      return { missionPage, totalMissionPages };
    }

    const startMonday = AppConfig.journeyStartMonday || '2026-12-21';
    const maxWeeks = AppConfig.journeyTotalWeeks || 11;

    this.el.adminMissionsList.innerHTML = paged
      .map((mission) => {
        const typeLabel = mission.type === 'weekly' ? 'Semanal' : 'Fixa';
        const modeLabel =
          mission.trackingMode === 'single'
            ? 'Check único'
            : `Diária • Meta: ${mission.targetDays} dias/semana`;
        const status = getMissionStatus(mission, todayIso);
        const special = isSpecialMission(mission);
        const weekNum =
          mission.type === 'weekly' && !special
            ? getJourneyWeekNumber(mission.startDate, mission.endDate, startMonday)
            : null;

        const weekBadgeHtml = weekNum
          ? `<span class="pill pill--yellow">Semana ${weekNum}</span>`
          : special
            ? '<span class="pill pill--special">Especial</span>'
            : '';

        const validityLabel =
          mission.startDate || mission.endDate
            ? `Período: ${mission.startDate ? formatDayMonthBr(mission.startDate) : '...'} – ${mission.endDate ? formatDayMonthBr(mission.endDate) : '...'}`
            : 'Sem prazo definido';

        const encouragements = Array.isArray(mission.encouragements) ? mission.encouragements : [];

        const encListHtml = encouragements
          .map(
            (enc) => `
            <div class="admin-encouragement-row">
              <span>“${escapeHtml(enc.text)}” ${enc.citation ? `<strong>(${escapeHtml(enc.citation)})</strong>` : ''}</span>
              <div class="item-actions">
                <button
                  type="button"
                  class="btn btn--secondary btn--sm"
                  data-action="edit-encouragement"
                  data-mission-id="${escapeHtml(mission.id)}"
                  data-encouragement-id="${escapeHtml(enc.id)}"
                >
                  Editar
                </button>
                <button
                  type="button"
                  class="btn btn--danger-ghost btn--sm"
                  data-action="delete-encouragement"
                  data-mission-id="${escapeHtml(mission.id)}"
                  data-encouragement-id="${escapeHtml(enc.id)}"
                >
                  ×
                </button>
              </div>
            </div>
          `,
          )
          .join('');

        const reorderHtml =
          mission.type === 'weekly' && !special
            ? `
              <button
                type="button"
                class="btn btn--secondary btn--sm"
                data-action="shift-mission-week"
                data-mission-id="${escapeHtml(mission.id)}"
                data-direction="-1"
                title="Mover para a semana anterior"
                ${weekNum === 1 ? 'disabled' : ''}
              >
                ↑ Sem. ant.
              </button>
              <button
                type="button"
                class="btn btn--secondary btn--sm"
                data-action="shift-mission-week"
                data-mission-id="${escapeHtml(mission.id)}"
                data-direction="1"
                title="Mover para a próxima semana"
                ${weekNum !== null && weekNum >= maxWeeks ? 'disabled' : ''}
              >
                ↓ Próx. sem.
              </button>
            `
            : '';

        return `
          <div class="admin-mission-item">
            <div class="admin-mission-item__header">
              <strong>${escapeHtml(mission.title)}</strong>
              <div class="item-badges">
                ${weekBadgeHtml}
                <span class="pill ${status.pillClass}">${status.label}</span>
              </div>
            </div>
            <span class="admin-mission-meta">${typeLabel} • ${modeLabel} • ${validityLabel}</span>
            ${mission.serraNote ? `<span class="admin-mission-meta admin-mission-meta--serra">Serra Gaúcha: ${escapeHtml(mission.serraNote)}</span>` : ''}
            <div class="item-actions">
              ${reorderHtml}
              <button
                type="button"
                class="btn btn--secondary btn--sm"
                data-action="edit-mission"
                data-mission-id="${escapeHtml(mission.id)}"
              >
                Editar
              </button>
              <button
                type="button"
                class="btn btn--secondary btn--sm"
                data-action="toggle-mission-active"
                data-mission-id="${escapeHtml(mission.id)}"
                data-next-active="${String(!mission.active)}"
              >
                ${mission.active ? 'Pausar' : 'Ativar'}
              </button>
              <button
                type="button"
                class="btn btn--danger-ghost btn--sm"
                data-action="delete-mission"
                data-mission-id="${escapeHtml(mission.id)}"
              >
                Remover
              </button>
            </div>

            <details class="admin-enc-accordion">
              <summary class="admin-enc-accordion__summary">
                <span>Incentivos vinculados (${encouragements.length})</span>
                <span class="admin-enc-accordion__chevron" aria-hidden="true">▼</span>
              </summary>
              <div class="admin-encouragements-box">
                ${encListHtml}
                <form class="admin-inline-enc-form" data-action="add-encouragement-form" data-mission-id="${escapeHtml(mission.id)}">
                  <input type="hidden" name="encouragementId" value="">
                  <textarea name="text" class="form-input form-textarea" rows="3" placeholder="Cole ou digite a frase/trecho de incentivo..." required></textarea>
                  <input type="text" name="citation" class="form-input" placeholder="Citação (ex.: Diário da Juventude, p. 55)">
                  <div class="item-actions">
                    <button type="submit" class="btn btn--secondary btn--sm" data-role="enc-submit">Adicionar incentivo</button>
                    <button type="button" class="btn btn--ghost btn--sm is-hidden" data-action="cancel-encouragement-edit">Cancelar</button>
                  </div>
                </form>
              </div>
            </details>
          </div>
        `;
      })
      .join('');

    return { missionPage, totalMissionPages };
  }

  /**
   * Filtra por mês/busca e pagina as páginas do Diário da Juventude no Admin.
   * @param {Array} readings
   * @param {{readingMonthFilter: string, readingSearch: string, readingPage: number}} state
   * @returns {{readingPage: number, totalReadingPages: number}}
   */
  #renderAdminReadings(readings, state) {
    const months = Array.from(
      new Set(readings.map((r) => String(r.readingDate || '').slice(0, 7)).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b));

    if (this.el.adminReadingsMonths) {
      const pills = [
        { key: 'all', label: `Todos (${readings.length})` },
        ...months.map((m) => ({
          key: m,
          label: formatMonthYearBr(m),
        })),
      ];
      this.el.adminReadingsMonths.innerHTML = pills
        .map((pill) => {
          const isActive = (state.readingMonthFilter || 'all') === pill.key;
          return `
            <button
              type="button"
              class="filter-pill ${isActive ? 'is-active' : ''}"
              data-action="filter-reading-month"
              data-month="${escapeHtml(pill.key)}"
              aria-pressed="${isActive}"
            >
              ${escapeHtml(pill.label)}
            </button>
          `;
        })
        .join('');
    }

    if (this.el.adminReadingSearch && this.el.adminReadingSearch.value !== (state.readingSearch || '')) {
      this.el.adminReadingSearch.value = state.readingSearch || '';
    }

    const search = String(state.readingSearch || '').trim().toLowerCase();
    const filtered = readings.filter((r) => {
      if (state.readingMonthFilter !== 'all' && !String(r.readingDate).startsWith(state.readingMonthFilter)) {
        return false;
      }
      if (search) {
        const brDate = formatDateBr(`${r.readingDate}T12:00:00`);
        const haystack = `${r.readingDate} ${brDate} ${r.title || ''} ${r.content || ''} ${r.citation || ''}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => a.readingDate.localeCompare(b.readingDate));
    const totalReadingPages = Math.max(1, Math.ceil(sorted.length / ADMIN_READINGS_PAGE_SIZE));
    const readingPage = Math.max(1, Math.min(state.readingPage || 1, totalReadingPages));
    const startIdx = (readingPage - 1) * ADMIN_READINGS_PAGE_SIZE;
    const paged = sorted.slice(startIdx, startIdx + ADMIN_READINGS_PAGE_SIZE);

    this.#renderPaginationBar(this.el.adminReadingsPagination, {
      page: readingPage,
      totalPages: totalReadingPages,
      totalItems: sorted.length,
      unitLabel: sorted.length === 1 ? 'página' : 'páginas',
      prevAction: 'readings-prev-page',
      nextAction: 'readings-next-page',
    });

    if (!paged.length) {
      this.el.adminReadingsList.innerHTML =
        '<p class="empty-state">Nenhuma leitura encontrada para esse mês ou busca.</p>';
      return { readingPage, totalReadingPages };
    }

    this.el.adminReadingsList.innerHTML = paged
      .map(
        (reading) => `
        <div class="admin-mission-item">
          <div class="admin-mission-item__header">
            <strong>${formatDateBr(`${reading.readingDate}T12:00:00`)}${reading.title ? ` — ${escapeHtml(reading.title)}` : ''}</strong>
            <div class="item-actions">
              <button
                type="button"
                class="btn btn--secondary btn--sm"
                data-action="edit-reading"
                data-reading-id="${escapeHtml(reading.id)}"
              >
                Editar
              </button>
              <button
                type="button"
                class="btn btn--danger-ghost btn--sm"
                data-action="delete-reading"
                data-reading-id="${escapeHtml(reading.id)}"
              >
                Remover
              </button>
            </div>
          </div>
          <p class="admin-reading-preview">${escapeHtml(reading.content)}</p>
          ${reading.citation ? `<span class="admin-mission-meta">${escapeHtml(reading.citation)}</span>` : ''}
        </div>
      `,
      )
      .join('');

    return { readingPage, totalReadingPages };
  }
}
