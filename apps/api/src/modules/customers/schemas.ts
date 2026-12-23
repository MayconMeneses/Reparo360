import { z } from "zod";
import { pagination } from "../shared/query.js";
import { phone } from "../shared/schemas.js";
const email = z.email().max(254).transform((value) => value.trim().toLowerCase());
const name = z.string().trim().min(2).max(120);
const notes = z.string().trim().max(1000);

export const createCustomerBody = z.strictObject({
  name,
  phone,
  email: email.optional(),
  notes: notes.optional(),
  /** Confirma o cadastro mesmo havendo cliente com o mesmo telefone (sem fusão automática). */
  confirmDuplicate: z.boolean().optional(),
});

export const updateCustomerBody = z
  .strictObject({
    name: name.optional(),
    phone: phone.optional(),
    email: email.nullable().optional(),
    notes: notes.nullable().optional(),
    /** Confirma a edição mesmo havendo outro cliente com o mesmo telefone. */
    confirmDuplicate: z.boolean().optional(),
  })
  .refine((value) => value.name !== undefined || value.phone !== undefined || value.email !== undefined || value.notes !== undefined, {
    message: "Informe ao menos um campo.",
  });

export const listCustomersQuery = z.strictObject({
  q: z.string().trim().min(1).max(80).optional(),
  ...pagination,
});

export const customerParams = z.strictObject({ customerId: z.uuid() });
