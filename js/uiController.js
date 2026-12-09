import { AppConfig } from './config.js';
import { formatDateBr, formatWeekRange } from './dateUtils.js';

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
      dashboardList: document.getElementById('dashboard-missions-list'),

      // Admin
      adminGateCard: document.getElementById('admin-gate-card'),
      adminPanel: document.getElementById('admin-panel'),
      adminLoginError: document.getElementById('admin-login-error'),
      adminTokensList: document.getElementById('admin-tokens-list'),
      adminMissionsList: document.getElementById('admin-missions-list'),
      adminReadingsList: document.getElementById('admin-readings-list'),

      // Admin Forms (Create / Edit)
      missionFormTitle: document.getElementById('mission-form-title'),
      btnMissionSubmit: document.getElementById('btn-mission-submit'),
      btnMissionCancel: document.getElementById('btn-mission-cancel'),
      inputMissionTitle: document.getElementById('input-mission-title'),
      inputMissionDesc: document.getElementById('input-mission-desc'),
      inputMissionType: document.getElementById('input-mission-type'),
      inputMissionTarget: document.getElementById('input-mission-target'),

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

    if (cloudMode) {
      this.el.modeBadge.textContent = 'Online';
      this.el.modeBadge.classList.remove('badge--neutral');
      this.el.modeBadge.classList.add('badge--cloud');
    } else {
      this.el.modeBadge.textContent = 'Modo local';
    }

    this.el.appShell.removeAttribute('inert');
    this.el.appShell.classList.remove('layout-locked');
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
   * Preenche o formulário de missão para edição ou restaura para criação quando null.
   * @param {{id: string, title: string, description: string, type: string, targetDays: number} | null} mission
   * @returns {void}
   */
  setMissionEditMode(mission) {
    if (mission) {
      this.el.missionFormTitle.textContent = 'Editando Missão';
      this.el.btnMissionSubmit.textContent = 'Salvar alterações';
      this.el.btnMissionCancel.classList.remove('is-hidden');
      this.el.inputMissionTitle.value = mission.title || '';
      this.el.inputMissionDesc.value = mission.description || '';
      this.el.inputMissionType.value = mission.type === 'fixed' ? 'fixed' : 'weekly';
      this.el.inputMissionTarget.value = String(mission.targetDays || 7);
      this.el.missionFormTitle.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this.el.inputMissionTitle.focus();
      return;
    }

    this.el.missionFormTitle.textContent = 'Nova Missão';
    this.el.btnMissionSubmit.textContent = 'Adicionar missão';
    this.el.btnMissionCancel.classList.add('is-hidden');
    this.el.inputMissionTitle.value = '';
    this.el.inputMissionDesc.value = '';
    this.el.inputMissionType.value = 'weekly';
    this.el.inputMissionTarget.value = '7';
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
   * Renderiza a tela "Minhas Missões" com leitura do dia opcional e grade de 7 dias.
   * @param {{participant: {id: string, nickname: string}, missions: Array, weekDays: Array, userCheckins: Array, todayReading: {readingDate: string, title: string, content: string, citation: string} | null}} data
   * @returns {void}
   */
  renderMissionsView({ participant, missions, weekDays, userCheckins, todayReading }) {
    const greetingName = participant.nickname ? `, ${participant.nickname}` : '';
    this.el.participantGreeting.textContent = `Olá${greetingName}!`;
    this.el.weekRangeLabel.textContent = `Semana de ${formatWeekRange()}`;
    this.el.personalProgressCount.textContent = String(userCheckins.length);

    this.#renderDailyReadingWidget(todayReading);

    const checkinSet = new Set(userCheckins.map((c) => `${c.missionId}::${c.dateStr}`));
    const weeklyMissions = missions.filter((m) => m.type === 'weekly');
    const fixedMissions = missions.filter((m) => m.type === 'fixed');

    this.el.weeklyList.innerHTML = weeklyMissions.length
      ? weeklyMissions.map((m) => this.#buildMissionCardHtml(m, weekDays, checkinSet)).join('')
      : '<p class="empty-state">Nenhuma missão semanal cadastrada ainda.</p>';

    this.el.fixedList.innerHTML = fixedMissions.length
      ? fixedMissions.map((m) => this.#buildMissionCardHtml(m, weekDays, checkinSet)).join('')
      : '<p class="empty-state">Nenhuma missão fixa cadastrada ainda.</p>';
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
          <div class="daily-reading-card__summary-left">
            <span class="pill pill--yellow">Dia de hoje</span>
            <span class="daily-reading-card__title-btn">Leitura opcional</span>
            <span class="daily-reading-card__date">(${formattedDate})</span>
          </div>
          <span class="daily-reading-card__chevron" aria-hidden="true">▼</span>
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
   * Monta o HTML de um card de missão individual com incentivos vinculados e botões dos 7 dias.
   * @param {{id: string, title: string, description: string, targetDays: number, encouragements?: Array<{id: string, text: string, citation: string}>}} mission
   * @param {Array} weekDays
   * @param {Set<string>} checkinSet
   * @returns {string}
   */
  #buildMissionCardHtml(mission, weekDays, checkinSet) {
    const doneCount = weekDays.reduce(
      (acc, day) => acc + (checkinSet.has(`${mission.id}::${day.dateStr}`) ? 1 : 0),
      0,
    );
    const isCompleted = doneCount >= mission.targetDays;
    const progressPercent = Math.min(100, Math.round((doneCount / mission.targetDays) * 100));

    const encouragements = Array.isArray(mission.encouragements) ? mission.encouragements : [];
    const encouragementsHtml = encouragements.length
      ? `
        <div class="mission-encouragements" aria-label="Incentivos da missão">
          ${encouragements
            .map(
              (enc) => `
              <p class="mission-encouragement-item">
                <span class="mission-encouragement-item__quote">“${escapeHtml(enc.text)}”</span>
                ${enc.citation ? `<span class="mission-encouragement-item__citation">(${escapeHtml(enc.citation)})</span>` : ''}
              </p>
            `,
            )
            .join('')}
        </div>
      `
      : '';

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
      <article class="mission-card ${isCompleted ? 'mission-card--completed' : ''}">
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
   * Renderiza o painel coletivo anônimo da semana.
   * @param {{activeParticipants: number, totalCheckins: number, missions: Array}} summary
   * @returns {void}
   */
  renderDashboardView(summary) {
    this.el.statActiveParticipants.textContent = String(summary.activeParticipants);
    this.el.statActiveParticipantsLabel.textContent =
      summary.activeParticipants === 1 ? 'pessoa participando' : 'pessoas participando';
    this.el.statTotalCheckins.textContent = String(summary.totalCheckins);
    this.el.statTotalCheckinsLabel.textContent =
      summary.totalCheckins === 1 ? 'registro na semana' : 'registros na semana';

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

        return `
          <article class="collective-card">
            <div class="collective-card__top">
              <h4 class="mission-card__title">${escapeHtml(item.title)}</h4>
              <span class="pill ${pillClass}">${typeLabel}</span>
            </div>

            <div class="collective-card__metrics">
              <span><strong>${item.participantsCount}</strong> ${item.participantsCount === 1 ? 'pessoa realizou' : 'pessoas realizaram'}</span>
              <span><strong>${item.totalCheckins}</strong> ${item.totalCheckins === 1 ? 'dia registrado' : 'dias registrados'}</span>
              ${
                item.completedGoalCount > 0
                  ? `<span><strong>${item.completedGoalCount}</strong> ${item.completedGoalCount === 1 ? 'completou' : 'completaram'} ${item.targetDays}/${item.targetDays}</span>`
                  : ''
              }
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
   * Renderiza a lista de tokens, missões (com incentivos) e leituras diárias na área do organizador.
   * @param {{tokens: Array, missions: Array, readings: Array}} data
   * @returns {void}
   */
  renderAdminView({ tokens, missions, readings }) {
    if (!tokens.length) {
      this.el.adminTokensList.innerHTML =
        '<p class="empty-state">Nenhum token criado ainda.</p>';
    } else {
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

    if (!missions.length) {
      this.el.adminMissionsList.innerHTML =
        '<p class="empty-state">Nenhuma missão cadastrada.</p>';
    } else {
      this.el.adminMissionsList.innerHTML = missions
        .map((mission) => {
          const typeLabel = mission.type === 'weekly' ? 'Semanal' : 'Fixa diária';
          const statusLabel = mission.active ? 'Ativa' : 'Pausada';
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

          return `
            <div class="admin-mission-item">
              <div class="admin-mission-item__header">
                <strong>${escapeHtml(mission.title)}</strong>
                <span class="pill ${mission.active ? 'pill--blue' : 'pill--neutral'}">${statusLabel}</span>
              </div>
              <span class="admin-mission-meta">${typeLabel} • Meta: ${mission.targetDays} dias/semana</span>
              <div class="item-actions">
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

              <div class="admin-encouragements-box">
                <span class="admin-mission-meta"><strong>Incentivos vinculados (${encouragements.length})</strong></span>
                ${encListHtml}
                <form class="admin-inline-enc-form" data-action="add-encouragement-form" data-mission-id="${escapeHtml(mission.id)}">
                  <input type="hidden" name="encouragementId" value="">
                  <input type="text" name="text" class="form-input" placeholder="Adicionar frase de incentivo..." required>
                  <input type="text" name="citation" class="form-input" placeholder="Citação (ex.: Diário da Juventude, p. 55)">
                  <div class="item-actions">
                    <button type="submit" class="btn btn--secondary btn--sm" data-role="enc-submit">Adicionar incentivo</button>
                    <button type="button" class="btn btn--ghost btn--sm is-hidden" data-action="cancel-encouragement-edit">Cancelar</button>
                  </div>
                </form>
              </div>
            </div>
          `;
        })
        .join('');
    }

    if (!readings.length) {
      this.el.adminReadingsList.innerHTML =
        '<p class="empty-state">Nenhuma leitura diária cadastrada ainda.</p>';
    } else {
      this.el.adminReadingsList.innerHTML = readings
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
    }
  }
}
