# Jornada Semanal — Missões em Grupo

Site leve e responsivo (pensado para abrir direto do WhatsApp no celular) para acompanhar **missões semanais (7/7)** e **missões fixas diárias**, com **painel coletivo anônimo** (sem nomes nem ranking).

---

## Como testar agora no seu computador

Como o projeto usa ES Modules (`type="module"`), abra por um servidor local simples (dentro da pasta `missoes-semanais`):

```powershell
npx serve .
```

* **Token inicial (modo local):** `SEMANA2026`
* **Senha da aba Organizar (Admin):** `2026` (pode alterar em `js/config.js`)

---

## Como colocar no ar 100% de graça (GitHub Pages + Supabase)

### Passo 1: Criar o banco gratuito no Supabase (3 minutos)
1. Acesse [supabase.com](https://supabase.com) e clique em **Start your project** usando sua conta do **GitHub**.
2. Crie um novo projeto gratuito (escolha uma região próxima, como São Paulo).
3. No menu lateral, clique em **SQL Editor** → **New query**.
4. Copie todo o conteúdo de `supabase-schema.sql`, cole lá e clique em **Run**.
5. Em **Project Settings → API**, copie:
   * **Project URL**
   * **anon / public key**
6. Abra o arquivo `js/config.js`, cole os dois valores em `supabaseUrl` e `supabaseAnonKey`, e troque `adminPasscode` para uma senha só sua.

### Passo 2: Publicar no GitHub Pages (2 minutos)
1. Crie um repositório no seu GitHub (ex.: `jornada-semanal`) e suba os arquivos desta pasta.
2. No repositório, vá em **Settings → Pages**.
3. Em **Source**, selecione **Deploy from a branch** → branch `main` → pasta `/ (root)` → **Save**.
4. Em cerca de 1 minuto seu link estará no ar (`https://seu-usuario.github.io/jornada-semanal/`).

### Passo 3: Compartilhar no WhatsApp
1. Acesse o site, vá na aba **Organizar**, digite sua senha e crie um token com a validade desejada (ex.: `7` dias).
2. Clique em **Copiar link** ou **Enviar no WhatsApp**.
3. Quem abrir o link já verá o token preenchido automaticamente — só precisa informar o celular (para não duplicar e recuperar seu progresso depois) e começar a marcar os dias!
