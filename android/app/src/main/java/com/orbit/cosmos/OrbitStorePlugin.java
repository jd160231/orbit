package com.orbit.cosmos;

import android.app.Activity;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

@CapacitorPlugin(name = "OrbitStore")
public class OrbitStorePlugin extends Plugin implements PurchasesUpdatedListener {
    private static final String DEFAULT_PRODUCT_ID = "com.orbit.cosmos.full_unlock";
    private static final String FALLBACK_PRICE = "$2.99";

    private BillingClient billingClient;
    private final Object connectionLock = new Object();
    private boolean isConnecting = false;
    private final List<ConnectionCallback> pendingCallbacks = new ArrayList<>();

    private final AtomicReference<PluginCall> pendingPurchaseCall = new AtomicReference<>(null);
    private volatile String pendingPurchaseProductId = DEFAULT_PRODUCT_ID;

    private interface ConnectionCallback {
        void onConnected();
        void onError(String message);
    }

    private interface EntitlementCallback {
        void onResult(boolean unlocked, @Nullable String error);
    }

    private interface ProductDetailsCallback {
        void onResult(@Nullable ProductDetails details);
    }

    @Override
    public void load() {
        billingClient = BillingClient.newBuilder(getContext())
                .setListener(this)
                .enablePendingPurchases(
                        PendingPurchasesParams.newBuilder()
                                .enableOneTimeProducts()
                                .build()
                )
                .build();
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (billingClient == null) return;
        ensureConnected(new ConnectionCallback() {
            @Override
            public void onConnected() {
                queryOwnedEntitlement(DEFAULT_PRODUCT_ID, (unlocked, error) -> {
                    if (unlocked) notifyUnlocked(DEFAULT_PRODUCT_ID);
                });
            }

            @Override
            public void onError(String message) {}
        });
    }

    @Override
    protected void handleOnDestroy() {
        PluginCall call = pendingPurchaseCall.getAndSet(null);
        if (call != null) resolvePurchase(call, false, true, false);
        if (billingClient != null) {
            billingClient.endConnection();
            billingClient = null;
        }
        super.handleOnDestroy();
    }

    private void ensureConnected(ConnectionCallback callback) {
        if (billingClient == null) {
            callback.onError("Google Play Billing is unavailable on this device.");
            return;
        }
        boolean startNow = false;
        synchronized (connectionLock) {
            if (billingClient.isReady()) {
                callback.onConnected();
                return;
            }
            pendingCallbacks.add(callback);
            if (!isConnecting) {
                isConnecting = true;
                startNow = true;
            }
        }
        if (startNow) {
            billingClient.startConnection(new BillingClientStateListener() {
                @Override
                public void onBillingSetupFinished(@NonNull BillingResult billingResult) {
                    List<ConnectionCallback> callbacks;
                    synchronized (connectionLock) {
                        isConnecting = false;
                        callbacks = new ArrayList<>(pendingCallbacks);
                        pendingCallbacks.clear();
                    }
                    if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                        for (ConnectionCallback cb : callbacks) cb.onConnected();
                    } else {
                        String detail = billingResult.getDebugMessage();
                        String msg = (detail != null && !detail.isEmpty())
                                ? "Could not connect to Google Play: " + detail
                                : "Could not connect to Google Play right now.";
                        for (ConnectionCallback cb : callbacks) cb.onError(msg);
                    }
                }

                @Override
                public void onBillingServiceDisconnected() {
                    synchronized (connectionLock) {
                        isConnecting = false;
                    }
                }
            });
        }
    }

    private void acknowledgeIfNeeded(@NonNull Purchase purchase, @NonNull Runnable onDone) {
        if (purchase.isAcknowledged() || billingClient == null || !billingClient.isReady()) {
            onDone.run();
            return;
        }
        AcknowledgePurchaseParams params = AcknowledgePurchaseParams.newBuilder()
                .setPurchaseToken(purchase.getPurchaseToken())
                .build();
        billingClient.acknowledgePurchase(params, billingResult -> onDone.run());
    }

    private void queryOwnedEntitlement(@NonNull String productId, @NonNull EntitlementCallback callback) {
        if (billingClient == null || !billingClient.isReady()) {
            callback.onResult(false, "Google Play Billing is not connected.");
            return;
        }
        QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
                .setProductType(BillingClient.ProductType.INAPP)
                .build();
        billingClient.queryPurchasesAsync(params, (billingResult, purchasesList) -> {
            if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                String detail = billingResult.getDebugMessage();
                callback.onResult(false, detail != null && !detail.isEmpty()
                        ? "Could not check purchases: " + detail
                        : "Could not check previous purchases.");
                return;
            }
            if (purchasesList != null) {
                for (Purchase purchase : purchasesList) {
                    if (purchase.getProducts().contains(productId)
                            && purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                        acknowledgeIfNeeded(purchase, () -> callback.onResult(true, null));
                        return;
                    }
                }
            }
            callback.onResult(false, null);
        });
    }

    private void queryProductDetails(@NonNull String productId, @NonNull ProductDetailsCallback callback) {
        QueryProductDetailsParams.Product product = QueryProductDetailsParams.Product.newBuilder()
                .setProductId(productId)
                .setProductType(BillingClient.ProductType.INAPP)
                .build();
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(Collections.singletonList(product))
                .build();
        billingClient.queryProductDetailsAsync(params, (billingResult, result) -> {
            List<ProductDetails> list = result != null ? result.getProductDetailsList() : null;
            if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK
                    && list != null && !list.isEmpty()) {
                callback.onResult(list.get(0));
            } else {
                callback.onResult(null);
            }
        });
    }

    @Nullable
    private ProductDetails.OneTimePurchaseOfferDetails getPrimaryOffer(@NonNull ProductDetails details) {
        List<ProductDetails.OneTimePurchaseOfferDetails> offers = details.getOneTimePurchaseOfferDetailsList();
        if (offers != null && !offers.isEmpty()) return offers.get(0);
        return details.getOneTimePurchaseOfferDetails();
    }

    private void notifyUnlocked(@NonNull String productId) {
        JSObject data = new JSObject();
        data.put("unlocked", true);
        data.put("productId", productId);
        notifyListeners("entitlementChanged", data);
    }

    private void resolvePurchase(@NonNull PluginCall call, boolean unlocked, boolean cancelled, boolean pending) {
        JSObject ret = new JSObject();
        ret.put("unlocked", unlocked);
        ret.put("cancelled", cancelled);
        ret.put("pending", pending);
        call.resolve(ret);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        String productId = call.getString("productId", DEFAULT_PRODUCT_ID);
        ensureConnected(new ConnectionCallback() {
            @Override
            public void onConnected() {
                queryOwnedEntitlement(productId, (unlocked, error) -> {
                    queryProductDetails(productId, details -> {
                        String price = FALLBACK_PRICE;
                        boolean productFound = false;
                        if (details != null) {
                            productFound = true;
                            ProductDetails.OneTimePurchaseOfferDetails offer = getPrimaryOffer(details);
                            if (offer != null && offer.getFormattedPrice() != null) {
                                price = offer.getFormattedPrice();
                            }
                        }
                        if (unlocked) notifyUnlocked(productId);
                        JSObject ret = new JSObject();
                        ret.put("unlocked", unlocked);
                        ret.put("price", price);
                        ret.put("productFound", productFound);
                        call.resolve(ret);
                    });
                });
            }

            @Override
            public void onError(String message) {
                JSObject ret = new JSObject();
                ret.put("unlocked", false);
                ret.put("price", FALLBACK_PRICE);
                ret.put("productFound", false);
                call.resolve(ret);
            }
        });
    }

    @PluginMethod
    public void purchase(PluginCall call) {
        String productId = call.getString("productId", DEFAULT_PRODUCT_ID);
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Unable to open Google Play billing right now.");
            return;
        }
        ensureConnected(new ConnectionCallback() {
            @Override
            public void onConnected() {
                queryOwnedEntitlement(productId, (alreadyUnlocked, err) -> {
                    if (alreadyUnlocked) {
                        notifyUnlocked(productId);
                        resolvePurchase(call, true, false, false);
                        return;
                    }
                    queryProductDetails(productId, details -> {
                        if (details == null) {
                            call.reject("In-app purchase product is not yet available on Google Play.");
                            return;
                        }
                        if (!pendingPurchaseCall.compareAndSet(null, call)) {
                            call.reject("A purchase is already in progress.");
                            return;
                        }
                        pendingPurchaseProductId = productId;
                        BillingFlowParams.ProductDetailsParams.Builder pdBuilder =
                                BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details);
                        ProductDetails.OneTimePurchaseOfferDetails offer = getPrimaryOffer(details);
                        if (offer != null && offer.getOfferToken() != null && !offer.getOfferToken().isEmpty()) {
                            pdBuilder.setOfferToken(offer.getOfferToken());
                        }
                        BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                                .setProductDetailsParamsList(Collections.singletonList(pdBuilder.build()))
                                .build();
                        activity.runOnUiThread(() -> {
                            if (billingClient == null || !billingClient.isReady()) {
                                PluginCall pending = pendingPurchaseCall.getAndSet(null);
                                if (pending != null) pending.reject("Google Play disconnected before purchase could start.");
                                return;
                            }
                            BillingResult result = billingClient.launchBillingFlow(activity, flowParams);
                            int code = result.getResponseCode();
                            if (code != BillingClient.BillingResponseCode.OK) {
                                PluginCall pending = pendingPurchaseCall.getAndSet(null);
                                if (pending == null) return;
                                if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
                                    notifyUnlocked(productId);
                                    resolvePurchase(pending, true, false, false);
                                } else if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
                                    resolvePurchase(pending, false, true, false);
                                } else {
                                    String detail = result.getDebugMessage();
                                    pending.reject(detail != null && !detail.isEmpty()
                                            ? "Purchase failed: " + detail
                                            : "Unable to start Google Play purchase right now.");
                                }
                            }
                        });
                    });
                });
            }

            @Override
            public void onError(String message) {
                call.reject(message);
            }
        });
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult billingResult, @Nullable List<Purchase> purchases) {
        PluginCall call = pendingPurchaseCall.getAndSet(null);
        String productId = pendingPurchaseProductId != null ? pendingPurchaseProductId : DEFAULT_PRODUCT_ID;
        int code = billingResult.getResponseCode();

        if (code == BillingClient.BillingResponseCode.OK && purchases != null) {
            Purchase matched = null;
            for (Purchase p : purchases) {
                if (p.getProducts().contains(productId) || p.getProducts().contains(DEFAULT_PRODUCT_ID)) {
                    matched = p;
                    break;
                }
            }
            if (matched != null && matched.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                final Purchase purchased = matched;
                acknowledgeIfNeeded(purchased, () -> {
                    notifyUnlocked(productId);
                    if (call != null) resolvePurchase(call, true, false, false);
                });
                return;
            }
            if (matched != null && matched.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                if (call != null) resolvePurchase(call, false, false, true);
                return;
            }
            if (call != null) resolvePurchase(call, false, false, false);
            return;
        }
        if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
            if (call != null) resolvePurchase(call, false, true, false);
            return;
        }
        if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            queryOwnedEntitlement(productId, (unlocked, error) -> {
                notifyUnlocked(productId);
                if (call != null) resolvePurchase(call, true, false, false);
            });
            return;
        }
        if (call != null) {
            String detail = billingResult.getDebugMessage();
            call.reject(detail != null && !detail.isEmpty()
                    ? "Purchase failed: " + detail
                    : "Unable to complete purchase right now.");
        }
    }

    @PluginMethod
    public void restore(PluginCall call) {
        String productId = call.getString("productId", DEFAULT_PRODUCT_ID);
        ensureConnected(new ConnectionCallback() {
            @Override
            public void onConnected() {
                queryOwnedEntitlement(productId, (unlocked, error) -> {
                    if (error != null) {
                        call.reject(error);
                        return;
                    }
                    if (unlocked) notifyUnlocked(productId);
                    JSObject ret = new JSObject();
                    ret.put("unlocked", unlocked);
                    call.resolve(ret);
                });
            }

            @Override
            public void onError(String message) {
                call.reject(message);
            }
        });
    }
}
