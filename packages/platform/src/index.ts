export { NativeStorage } from "./capacitor/native-storage";
export { IdbStorage } from "./web/idb-storage";
export { NativeIap } from "./capacitor/native-iap";
export { FakeIap, fakeCatalog, type FakeIapOptions, type FakeScenario } from "./web/fake-iap";
export { hashTxId, StoreEntitlements, storeHost, type EntitlementHost, type Iap, type IapError, type IapErrorCode, type IapResult, type IapStore, type OwnedTransaction, type PurchaseOutcome, type RefreshOutcome, type StoreEntitlementsOptions, type StoreProduct } from "./iap";
export { GATE_RULES, isGateTokenValid, ParentGate, redeemGateToken, type GateAnswer, type GateDeps, type GateQuestion, type GateScope, type GateState, type GateToken } from "./parent-gate";
export { checkSpendLimit, effectiveLimit, monthKey, SPEND_LIMIT_DEFAULT, SPEND_LIMIT_OPTIONS, spentThisMonth, type SpendCheck, type SpendCheckInput } from "./parent-gate-spend";
export { NativeShare } from "./capacitor/native-share";
export { FakeShare, neutralFileName, ShareGateway, WebShare, type Share, type ShareErrorCode, type ShareImageInput, type ShareOutcome, type ShareResult } from "./share";
