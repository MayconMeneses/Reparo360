// O Brasil não tem horário de verão desde 2019; America/Sao_Paulo é UTC-03:00 fixo. Se voltar, trocar por Temporal/Intl.
export const BRT = "-03:00";
export const DAY_MS = 86_400_000;
export const MAX_PERIOD_DAYS = 366;

const saoPaulo = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });

/**
 * Converte AAAA-MM-DD no início do dia em São Paulo. Datas que não existem no calendário
 * (2026-02-30) viram outro dia na conversão, então a ida e volta precisa devolver o mesmo texto.
 */
export function startOfSaoPauloDay(iso: string): Date | null {
  const parsed = new Date(`${iso}T00:00:00${BRT}`);
  if (Number.isNaN(parsed.getTime())) return null;
  return saoPaulo.format(parsed) === iso ? parsed : null;
}

export const todayInSaoPaulo = (now: Date) => saoPaulo.format(now);
