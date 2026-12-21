import type { Policy, SupplierMaster } from "../domain/types";

// SYNTHETIC supplier masters. Names are fictional.
export const SUPPLIERS: SupplierMaster[] = [
  { id: "northstar", name: "Northstar Packaging Industries", contactName: "R. Deshmukh", email: "sales@northstar-pack.example", city: "Bhosari, Pune" },
  { id: "primecorr", name: "PrimeCorr Containers Pvt Ltd", contactName: "S. Iyer", email: "quotes@primecorr.example", city: "Daman" },
  { id: "ecoboard", name: "EcoBoard Solutions LLP", contactName: "Meena Kulkarni", email: "meena@ecoboard.example", city: "Nashik" },
  { id: "metropack", name: "MetroPack Global", contactName: "J. Fernandes", email: "export@metropack.example", city: "Vapi" },
  { id: "zenith", name: "Zenith Corrugators", contactName: "Sanjay Patil", email: "sanjay@zenithcorr.example", city: "Shirwal, Satara" },
];

export const DEFAULT_POLICY: Policy = {
  compareExGst: true,
  mandatoryLeadTimeMaxDays: 21,
  requiredPaymentDays: 60,
  freightAllowancePct: null,
};

// The buyer's own record of last year's contract with Zenith (used to resolve
// "rest same as last year"). INR per RFQ unit, ex-GST. SYNTHETIC.
export const HISTORICAL_CONTRACTS: Record<string, { contractRef: string; validTo: string; rates: Record<string, number> }> = {
  zenith: {
    contractRef: "KHA/PKG/2025-26/031",
    validTo: "2026-09-30",
    rates: {
      L01: 10.9, L02: 14.6, L03: 19.4, L04: 25.3, L05: 46.2, L06: 55.1, L07: 61.8, L08: 74.9,
      L09: 46.9, L10: 23.4, L11: 8.4, L12: 11.2, L13: 151.0, L14: 212.5, L15: 9.6, L16: 15.8,
      L17: 23.1, L18: 17.9, L19: 52.6, L20: 389.0, L21: 466.0, L22: 72.4, L23: 492.0, L24: 5.6,
      L25: 15.9, L26: 39.4, L27: 18.8, L28: 23.9, L29: 41.7, L30: 168.0,
    },
  },
};
