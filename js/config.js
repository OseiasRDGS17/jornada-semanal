/**
 * Configurações centrais da aplicação.
 * Quando desejar ativar o banco na nuvem (Supabase), basta preencher
 * `supabaseUrl` e `supabaseAnonKey` e executar o arquivo `supabase-schema.sql`.
 */
export const AppConfig = {
  appName: 'Jornada Semanal',
  appSubtitle: 'Pequenos passos diários que fortalecem o grupo',
  footerNote: 'Espaço coletivo e anônimo — sem rankings, apenas incentivo mútuo.',

  /**
   * Identidade do Encontro (Tema, Contagem Regressiva e Logo).
   * Quando o logo estiver pronto, salve o arquivo na pasta (ex.: 'assets/logo-encontro.png')
   * e informe o caminho abaixo para substituir automaticamente o emblema tricolor.
   */
  eventName: '2º Encontro da JS da CRE SUL',
  eventTheme: 'Juventude Soka que vive com base em um nobre ideal',
  eventDate: '2027-03-06',
  eventEndDate: '2027-03-07',
  eventLogoUrl: '',
  journeyStartMonday: '2026-12-21',
  journeyTotalWeeks: 11,

  /**
   * Senha simples para acessar a aba de Organização (Admin).
   * Recomenda-se alterar antes de publicar para o grupo.
   */
  adminPasscode: '2026',

  /**
   * Credenciais do Supabase (deixe vazio para usar o modo demonstração local).
   */
  supabaseUrl: 'https://fuvnzxdjoheoapaftfoq.supabase.co',
  supabaseAnonKey: 'sb_publishable_LUW0hON-cSPiYuroeFE9-w_0QsE2gTv',

  /**
   * Prefixo usado nas chaves do localStorage.
   */
  storagePrefix: 'bsgi_jornada_v1',

  /**
   * Missões iniciais criadas automaticamente no modo local.
   */
  defaultMissions: [
    {
      id: 'weekly-daimoku-5m',
      title: 'Realizar 5 minutos de Daimoku',
      description: 'Reserve ao menos 5 minutinhos por dia nesta semana para recitar Daimoku com calma e foco.',
      serraNote: 'Nos Caminhos de Pedra, na Serra Gaúcha, cada bloco assentado sustenta uma história inteira — assim também cada minuto de oração constrói nossa jornada.',
      type: 'weekly',
      trackingMode: 'daily',
      targetDays: 7,
      startDate: '',
      endDate: '',
      active: true,
      encouragements: [
        {
          id: 'enc-daimoku-1',
          text: 'Mesmo poucos minutos de Daimoku sincero renovam a coragem e iluminam o rumo do nosso dia.',
          citation: 'Incentivo de exemplo — edite na aba Organizar',
        },
      ],
    },
    {
      id: 'special-gongyo-ano-novo',
      title: 'Realizar o Gongyo de Ano Novo',
      description: 'Iniciar 2027 com determinação renovada realizando o Gongyo de Ano Novo.',
      type: 'weekly',
      trackingMode: 'single',
      targetDays: 1,
      startDate: '2027-01-01',
      endDate: '2027-01-04',
      active: true,
      encouragements: [],
    },
    {
      id: 'fixed-gongyo',
      title: 'Realizar o Gongyo',
      description: 'Prática diária de manhã ou à noite, no seu ritmo.',
      type: 'fixed',
      trackingMode: 'daily',
      targetDays: 7,
      startDate: '',
      endDate: '',
      active: true,
      encouragements: [
        {
          id: 'enc-gongyo-1',
          text: 'Hoje eu dormi bem e fiz meu Gongyo com determinação renovada.',
          citation: 'Diário da Juventude, p. 55 (exemplo)',
        },
      ],
    },
    {
      id: 'fixed-incentivo',
      title: 'Ler um incentivo',
      description: 'Ler uma passagem, orientação ou incentivo do dia.',
      type: 'fixed',
      trackingMode: 'daily',
      targetDays: 7,
      startDate: '',
      endDate: '',
      active: true,
      encouragements: [],
    },
    {
      id: 'fixed-sono',
      title: 'Dormir um sono com qualidade',
      description: 'Cuidar do descanso para ter disposição nas atividades e no dia a dia.',
      type: 'fixed',
      trackingMode: 'daily',
      targetDays: 7,
      startDate: '',
      endDate: '',
      active: true,
      encouragements: [],
    },
  ],

  /**
   * Leitura diária de exemplo criada para a data de hoje no modo local.
   */
  defaultDailyReading: {
    title: 'Diário da Juventude — Trecho de exemplo',
    content:
      'Aqui entra o texto completo do dia (pode ser um trecho mais longo, com vários parágrafos).\n\nComo esta caixa começa recolhida no botão "Dia de hoje", quem quiser fazer essa leitura opcional basta tocar para expandir e ler com tranquilidade antes ou depois das missões.',
    citation: 'Diário da Juventude (edite ou cadastre novas datas na aba Organizar)',
  },

  /**
   * Token inicial de exemplo (válido por 14 dias a partir do primeiro carregamento local).
   */
  defaultTokenCode: 'SEMANA2026',
};
