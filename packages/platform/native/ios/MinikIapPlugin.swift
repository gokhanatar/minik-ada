import Capacitor
import Foundation
import StoreKit

/// Minik Ada mağaza köprüsü, iOS (K12, docs/42 §3.5.1): StoreKit 2. Yalnızca tüketilmeyen ürünler;
/// tüketilen ürün ve abonelik yok (1.0).
/// - Açılışta ilk iş `Transaction.updates` dinlenir (Ask to Buy onayı, başka cihaz, iade).
/// - Yalnızca `VerificationResult.verified` ve paket kimliği bizim olan, tüketilmeyen işlem
///   `verified: true` olarak JS'e gider; doğrulanmamış olan yine özetlenir ama JS teslim etmez.
/// - `finish()` JS teslimi kalıcı yazdıktan SONRA çağrılır (docs/25 §3.7-2).
/// - Geri yükleme `AppStore.sync()` (kimlik sorabilir); olağan açılışta `currentEntitlements` yeter.
/// JS'e yalnızca işlem özeti geçer (packages/platform/src/capacitor/native-iap.ts).
/// Gereken: iOS 15+ (Capacitor 8 alt sınırı), App hedefinde "In-App Purchase" yeteneği.
@objc(MinikIapPlugin)
public class MinikIapPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MinikIapPlugin"
    public let jsName = "MinikIap"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getProducts", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ownedTransactions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
    ]

    private var updatesTask: Task<Void, Never>?
    /// Yalnızca ana aktörde erişilir.
    @MainActor private var products: [String: Product] = [:]
    @MainActor private var unfinished: [UInt64: Transaction] = [:]
    @MainActor private var purchasing = false

    override public func load() {
        updatesTask = Task.detached(priority: .background) { [weak self] in
            for await result in Transaction.updates {
                await self?.handleUpdate(result)
            }
        }
    }

    deinit {
        updatesTask?.cancel()
    }

    // MARK: - Özet ve doğrulama

    @MainActor
    private func summary(_ result: VerificationResult<Transaction>, needsFinish: Bool) -> [String: Any] {
        let tx: Transaction
        var verified: Bool
        switch result {
        case .verified(let t):
            tx = t
            verified = true
        case .unverified(let t, _):
            tx = t
            verified = false
        }
        verified = verified && tx.appBundleID == Bundle.main.bundleIdentifier && tx.productType == .nonConsumable
        return [
            "productId": tx.productID,
            "txId": String(tx.id),
            "originalTxId": String(tx.originalID),
            "purchasedAt": (tx.purchaseDate.timeIntervalSince1970 * 1000).rounded(),
            "state": tx.revocationDate == nil ? "purchased" : "revoked",
            "ownership": tx.ownershipType == .familyShared ? "family_shared" : "purchased",
            "verified": verified,
            "needsFinish": needsFinish && tx.revocationDate == nil,
            "proof": result.jwsRepresentation,
        ]
    }

    @MainActor
    private func remember(_ result: VerificationResult<Transaction>) {
        if case .verified(let tx) = result { unfinished[tx.id] = tx }
    }

    @MainActor
    private func handleUpdate(_ result: VerificationResult<Transaction>) async {
        let tx = result.unsafePayloadValue
        if tx.revocationDate == nil { remember(result) }
        notifyListeners("transactionUpdated", data: summary(result, needsFinish: tx.revocationDate == nil))
    }

    /// Bitirilmemiş işlemler; `needsFinish` bunlardan hesaplanır.
    @MainActor
    private func refreshUnfinished() async -> Set<UInt64> {
        var ids = Set<UInt64>()
        for await result in Transaction.unfinished {
            if case .verified(let tx) = result {
                unfinished[tx.id] = tx
                ids.insert(tx.id)
            }
        }
        return ids
    }

    @MainActor
    private func owned() async -> [[String: Any]] {
        let open = await refreshUnfinished()
        var out: [[String: Any]] = []
        for await result in Transaction.currentEntitlements {
            let tx = result.unsafePayloadValue
            guard tx.productType == .nonConsumable else { continue }
            out.append(summary(result, needsFinish: open.contains(tx.id)))
        }
        // `currentEntitlements` iade/iptal edilmiş işlemi hiç listelemez. Geri alma yalnızca açık
        // `revocationDate` ile yapılır (JS tarafı iOS'ta "listede yok"u geri alma saymaz), bu yüzden
        // güncel sahipliği olmayan ürünlerin iptal edilmiş işlemleri ayrıca `revoked` olarak bildirilir.
        let current = Set(out.compactMap { $0["productId"] as? String })
        var reported = Set<String>()
        for await result in Transaction.all {
            guard case .verified(let tx) = result, tx.productType == .nonConsumable, tx.revocationDate != nil,
                  !current.contains(tx.productID), !reported.contains(tx.productID) else { continue }
            reported.insert(tx.productID)
            out.append(summary(result, needsFinish: false))
        }
        return out
    }

    private func code(_ error: Error) -> String {
        if let e = error as? StoreKitError {
            switch e {
            case .networkError: return "OFFLINE"
            case .notAvailableInStorefront: return "NOT_FOUND"
            case .userCancelled: return "CANCELLED"
            default: return "INTERNAL"
            }
        }
        if let e = error as? Product.PurchaseError {
            switch e {
            case .productUnavailable: return "NOT_FOUND"
            case .purchaseNotAllowed: return "UNAVAILABLE"
            default: return "INVALID"
            }
        }
        if (error as NSError).domain == NSURLErrorDomain { return "OFFLINE" }
        return "INTERNAL"
    }

    // MARK: - JS yöntemleri

    @objc func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": AppStore.canMakePayments])
    }

    @objc func getProducts(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        Task { @MainActor in
            do {
                let list = try await Product.products(for: ids)
                var out: [[String: Any]] = []
                for p in list where p.type == .nonConsumable {
                    self.products[p.id] = p
                    let minor = NSDecimalNumber(decimal: p.price * 100).rounding(accordingToBehavior: nil).intValue
                    out.append([
                        "id": p.id,
                        "displayPrice": p.displayPrice,
                        "priceMinor": minor,
                        "currencyCode": p.priceFormatStyle.currencyCode,
                        "title": p.displayName,
                        "familyShareable": p.isFamilyShareable,
                    ])
                }
                call.resolve(["products": out])
            } catch {
                call.reject(error.localizedDescription, self.code(error))
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), !id.isEmpty else {
            call.reject("id yok", "INVALID")
            return
        }
        Task { @MainActor in
            if self.purchasing {
                call.reject("satın alma sürüyor", "BUSY")
                return
            }
            self.purchasing = true
            defer { self.purchasing = false }
            do {
                var product = self.products[id]
                if product == nil {
                    product = try await Product.products(for: [id]).first
                    if let p = product { self.products[id] = p }
                }
                guard let product = product, product.type == .nonConsumable else {
                    call.reject("ürün yok", "NOT_FOUND")
                    return
                }
                let result = try await product.purchase()
                switch result {
                case .success(let verification):
                    // Doğrulanmamış işlem bitirilmez ve teslim edilmez; JS `verified: false` görür.
                    self.remember(verification)
                    call.resolve(["result": "purchased", "transaction": self.summary(verification, needsFinish: true)])
                case .pending:
                    // Ask to Buy / SCA: onay gelince `Transaction.updates` bildirir.
                    call.resolve(["result": "pending"])
                case .userCancelled:
                    call.resolve(["result": "cancelled"])
                @unknown default:
                    call.reject("bilinmeyen sonuç", "INTERNAL")
                }
            } catch {
                if let e = error as? StoreKitError, case .userCancelled = e {
                    call.resolve(["result": "cancelled"])
                } else {
                    call.reject(error.localizedDescription, self.code(error))
                }
            }
        }
    }

    @objc func ownedTransactions(_ call: CAPPluginCall) {
        Task { @MainActor in
            call.resolve(["transactions": await self.owned()])
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        Task { @MainActor in
            do {
                try await AppStore.sync()
                call.resolve(["transactions": await self.owned()])
            } catch {
                call.reject(error.localizedDescription, self.code(error))
            }
        }
    }

    /// İdempotent: işlem zaten bitirilmişse başarılı döner.
    @objc func finish(_ call: CAPPluginCall) {
        guard let raw = call.getString("txId"), let id = UInt64(raw) else {
            call.reject("txId yok", "INVALID")
            return
        }
        Task { @MainActor in
            if self.unfinished[id] == nil { _ = await self.refreshUnfinished() }
            if let tx = self.unfinished.removeValue(forKey: id) { await tx.finish() }
            call.resolve()
        }
    }
}
