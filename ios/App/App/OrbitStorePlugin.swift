import Foundation
import Capacitor
import StoreKit

@objc(OrbitStorePlugin)
public class OrbitStorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "OrbitStorePlugin"
    public let jsName = "OrbitStore"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise)
    ]

    private let defaultProductId = "com.orbit.cosmos.full_unlock"
    private var updatesTask: Task<Void, Never>?

    @objc override public func load() {
        if #available(iOS 15.0, *) {
            updatesTask = Task.detached { [weak self] in
                for await verification in Transaction.updates {
                    guard case .verified(let transaction) = verification else { continue }
                    await transaction.finish()
                    if transaction.revocationDate == nil {
                        self?.notifyListeners("entitlementChanged", data: [
                            "unlocked": true,
                            "productId": transaction.productID
                        ])
                    }
                }
            }
        }
    }

    deinit {
        updatesTask?.cancel()
    }

    @objc func getStatus(_ call: CAPPluginCall) {
        let productId = call.getString("productId") ?? defaultProductId
        if #available(iOS 15.0, *) {
            Task {
                var unlocked = false
                for await verification in Transaction.currentEntitlements {
                    if case .verified(let tx) = verification,
                       tx.productID == productId,
                       tx.revocationDate == nil {
                        unlocked = true
                        break
                    }
                }

                var price = "$2.99"
                var productFound = false
                if let products = try? await Product.products(for: [productId]),
                   let product = products.first {
                    price = product.displayPrice
                    productFound = true
                }

                call.resolve([
                    "unlocked": unlocked,
                    "price": price,
                    "productFound": productFound
                ])
            }
        } else {
            call.resolve([
                "unlocked": false,
                "price": "$2.99",
                "productFound": false
            ])
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        let productId = call.getString("productId") ?? defaultProductId
        if #available(iOS 15.0, *) {
            Task {
                do {
                    let products = try await Product.products(for: [productId])
                    guard let product = products.first else {
                        call.reject("In-app purchase product is not yet available in App Store Connect.")
                        return
                    }

                    let result = try await product.purchase()
                    switch result {
                    case .success(let verification):
                        switch verification {
                        case .verified(let transaction):
                            await transaction.finish()
                            call.resolve([
                                "unlocked": true,
                                "cancelled": false,
                                "pending": false
                            ])
                        case .unverified(_, let error):
                            call.reject("Purchase could not be verified: \(error.localizedDescription)")
                        }
                    case .userCancelled:
                        call.resolve([
                            "unlocked": false,
                            "cancelled": true,
                            "pending": false
                        ])
                    case .pending:
                        call.resolve([
                            "unlocked": false,
                            "cancelled": false,
                            "pending": true
                        ])
                    @unknown default:
                        call.resolve([
                            "unlocked": false,
                            "cancelled": false,
                            "pending": false
                        ])
                    }
                } catch {
                    call.reject("Purchase failed: \(error.localizedDescription)")
                }
            }
        } else {
            call.reject("In-app purchases require iOS 15 or newer.")
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        let productId = call.getString("productId") ?? defaultProductId
        if #available(iOS 15.0, *) {
            Task {
                do {
                    try await AppStore.sync()
                    var unlocked = false
                    for await verification in Transaction.currentEntitlements {
                        if case .verified(let tx) = verification,
                           tx.productID == productId,
                           tx.revocationDate == nil {
                            unlocked = true
                            break
                        }
                    }
                    call.resolve([
                        "unlocked": unlocked
                    ])
                } catch {
                    call.reject("Could not restore purchases: \(error.localizedDescription)")
                }
            }
        } else {
            call.reject("Restoring purchases requires iOS 15 or newer.")
        }
    }
}
