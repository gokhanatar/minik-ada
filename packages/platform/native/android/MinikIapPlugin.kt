package com.minikada.iap

import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.minikada.game.BuildConfig
import java.security.KeyFactory
import java.security.Signature
import java.security.spec.X509EncodedKeySpec

/**
 * Minik Ada mağaza köprüsü, Android (K12, docs/42 §3.5.2): Google Play Billing Library 8.
 * Yalnızca tek seferlik (INAPP) tüketilmeyen ürünler; `consume` hiçbir zaman çağrılmaz, abonelik yok.
 * - Bağlantı koparsa üstel geri çekilmeyle yeniden bağlanır (1 sn -> 60 sn tavan); bekleyen satın
 *   almalar etkin (PENDING: nakit/ebeveyn onayı; yetki verilmez).
 * - Doğrulama yerel: durum PURCHASED, paket adı bizimki ve JSON + imza Play lisans açık anahtarıyla
 *   RSA denetimi. Anahtar repoda YOKTUR: `apps/game/android/app/build.gradle` onu derleme anında
 *   `MINIK_PLAY_PUBLIC_KEY` ortam değişkeninden ya da git'e girmeyen `local.properties` /
 *   `~/.gradle/gradle.properties` değerinden `BuildConfig.MINIK_PLAY_PUBLIC_KEY` alanına yazar.
 *   Anahtar boşsa: release derlemede doğrulama BAŞARISIZ (alım teslim edilmez, JS `unverified` görür);
 *   debug derlemede paket adı denetimiyle geçilir ve günlüğe uyarı yazılır.
 * - Acknowledge JS teslimi kalıcı yazdıktan SONRA `finish` ile istenir; yapılmazsa Play 3 gün içinde
 *   iade eder, bu yüzden JS her açılış ve ön plana dönüşte yeniden dener (`needsFinish`).
 * JS'e yalnızca işlem özeti geçer (packages/platform/src/capacitor/native-iap.ts).
 * Derleme: uygulama modülünde Kotlin eklentisi + `com.android.billingclient:billing:8.0.0`.
 */
@CapacitorPlugin(name = "MinikIap")
class MinikIapPlugin : Plugin() {

    private lateinit var client: BillingClient
    private val main = Handler(Looper.getMainLooper())
    private val waiting = mutableListOf<(BillingResult) -> Unit>()
    private var connecting = false
    private var backoffMs = 1_000L
    private val details = mutableMapOf<String, ProductDetails>()
    private var purchaseCall: PluginCall? = null
    private var purchaseProduct: String? = null

    private val updates = PurchasesUpdatedListener { result, purchases -> onPurchasesUpdated(result, purchases) }

    override fun load() {
        client = BillingClient.newBuilder(context)
            .setListener(updates)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .build()
        connect { }
    }

    override fun handleOnDestroy() {
        main.removeCallbacksAndMessages(null)
        if (::client.isInitialized) client.endConnection()
    }

    // --- Bağlantı ------------------------------------------------------------------------------

    @Synchronized
    private fun connect(done: (BillingResult) -> Unit) {
        if (client.isReady) {
            done(ok())
            return
        }
        waiting.add(done)
        if (connecting) return
        connecting = true
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                val list: List<(BillingResult) -> Unit>
                synchronized(this@MinikIapPlugin) {
                    connecting = false
                    if (result.responseCode == BillingClient.BillingResponseCode.OK) backoffMs = 1_000L
                    list = waiting.toList()
                    waiting.clear()
                }
                list.forEach { it(result) }
            }

            override fun onBillingServiceDisconnected() {
                synchronized(this@MinikIapPlugin) { connecting = false }
                scheduleReconnect()
            }
        })
    }

    private fun scheduleReconnect() {
        val delay = backoffMs
        backoffMs = (backoffMs * 2).coerceAtMost(60_000L)
        main.postDelayed({ connect { } }, delay)
    }

    private fun ok(): BillingResult = BillingResult.newBuilder().setResponseCode(BillingClient.BillingResponseCode.OK).build()

    private fun ready(call: PluginCall, then: () -> Unit) {
        connect { r ->
            if (r.responseCode == BillingClient.BillingResponseCode.OK) then() else reject(call, r)
        }
    }

    private fun codeOf(r: BillingResult): String = when (r.responseCode) {
        BillingClient.BillingResponseCode.SERVICE_DISCONNECTED,
        BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE,
        BillingClient.BillingResponseCode.NETWORK_ERROR -> "OFFLINE"
        BillingClient.BillingResponseCode.BILLING_UNAVAILABLE,
        BillingClient.BillingResponseCode.FEATURE_NOT_SUPPORTED -> "UNAVAILABLE"
        BillingClient.BillingResponseCode.ITEM_UNAVAILABLE -> "NOT_FOUND"
        BillingClient.BillingResponseCode.DEVELOPER_ERROR -> "INVALID"
        else -> "INTERNAL"
    }

    private fun reject(call: PluginCall, r: BillingResult) {
        call.reject("billing ${r.responseCode}: ${r.debugMessage}", codeOf(r))
    }

    // --- Doğrulama ve özet ---------------------------------------------------------------------

    private var warnedNoKey = false

    private fun verify(p: Purchase): Boolean {
        if (p.packageName != context.packageName) return false
        val key = BuildConfig.MINIK_PLAY_PUBLIC_KEY
        if (key.isEmpty()) {
            // Release'de anahtarsız doğrulama olmaz; debug'da yalnızca paket adı denetimiyle izin verilir.
            if (!BuildConfig.DEBUG) return false
            if (!warnedNoKey) {
                warnedNoKey = true
                Log.w("MinikIap", "MINIK_PLAY_PUBLIC_KEY tanımlı değil: debug derlemede imza doğrulaması atlandı (yalnızca paket adı denetlendi).")
            }
            return true
        }
        return try {
            val pub = KeyFactory.getInstance("RSA").generatePublic(X509EncodedKeySpec(Base64.decode(key, Base64.DEFAULT)))
            val sig = Signature.getInstance("SHA1withRSA")
            sig.initVerify(pub)
            sig.update(p.originalJson.toByteArray(Charsets.UTF_8))
            sig.verify(Base64.decode(p.signature, Base64.DEFAULT))
        } catch (e: Exception) {
            false
        }
    }

    private fun txJson(p: Purchase, productId: String): JSObject {
        val purchased = p.purchaseState == Purchase.PurchaseState.PURCHASED
        val o = JSObject()
        o.put("productId", productId)
        o.put("txId", p.purchaseToken)
        o.put("originalTxId", p.orderId ?: p.purchaseToken)
        o.put("purchasedAt", p.purchaseTime)
        o.put("state", if (purchased) "purchased" else "pending")
        o.put("ownership", "purchased")
        o.put("verified", verify(p))
        o.put("needsFinish", purchased && !p.isAcknowledged)
        o.put("proof", p.purchaseToken)
        return o
    }

    /** Çoklu adet kapalı: her satın almada tek ürün beklenir; yine de her ürün ayrı özetlenir. */
    private fun summarize(list: List<Purchase>): JSArray {
        val out = JSArray()
        for (p in list) {
            if (p.purchaseState == Purchase.PurchaseState.UNSPECIFIED_STATE) continue
            for (id in p.products) out.put(txJson(p, id))
        }
        return out
    }

    // --- JS yöntemleri -------------------------------------------------------------------------

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        connect { r ->
            val o = JSObject()
            o.put("available", r.responseCode == BillingClient.BillingResponseCode.OK)
            call.resolve(o)
        }
    }

    @PluginMethod
    fun getProducts(call: PluginCall) {
        val ids = call.getArray("ids")?.toList<String>() ?: emptyList()
        if (ids.isEmpty()) {
            val o = JSObject()
            o.put("products", JSArray())
            call.resolve(o)
            return
        }
        ready(call) {
            val products = ids.map {
                QueryProductDetailsParams.Product.newBuilder().setProductId(it).setProductType(BillingClient.ProductType.INAPP).build()
            }
            client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(products).build()) { r, res ->
                if (r.responseCode != BillingClient.BillingResponseCode.OK) {
                    reject(call, r)
                    return@queryProductDetailsAsync
                }
                val arr = JSArray()
                for (pd in res.productDetailsList) {
                    val offer = pd.oneTimePurchaseOfferDetails ?: continue
                    synchronized(this) { details[pd.productId] = pd }
                    val o = JSObject()
                    o.put("id", pd.productId)
                    o.put("displayPrice", offer.formattedPrice)
                    o.put("priceMinor", offer.priceAmountMicros / 10_000L)
                    o.put("currencyCode", offer.priceCurrencyCode)
                    o.put("title", pd.name)
                    // Google Play uygulama içi ürünleri aile kitaplığına almaz (docs/25 §3.8).
                    o.put("familyShareable", false)
                    arr.put(o)
                }
                val out = JSObject()
                out.put("products", arr)
                call.resolve(out)
            }
        }
    }

    @PluginMethod
    fun purchase(call: PluginCall) {
        val id = call.getString("id")
        if (id.isNullOrEmpty()) {
            call.reject("id yok", "INVALID")
            return
        }
        synchronized(this) {
            if (purchaseCall != null) {
                call.reject("satın alma sürüyor", "BUSY")
                return
            }
            purchaseCall = call
            purchaseProduct = id
        }
        connect { c ->
            if (c.responseCode != BillingClient.BillingResponseCode.OK) finishCall()?.let { reject(it, c) }
            else withDetails(id, { pd -> launch(pd) }, { r -> finishCall()?.let { reject(it, r) } })
        }
    }

    private fun withDetails(id: String, then: (ProductDetails) -> Unit, fail: (BillingResult) -> Unit) {
        synchronized(this) { details[id] }?.let {
            then(it)
            return
        }
        val product = QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(BillingClient.ProductType.INAPP).build()
        client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(listOf(product)).build()) { r, res ->
            val pd = res.productDetailsList.firstOrNull { it.productId == id }
            if (r.responseCode == BillingClient.BillingResponseCode.OK && pd != null) {
                synchronized(this) { details[id] = pd }
                then(pd)
            } else {
                fail(if (r.responseCode == BillingClient.BillingResponseCode.OK) BillingResult.newBuilder().setResponseCode(BillingClient.BillingResponseCode.ITEM_UNAVAILABLE).build() else r)
            }
        }
    }

    private fun launch(pd: ProductDetails) {
        val act = activity
        if (act == null) {
            finishCall()?.reject("etkinlik yok", "INTERNAL")
            return
        }
        val params = BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(listOf(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(pd).build()))
            .build()
        act.runOnUiThread {
            val r = client.launchBillingFlow(act, params)
            if (r.responseCode != BillingClient.BillingResponseCode.OK) finishCall()?.let { reject(it, r) }
        }
    }

    @Synchronized
    private fun finishCall(): PluginCall? {
        val c = purchaseCall
        purchaseCall = null
        purchaseProduct = null
        return c
    }

    private fun onPurchasesUpdated(result: BillingResult, purchases: List<Purchase>?) {
        val pid = synchronized(this) { purchaseProduct }
        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                val list = purchases ?: emptyList()
                val mine = if (pid == null) null else list.firstOrNull { pid in it.products }
                for (p in list) {
                    if (p === mine) continue
                    // Askıdaki çağrıya ait olmayan işlem (onaylanan bekleyen, başka akış): dinleyiciye.
                    for (id in p.products) notifyListeners("transactionUpdated", txJson(p, id))
                }
                if (mine != null && pid != null) {
                    val call = finishCall() ?: return
                    val o = JSObject()
                    if (mine.purchaseState == Purchase.PurchaseState.PURCHASED) {
                        o.put("result", "purchased")
                        o.put("transaction", txJson(mine, pid))
                    } else {
                        o.put("result", "pending")
                    }
                    call.resolve(o)
                }
            }
            BillingClient.BillingResponseCode.USER_CANCELED -> {
                val call = finishCall() ?: return
                val o = JSObject()
                o.put("result", "cancelled")
                call.resolve(o)
            }
            BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> {
                // Tüketilmeyen ürün zaten sahipli: mevcut işlemi döndür (ikinci ödeme yok).
                val call = finishCall() ?: return
                queryOwned { r, list ->
                    val p = list.firstOrNull { pid != null && pid in it.products && it.purchaseState == Purchase.PurchaseState.PURCHASED }
                    if (r.responseCode != BillingClient.BillingResponseCode.OK || p == null || pid == null) {
                        reject(call, r)
                    } else {
                        val o = JSObject()
                        o.put("result", "purchased")
                        o.put("transaction", txJson(p, pid))
                        call.resolve(o)
                    }
                }
            }
            else -> finishCall()?.let { reject(it, result) }
        }
    }

    private fun queryOwned(done: (BillingResult, List<Purchase>) -> Unit) {
        connect { c ->
            if (c.responseCode != BillingClient.BillingResponseCode.OK) {
                done(c, emptyList())
                return@connect
            }
            client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()) { r, list ->
                done(r, list)
            }
        }
    }

    @PluginMethod
    fun ownedTransactions(call: PluginCall) {
        queryOwned { r, list ->
            if (r.responseCode != BillingClient.BillingResponseCode.OK) {
                reject(call, r)
                return@queryOwned
            }
            val o = JSObject()
            o.put("transactions", summarize(list))
            call.resolve(o)
        }
    }

    /** Play'de ayrı bir geri yükleme akışı yoktur: güncel sahiplik yeniden sorgulanır. */
    @PluginMethod
    fun restore(call: PluginCall) {
        ownedTransactions(call)
    }

    /** txId = satın alma belirteci. Zaten onaylıysa başarılı döner (idempotent). */
    @PluginMethod
    fun finish(call: PluginCall) {
        val token = call.getString("txId")
        if (token.isNullOrEmpty()) {
            call.reject("txId yok", "INVALID")
            return
        }
        queryOwned { r, list ->
            if (r.responseCode != BillingClient.BillingResponseCode.OK) {
                reject(call, r)
                return@queryOwned
            }
            val p = list.firstOrNull { it.purchaseToken == token }
            if (p == null) {
                call.reject("işlem bulunamadı", "NOT_FOUND")
                return@queryOwned
            }
            if (p.purchaseState != Purchase.PurchaseState.PURCHASED) {
                call.reject("işlem bekliyor", "INVALID")
                return@queryOwned
            }
            if (p.isAcknowledged) {
                call.resolve()
                return@queryOwned
            }
            client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(token).build()) { ack ->
                if (ack.responseCode == BillingClient.BillingResponseCode.OK) call.resolve() else reject(call, ack)
            }
        }
    }
}
