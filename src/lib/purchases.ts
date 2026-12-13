import Constants from 'expo-constants';
import { Platform } from 'react-native';
import Purchases, { type PurchasesPackage } from 'react-native-purchases';
import { PREMIUM_ENTITLEMENT, REVENUECAT_IOS_KEY } from './config';

// Subscriptions run through Apple's In-App Purchase, managed by RevenueCat.
// The app logs in to RevenueCat with the Supabase user id; RevenueCat's webhook
// then tells our database (profiles.premium_until) who is Premium.

const inExpoGo = Constants.executionEnvironment === 'storeClient';
let configured = false;

export function purchasesReady() {
  return configured;
}

export async function initPurchases(userId: string) {
  if (Platform.OS !== 'ios' || REVENUECAT_IOS_KEY.startsWith('PASTE_')) return;
  try {
    if (!configured) {
      Purchases.configure({ apiKey: REVENUECAT_IOS_KEY, appUserID: userId });
      configured = true;
    } else {
      await Purchases.logIn(userId);
    }
  } catch (e) {
    console.warn('RevenueCat not available', e);
  }
}

export async function logoutPurchases() {
  if (!configured) return;
  try { await Purchases.logOut(); } catch { /* anonymous already */ }
}

export async function getPremiumPackages(): Promise<PurchasesPackage[]> {
  if (!configured) return [];
  const offerings = await Purchases.getOfferings();
  return offerings.current?.availablePackages ?? [];
}

export async function buy(pkg: PurchasesPackage): Promise<boolean> {
  const { customerInfo } = await Purchases.purchasePackage(pkg);
  return !!customerInfo.entitlements.active[PREMIUM_ENTITLEMENT];
}

export async function restore(): Promise<boolean> {
  const info = await Purchases.restorePurchases();
  return !!info.entitlements.active[PREMIUM_ENTITLEMENT];
}

export const purchasesUnavailableReason = () =>
  Platform.OS !== 'ios' ? 'Subscriptions are available on iPhone first.'
  : REVENUECAT_IOS_KEY.startsWith('PASTE_') ? 'Payments aren’t set up yet (add the RevenueCat key in config.ts).'
  : inExpoGo ? 'Purchases work in the TestFlight or App Store version, not in Expo Go.'
  : 'Couldn’t reach the App Store. Try again.';
