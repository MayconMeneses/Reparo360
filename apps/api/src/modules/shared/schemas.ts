import { normalizePhone } from "@reparo360/domain";
import { z } from "zod";

/** Telefone sempre em dígitos (DDD + número). Usado por clientes, empresa e cadastro do Master. */
export const phone = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const normalized = normalizePhone(value);
    if (!normalized) ctx.addIssue({ code: "custom", message: "Telefone inválido. Informe DDD e número." });
    return normalized ?? "";
  });
