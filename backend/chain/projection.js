export function emptyProjection() {
  return { approvals: {}, tokens: {}, properties: {}, validators: {}, sales: {}, accepted: {}, active: {}, credits: {}, duration: 86400 };
}

export function applyEvent(state, event) {
  const p = event.payload;
  switch (event.kind) {
    case "ValidatorChanged":
      state.validators[p.account] = { active: p.active, epoch: p.epoch };
      break;
    case "PropertyApproved":
      state.approvals[p.propertyKey] = p;
      break;
    case "ApprovalInvalidated":
      delete state.approvals[p.propertyKey];
      break;
    case "PropertyMinted":
      delete state.approvals[p.propertyKey];
      state.tokens[p.tokenId] = { owner: p.recipient, propertyKey: p.propertyKey, versionRef: p.versionRef };
      state.properties[p.propertyKey] = p.tokenId;
      break;
    case "Transfer":
      if (state.tokens[p.tokenId]) state.tokens[p.tokenId].owner = p.to;
      break;
    case "AgreementAccepted":
      state.sales[p.agreementId] = { ...p, state: "waiting" };
      state.active[p.tokenId] = p.agreementId;
      state.accepted[p.nonce] = p.agreementId;
      break;
    case "DepositReceived":
      state.sales[p.agreementId].state = "funded";
      break;
    case "AgreementSettled":
    case "AgreementCancelled":
    case "AgreementExpired":
      state.sales[p.agreementId].state = {
        AgreementSettled: "settled", AgreementCancelled: "cancelled", AgreementExpired: "expired",
      }[event.kind];
      delete state.active[p.tokenId];
      break;
    case "CreditAccrued":
    case "CreditWithdrawn": {
      const before = BigInt(state.credits[p.beneficiary] || "0");
      const delta = BigInt(p.amountWei) * (event.kind === "CreditAccrued" ? 1n : -1n);
      if (before + delta < 0n) throw new Error("Proyección de crédito inconsistente.");
      state.credits[p.beneficiary] = (before + delta).toString();
      break;
    }
    case "DurationChanged":
      state.duration = Number(p.newDuration);
      break;
  }
}
