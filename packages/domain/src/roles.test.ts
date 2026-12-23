import { describe, expect, it } from "vitest";
import { MEMBERSHIP_STATUSES, type MembershipStatus } from "./index.js";

describe("status de vínculo", () => {
  it("inclui pendente, ativo e desativado (convite cria pendente; aceite ativa)", () => {
    expect(MEMBERSHIP_STATUSES).toEqual(["pendente", "ativo", "desativado"]);
    const pendente: MembershipStatus = "pendente";
    expect(MEMBERSHIP_STATUSES).toContain(pendente);
  });
});
