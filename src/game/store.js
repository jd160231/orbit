// Native IAP Bridge & Unlock Manager for ORBIT
// First 8 planets of Universe I are Free Forever. Unlock all 72 planets across 4 Universes for $2.99.

import { Capacitor, registerPlugin } from '@capacitor/core';

export const FULL_UNLOCK_PRODUCT_ID = 'com.orbit.cosmos.full_unlock';
export const FREE_LEVEL_COUNT = 8;
export const PAYWALL_ENABLED = true;

const OrbitStorePlugin = registerPlugin('OrbitStore');
const UNLOCK_STORAGE_KEY = 'orbit_full_unlock_v1';

class OrbitStore {
  constructor() {
    this.unlocked =
      typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function'
        ? localStorage.getItem(UNLOCK_STORAGE_KEY) === '1'
        : false;
    this.priceDisplay = '$2.99';
    this.platform = Capacitor.getPlatform();
    this.isNative = Capacitor.isNativePlatform();
  }

  async init() {
    if (!this.isNative) return;
    try {
      OrbitStorePlugin.addListener?.('entitlementChanged', (data) => {
        if (data?.unlocked) this._markUnlocked();
      });
      const res = await OrbitStorePlugin.getStatus({ productId: FULL_UNLOCK_PRODUCT_ID });
      if (res?.price) this.priceDisplay = res.price;
      if (res?.unlocked) this._markUnlocked();
    } catch (_) {
      // Fall back smoothly to cached unlock status and default price display
    }
  }

  isLevelLocked(index) {
    if (!PAYWALL_ENABLED) return false;
    if (this.unlocked) return false;
    return index >= FREE_LEVEL_COUNT;
  }

  storeName() {
    if (this.platform === 'ios') return 'App Store';
    if (this.platform === 'android') return 'Google Play';
    return 'Store';
  }

  _markUnlocked() {
    this.unlocked = true;
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(UNLOCK_STORAGE_KEY, '1');
    }
  }

  async purchaseFullUnlock() {
    if (!this.isNative) {
      this._markUnlocked();
      return { ok: true };
    }
    try {
      const res = await OrbitStorePlugin.purchase({ productId: FULL_UNLOCK_PRODUCT_ID });
      if (res?.unlocked) {
        this._markUnlocked();
        return { ok: true };
      }
      if (res?.cancelled) return { ok: false, cancelled: true };
      if (res?.pending) return { ok: false, message: 'Purchase pending store approval.' };
      return { ok: false, message: res?.message || 'Purchase could not be completed.' };
    } catch (err) {
      return { ok: false, message: err?.message || 'Unable to connect to store.' };
    }
  }

  async restorePurchases() {
    if (!this.isNative) {
      return { ok: this.unlocked, restored: this.unlocked };
    }
    try {
      const res = await OrbitStorePlugin.restore({ productId: FULL_UNLOCK_PRODUCT_ID });
      if (res?.unlocked) {
        this._markUnlocked();
        return { ok: true, restored: true };
      }
      return { ok: false, restored: false, message: 'No previous purchase found.' };
    } catch (err) {
      return { ok: false, restored: false, message: err?.message || 'Restore failed.' };
    }
  }
}

export const store = new OrbitStore();
