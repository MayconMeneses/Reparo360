import type { AuthContext } from "../../auth-context.js";

/** Contexto de RLS da requisição: empresa e usuário vêm sempre da sessão, nunca do corpo. */
export const ctxOf = (auth: AuthContext) => ({ tenantId: auth.tenantId, userId: auth.userId });
