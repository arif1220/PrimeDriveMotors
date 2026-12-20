import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  type DocumentData,
} from 'firebase/firestore';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db } from '../firebase/config';
import {
  ALLOWED_CRYPTO_CODES,
  DEFAULT_CARS,
  DEFAULT_CRYPTO_WALLETS,
  DEFAULT_LEGAL_PAGES,
  DEFAULT_SHOWROOM_SETTINGS,
} from '../data/catalog';
import type {
  CarVehicle,
  LegalPageContent,
  ShowroomSettings,
  UserProfile,
  UserRole,
} from '../types/models';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  user: User | null;
  profile: UserProfile | null;
  role: UserRole;
  authReady: boolean;
  isAdmin: boolean;
  isDriver: boolean;
  route: string;
  navigate: (path: string) => void;
  cars: CarVehicle[];
  carsLoaded: boolean;
  showroomSettings: ShowroomSettings;
  legalPages: LegalPageContent[];
  announcementBar: string;
  refreshCars: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOutUser: () => Promise<void>;
  pushToast: (message: string, tone?: ToastMessage['tone']) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  selectedCarForOrder: CarVehicle | null;
  setSelectedCarForOrder: (car: CarVehicle | null) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function normalizeRoute(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [role, setRole] = useState<UserRole>('customer');
  const [authReady, setAuthReady] = useState(false);
  const [route, setRoute] = useState<string>(() => normalizeRoute(window.location.pathname));

  const [cars, setCars] = useState<CarVehicle[]>(DEFAULT_CARS);
  const [carsLoaded, setCarsLoaded] = useState(false);
  const [showroomSettings, setShowroomSettings] = useState<ShowroomSettings>(
    DEFAULT_SHOWROOM_SETTINGS,
  );
  const [legalPages, setLegalPages] = useState<LegalPageContent[]>(DEFAULT_LEGAL_PAGES);
  const [announcementBar, setAnnouncementBar] = useState<string>('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [selectedCarForOrder, setSelectedCarForOrder] = useState<CarVehicle | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const navigate = useCallback((targetPath: string) => {
    const clean = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
    if (window.location.pathname !== clean) {
      window.history.pushState({}, '', clean);
    }
    setRoute(normalizeRoute(clean.split('?')[0]));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshCars = useCallback(async () => {
    try {
      const snap = await getDocs(query(collection(db, 'cars'), limit(100)));
      if (!snap.empty) {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as CarVehicle), id: d.id }))
          .sort((a, b) => Number(b.featured) - Number(a.featured) || b.year - a.year || b.priceUsd - a.priceUsd);
        setCars(list);
      } else {
        setCars(DEFAULT_CARS);
      }
    } catch {
      setCars(DEFAULT_CARS);
    } finally {
      setCarsLoaded(true);
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const settingsSnap = await getDoc(doc(db, 'showroomSettings', 'default'));
      if (settingsSnap.exists()) {
        const raw = settingsSnap.data() as Partial<ShowroomSettings>;
        const savedWallets = Array.isArray(raw.wallets) ? raw.wallets : [];
        const normalizedWallets = ALLOWED_CRYPTO_CODES.map((code) => {
          const fallback = DEFAULT_CRYPTO_WALLETS.find((w) => w.code === code)!;
          const existing = savedWallets.find((w) => w?.code === code);
          if (!existing) return fallback;
          return {
            ...fallback,
            walletAddress:
              typeof existing.walletAddress === 'string' && existing.walletAddress.trim()
                ? existing.walletAddress
                : fallback.walletAddress,
            usdPerUnit:
              typeof existing.usdPerUnit === 'number' && existing.usdPerUnit > 0
                ? existing.usdPerUnit
                : fallback.usdPerUnit,
            enabled: typeof existing.enabled === 'boolean' ? existing.enabled : fallback.enabled,
            qrImageUrl:
              typeof existing.qrImageUrl === 'string' ? existing.qrImageUrl : undefined,
          };
        });
        const rawCity = typeof raw.cityPlaceholder === 'string' ? raw.cityPlaceholder : '';
        const rawAddr = typeof raw.addressPlaceholder === 'string' ? raw.addressPlaceholder : '';
        const rawHours = typeof raw.hoursPlaceholder === 'string' ? raw.hoursPlaceholder : '';
        setShowroomSettings({
          ...DEFAULT_SHOWROOM_SETTINGS,
          ...raw,
          cityPlaceholder:
            rawCity && !/editable in admin|placeholder/i.test(rawCity)
              ? rawCity
              : DEFAULT_SHOWROOM_SETTINGS.cityPlaceholder,
          addressPlaceholder:
            rawAddr && !/editable in admin|placeholder/i.test(rawAddr)
              ? rawAddr
              : DEFAULT_SHOWROOM_SETTINGS.addressPlaceholder,
          hoursPlaceholder:
            rawHours && !/editable in admin|placeholder/i.test(rawHours)
              ? rawHours
              : DEFAULT_SHOWROOM_SETTINGS.hoursPlaceholder,
          wallets: normalizedWallets,
          distancePresets:
            Array.isArray(raw.distancePresets) && raw.distancePresets.length > 0
              ? raw.distancePresets
              : DEFAULT_SHOWROOM_SETTINGS.distancePresets,
        });
      }
      const contentSnap = await getDoc(doc(db, 'websiteContent', 'main'));
      if (contentSnap.exists()) {
        const rawContent = contentSnap.data() as DocumentData;
        if (Array.isArray(rawContent.legalPages) && rawContent.legalPages.length > 0) {
          setLegalPages(rawContent.legalPages as LegalPageContent[]);
        }
        if (typeof rawContent.announcementBar === 'string') {
          setAnnouncementBar(rawContent.announcementBar);
        }
      }
    } catch {
      // Public fallback defaults remain active when offline or unseeded.
    }
  }, []);

  const resolveUserAndRole = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setProfile(null);
      setRole('customer');
      return;
    }

    let resolvedRole: UserRole = 'customer';
    const isBootstrappedAdmin =
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
      firebaseUser.emailVerified;

    if (isBootstrappedAdmin) {
      resolvedRole = 'admin';
    } else {
      try {
        const adminDoc = await getDoc(doc(db, 'admins', firebaseUser.uid));
        if (adminDoc.exists()) {
          resolvedRole = 'admin';
        }
      } catch {
        // Non-admin or offline
      }
      if (resolvedRole !== 'admin') {
        try {
          const driverDoc = await getDoc(doc(db, 'drivers', firebaseUser.uid));
          if (driverDoc.exists() && driverDoc.data()?.active === true) {
            resolvedRole = 'driver';
          }
        } catch {
          // Non-driver
        }
      }
    }

    setRole(resolvedRole);

    try {
      const userRef = doc(db, 'users', firebaseUser.uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        setProfile(userSnap.data() as UserProfile);
      } else {
        const newProfile: UserProfile = {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Guest Buyer',
          role: 'customer',
          savedAddresses: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, newProfile);
        setProfile(newProfile);
      }
    } catch {
      setProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Guest Buyer',
        role: resolvedRole,
        savedAddresses: [],
      });
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    await resolveUserAndRole(auth.currentUser);
  }, [resolveUserAndRole]);

  useEffect(() => {
    void refreshCars();
    void refreshSettings();
  }, [refreshCars, refreshSettings]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      await resolveUserAndRole(firebaseUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, [resolveUserAndRole]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setRole('customer');
    pushToast('Signed out securely.', 'info');
    navigate('/');
  }, [navigate, pushToast]);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      profile,
      role,
      authReady,
      isAdmin: role === 'admin',
      isDriver: role === 'driver',
      route,
      navigate,
      cars,
      carsLoaded,
      showroomSettings,
      legalPages,
      announcementBar,
      refreshCars,
      refreshSettings,
      refreshProfile,
      signOutUser,
      pushToast,
      toasts,
      dismissToast,
      selectedCarForOrder,
      setSelectedCarForOrder,
    }),
    [
      user,
      profile,
      role,
      authReady,
      route,
      navigate,
      cars,
      carsLoaded,
      showroomSettings,
      legalPages,
      announcementBar,
      refreshCars,
      refreshSettings,
      refreshProfile,
      signOutUser,
      pushToast,
      toasts,
      dismissToast,
      selectedCarForOrder,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
