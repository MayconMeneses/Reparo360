import { sql, type SQL } from "drizzle-orm";
import { timestamp, type AnyPgColumn } from "drizzle-orm/pg-core";

export const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
export const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

/** CHECK de lista fechada, gerado a partir das constantes do domínio (uma só fonte). */
export const oneOf = (column: AnyPgColumn, values: readonly string[]): SQL => {
  if (values.length === 0) throw new Error("oneOf exige ao menos um valor");
  for (const value of values) {
    // Literais de domínio não precisam de aspas, barras ou espaços; recusar esses
    // caracteres evita que a lista vire SQL arbitrário no CHECK gerado.
    if (!/^[A-Za-z0-9_./-]{1,64}$/.test(value)) throw new Error(`valor inválido em oneOf: ${value}`);
  }
  return sql`${column} in (${sql.join(values.map((value) => sql.raw(`'${value}'`)), sql`, `)})`;
};
