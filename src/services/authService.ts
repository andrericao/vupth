import { api } from './api';
import { CABECALHO_DO_MODO, modoCookieWeb } from './modoCookieWeb';

export interface RegisterRequest {
  email: string;
  password: string;
}

export interface RegisterResponse {
  id: string;
  email: string;
  created_at: string;
  user_roles: string[];
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: {
    id: string;
    email: string;
    roles: string[];
  };
  /** Ausente no modo cookie da web (DEC-179): o token vai no cookie HttpOnly. */
  tokens?: {
    access_token: string;
    refresh_token: string;
    expires_in: number;
  };
}

export interface RefreshResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export const authService = {
  register(data: RegisterRequest) {
    return api.post<RegisterResponse>('/auth/register', data);
  },

  login(data: LoginRequest) {
    // token-web-httponly (DEC-179): na web com a chave ligada, pede o modo cookie.
    return api.post<LoginResponse>('/auth/login', data, modoCookieWeb() ? { headers: { ...CABECALHO_DO_MODO } } : undefined);
  },

  refresh(refreshToken: string) {
    return api.post<RefreshResponse>('/auth/refresh', { refresh_token: refreshToken });
  },

  logout(accessToken: string, refreshToken: string | null) {
    // Modo cookie (DEC-179): o servidor apaga os cookies (204).
    if (modoCookieWeb()) return api.post('/auth/web/logout');
    // O corpo e obrigatorio: sem ele o servidor recusa e a sessao segue viva por ate 7 dias (DEC-419).
    return api.post('/auth/logout', { refresh_token: refreshToken }, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },

  // Esqueci minha senha (backend 2026-07-22, fatia 1). Público; SEMPRE 200,
  // exista o e-mail ou não (anti-enumeração). Envia código de 6 dígitos por
  // e-mail (validade 15min, uso único, máx 5 tentativas).
  //
  // ⏱️ Timeout PRÓPRIO de 20s (o global é 90s, dimensionado p/ o cold start do
  // Render): o backend envia o e-mail DENTRO do request, por SMTP síncrono, e
  // com o servidor já quente ele penou até o teto sem responder (device Andre
  // 2026-08-01). Um SMTP que trava não pode prender a tela por 90s.
  forgotPassword(email: string) {
    return api.post('/auth/forgot-password', { email }, { timeout: 20000 });
  },

  // excluir-pela-web (CLI-17, Backend exclusao-por-link): publicos, para a pagina /excluir-conta sem o app.
  // request: sempre 202 (anti-enumeracao); o link (?token=, 30 min) vai ao e-mail cadastrado.
  pedirLinkDeExclusao(email: string) {
    return api.post('/auth/account-deletion/request', { email: email.trim() }, { timeout: 20000 });
  },
  // De qual conta e o link (e-mail mascarado). 410 ACCOUNT_DELETION_LINK_INVALID se nao serve mais.
  conferirLinkDeExclusao(token: string) {
    return api.get<{ email: string; expiresAt: string }>(`/auth/account-deletion/${encodeURIComponent(token)}`);
  },
  // Confere a senha e exclui. 401 senha errada, 409 compromisso vivo (os portoes do app), 410 link.
  confirmarExclusao(token: string, password: string) {
    return api.post('/auth/account-deletion/confirm', { token, password });
  },

  // Confere o código e troca a senha (queima o código). Erros:
  // 400 RESET_CODE_INVALID (inexistente/errado/usado/esgotado/e-mail desconhecido),
  // 400 RESET_CODE_EXPIRED, 422 validação.
  resetPassword(email: string, code: string, newPassword: string) {
    return api.post('/auth/reset-password', { email, code, new_password: newPassword });
  },
};
