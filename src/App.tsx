import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FuelLog, MaintenanceLog, User, TabType } from './types';
import { INITIAL_FUEL_LOGS, INITIAL_MAINTENANCE_LOGS } from './data/initialData';
import { Language } from './lib/translations';
import { Navbar } from './components/Navbar';
import { BottomNav } from './components/BottomNav';

const DashboardView = lazy(() => import('./components/DashboardView').then(module => ({ default: module.DashboardView })));
const FuelView = lazy(() => import('./components/FuelView').then(module => ({ default: module.FuelView })));
const MaintenanceView = lazy(() => import('./components/MaintenanceView').then(module => ({ default: module.MaintenanceView })));
const AuthModal = lazy(() => import('./components/AuthModal').then(module => ({ default: module.AuthModal })));
const AddFuelModal = lazy(() => import('./components/AddFuelModal').then(module => ({ default: module.AddFuelModal })));
const AddMaintenanceModal = lazy(() => import('./components/AddMaintenanceModal').then(module => ({ default: module.AddMaintenanceModal })));
const TripCalculatorModal = lazy(() => import('./components/TripCalculatorModal').then(module => ({ default: module.TripCalculatorModal })));
const PwaInstallModal = lazy(() => import('./components/PwaInstallModal').then(module => ({ default: module.PwaInstallModal })));

import { CheckCircle2, Sparkles } from 'lucide-react';
import {
  auth,
  db,
  onAuthStateChanged,
  firebaseSignOut,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  getDocFromServer,
  getDocsFromServer,
  deleteDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp
} from './lib/firebase';

// Helper to remove undefined values before saving to Firestore
function sanitizeForFirestore<T extends Record<string, any>>(obj: T): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

export default function App() {
  // Language State (English vs Bangla)
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('fuelflow_lang');
    return saved === 'bn' ? 'bn' : 'en';
  });

  const toggleLanguage = () => {
    setLang((prev) => {
      const next = prev === 'en' ? 'bn' : 'en';
      localStorage.setItem('fuelflow_lang', next);
      return next;
    });
  };

  // 1. Theme State (Dark vs Light)
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('fuelflow_theme');
    if (saved !== null) {
      return saved === 'dark';
    }
    return true; // Default to sleek Onyx Dark mode
  });

  // Apply dark mode class to html document
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('fuelflow_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('fuelflow_theme', 'light');
    }
  }, [darkMode]);

  // Cloud Sync Status & Notification Toasts
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'offline' | 'error'>('synced');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Edit states
  const [editFuelItem, setEditFuelItem] = useState<FuelLog | null>(null);
  const [editMaintenanceItem, setEditMaintenanceItem] = useState<MaintenanceLog | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 4000);
  };

  // Test Firebase Connection on App Load
  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        setSyncStatus('synced');
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          setSyncStatus('offline');
        } else {
          setSyncStatus('synced'); // Default connected
        }
      }
    }
    testConnection();
  }, []);

  // 2. User Authentication State
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('fuelflow_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.isGuest) {
          return null;
        }
        return parsed;
      } catch {
        // Fallback
      }
    }
    return null;
  });

  // Listen to Firebase auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser && !firebaseUser.isAnonymous) {
        const u: User = {
          email: firebaseUser.email || 'guest@fuelflow.app',
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
          isGuest: false,
          uid: firebaseUser.uid
        };
        setUser(u);
        localStorage.setItem('fuelflow_user', JSON.stringify(u));
      } else {
        setUser(null);
        localStorage.removeItem('fuelflow_user');
      }
    });
    return () => unsubscribe();
  }, []);

  // 3. Fuel Logs State
  const [fuelLogs, setFuelLogs] = useState<FuelLog[]>(() => {
    const saved = localStorage.getItem('fuelflow_fuel_logs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // Fallback
      }
    }
    return INITIAL_FUEL_LOGS;
  });

  // 4. Maintenance Logs State
  const [maintenanceLogs, setMaintenanceLogs] = useState<MaintenanceLog[]>(() => {
    const saved = localStorage.getItem('fuelflow_maintenance_logs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // Fallback
      }
    }
    return INITIAL_MAINTENANCE_LOGS;
  });

  // Keep refs to current state to prevent stale closure during Firestore callbacks
  const fuelLogsRef = useRef(fuelLogs);
  useEffect(() => { fuelLogsRef.current = fuelLogs; }, [fuelLogs]);

  const maintenanceLogsRef = useRef(maintenanceLogs);
  useEffect(() => { maintenanceLogsRef.current = maintenanceLogs; }, [maintenanceLogs]);

  // Custom Service Target & Odometer Settings (Synced Online)
  const [customServiceTarget, setCustomServiceTarget] = useState<number | null>(() => {
    const saved = localStorage.getItem('fuelflow_next_service_target');
    return saved ? parseInt(saved, 10) : null;
  });
  const [customCurrentOdometer, setCustomCurrentOdometer] = useState<number | null>(() => {
    const saved = localStorage.getItem('fuelflow_current_odometer');
    return saved ? parseInt(saved, 10) : null;
  });

  // Track initial cloud seed per user UID
  const seededFuelUidRef = useRef<Set<string>>(new Set());
  const seededMaintUidRef = useRef<Set<string>>(new Set());

  // Real-time Firestore Sync for Fuel Logs, Maintenance Logs & Settings
  useEffect(() => {
    const targetUid = user?.uid || 'guest_driver';
    setSyncStatus('syncing');

    // 1. Fuel Logs Query
    const fuelQuery = query(
      collection(db, 'fuelLogs'),
      where('userId', '==', targetUid)
    );

    const unsubFuel = onSnapshot(
      fuelQuery,
      (snapshot) => {
        setSyncStatus('synced');
        const cloudDocs: FuelLog[] = snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() } as FuelLog)
        );

        if (snapshot.empty && !seededFuelUidRef.current.has(targetUid)) {
          seededFuelUidRef.current.add(targetUid);
          const initialLogs = fuelLogsRef.current;
          if (initialLogs.length > 0) {
            initialLogs.forEach((localDoc) => {
              const payload = sanitizeForFirestore({
                ...localDoc,
                userId: targetUid,
                updatedAt: serverTimestamp()
              });
              setDoc(doc(db, 'fuelLogs', localDoc.id), payload).catch(() => {});
            });
          }
        } else {
          seededFuelUidRef.current.add(targetUid);
          const sorted = [...cloudDocs].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          );
          setFuelLogs(sorted);
        }
      },
      (err) => {
        console.warn('Fuel snapshot note:', err);
        setSyncStatus('error');
      }
    );

    // 2. Maintenance Logs Query
    const maintQuery = query(
      collection(db, 'maintenanceLogs'),
      where('userId', '==', targetUid)
    );

    const unsubMaint = onSnapshot(
      maintQuery,
      (snapshot) => {
        setSyncStatus('synced');
        const cloudDocs: MaintenanceLog[] = snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() } as MaintenanceLog)
        );

        if (snapshot.empty && !seededMaintUidRef.current.has(targetUid)) {
          seededMaintUidRef.current.add(targetUid);
          const initialLogs = maintenanceLogsRef.current;
          if (initialLogs.length > 0) {
            initialLogs.forEach((localDoc) => {
              const payload = sanitizeForFirestore({
                ...localDoc,
                userId: targetUid,
                updatedAt: serverTimestamp()
              });
              setDoc(doc(db, 'maintenanceLogs', localDoc.id), payload).catch(() => {});
            });
          }
        } else {
          seededMaintUidRef.current.add(targetUid);
          const sorted = [...cloudDocs].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          );
          setMaintenanceLogs(sorted);
        }
      },
      (err) => {
        console.warn('Maint snapshot note:', err);
        setSyncStatus('error');
      }
    );

    // 3. User Settings Query (Target KM & Current Odometer)
    const settingsDocRef = doc(db, 'userSettings', targetUid);
    const unsubSettings = onSnapshot(
      settingsDocRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.customServiceTarget !== undefined) {
            setCustomServiceTarget(data.customServiceTarget);
            if (data.customServiceTarget === null) localStorage.removeItem('fuelflow_next_service_target');
            else localStorage.setItem('fuelflow_next_service_target', data.customServiceTarget.toString());
          }
          if (data.customCurrentOdometer !== undefined) {
            setCustomCurrentOdometer(data.customCurrentOdometer);
            if (data.customCurrentOdometer === null) localStorage.removeItem('fuelflow_current_odometer');
            else localStorage.setItem('fuelflow_current_odometer', data.customCurrentOdometer.toString());
          }
        }
      },
      (err) => {
        console.warn('Settings snapshot note:', err);
      }
    );

    return () => {
      unsubFuel();
      unsubMaint();
      unsubSettings();
    };
  }, [user?.uid]);

  // Sync to local storage for offline backup
  useEffect(() => {
    localStorage.setItem('fuelflow_fuel_logs', JSON.stringify(fuelLogs));
  }, [fuelLogs]);

  useEffect(() => {
    localStorage.setItem('fuelflow_maintenance_logs', JSON.stringify(maintenanceLogs));
  }, [maintenanceLogs]);

  // User Authenticate & Guest-to-User Log Migration
  const handleAuthenticate = async (newUser: User) => {
    setUser(newUser);
    localStorage.setItem('fuelflow_user', JSON.stringify(newUser));

    // Automatically migrate any existing local logs to new user ID and save online in Firestore
    setSyncStatus('syncing');
    try {
      const updatedFuel = fuelLogs.map((log) => ({ ...log, userId: newUser.uid }));
      setFuelLogs(updatedFuel);
      for (const log of updatedFuel) {
        const payload = sanitizeForFirestore({ ...log, updatedAt: serverTimestamp() });
        await setDoc(doc(db, 'fuelLogs', log.id), payload);
      }

      const updatedMaint = maintenanceLogs.map((log) => ({ ...log, userId: newUser.uid }));
      setMaintenanceLogs(updatedMaint);
      for (const log of updatedMaint) {
        const payload = sanitizeForFirestore({ ...log, updatedAt: serverTimestamp() });
        await setDoc(doc(db, 'maintenanceLogs', log.id), payload);
      }

      setSyncStatus('synced');
      showToast(lang === 'bn' ? 'আপনার সমস্ত ডেটা অনলাইনে নতুন অ্যাকাউন্টে সিঙ্ক হয়েছে!' : 'All your logs are now synced online to your new account!');
    } catch (err) {
      console.error('Migration sync error:', err);
      setSyncStatus('error');
    }
  };

  const handleSignOut = async () => {
    try {
      await firebaseSignOut(auth);
    } catch (err) {
      console.error('Sign out error:', err);
    }
    setUser(null);
    localStorage.removeItem('fuelflow_user');
    
    // Clear local data on sign out so next user gets a fresh slate
    setFuelLogs([]);
    setMaintenanceLogs([]);
    setCustomServiceTarget(null);
    setCustomCurrentOdometer(null);
    localStorage.removeItem('fuelflow_fuel_logs');
    localStorage.removeItem('fuelflow_maintenance_logs');
    localStorage.removeItem('fuelflow_next_service_target');
    localStorage.removeItem('fuelflow_current_odometer');
  };

  // Handlers for Save Custom Target & Odometer to Firestore Online
  const handleSaveCustomTarget = async (target: number | null) => {
    const targetUid = user?.uid || 'guest_driver';
    setCustomServiceTarget(target);
    if (target === null) localStorage.removeItem('fuelflow_next_service_target');
    else localStorage.setItem('fuelflow_next_service_target', target.toString());

    try {
      await setDoc(
        doc(db, 'userSettings', targetUid),
        {
          userId: targetUid,
          customServiceTarget: target,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
      showToast(lang === 'bn' ? 'সার্ভিস টার্গেট অনলাইনে সেভ হয়েছে!' : 'Next service target saved online!');
    } catch (err) {
      console.error('Save target online error:', err);
    }
  };

  const handleSaveCustomOdometer = async (odometer: number | null) => {
    const targetUid = user?.uid || 'guest_driver';
    setCustomCurrentOdometer(odometer);
    if (odometer === null) localStorage.removeItem('fuelflow_current_odometer');
    else localStorage.setItem('fuelflow_current_odometer', odometer.toString());

    try {
      await setDoc(
        doc(db, 'userSettings', targetUid),
        {
          userId: targetUid,
          customCurrentOdometer: odometer,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
      showToast(lang === 'bn' ? 'ওডোমিটার অনলাইনে সেভ হয়েছে!' : 'Bike current odometer saved online!');
    } catch (err) {
      console.error('Save odometer online error:', err);
    }
  };

  // Handlers for Add Fuel Log
  const handleAddFuelLog = async (newLogData: Omit<FuelLog, 'id'>) => {
    const id = `fuel-${Date.now()}`;
    const targetUid = user?.uid || 'guest_driver';
    const newLog: FuelLog = {
      ...newLogData,
      id,
      userId: targetUid
    };

    setFuelLogs((prev) => [newLog, ...prev]);
    setSyncStatus('syncing');

    try {
      const payload = sanitizeForFirestore({
        ...newLog,
        createdAt: serverTimestamp()
      });
      await setDoc(doc(db, 'fuelLogs', id), payload);
      setSyncStatus('synced');
      showToast(lang === 'bn' ? 'ফুয়েল লগ অনলাইনে সেভ হয়েছে!' : 'Fuel fill-up saved to Cloud!');
    } catch (err) {
      console.error('Firestore save fuel log error:', err);
      setSyncStatus('error');
    }
  };

  const handleEditFuelLog = async (updatedLog: FuelLog) => {
    setFuelLogs((prev) => prev.map((log) => (log.id === updatedLog.id ? updatedLog : log)));
    setSyncStatus('syncing');
    setEditFuelItem(null);

    try {
      const payload = sanitizeForFirestore({
        ...updatedLog,
        updatedAt: serverTimestamp()
      });
      await setDoc(doc(db, 'fuelLogs', updatedLog.id), payload, { merge: true });
      setSyncStatus('synced');
      showToast(lang === 'bn' ? 'ফুয়েল লগ অনলাইনে আপডেট হয়েছে!' : 'Fuel log updated in Cloud!');
    } catch (err) {
      console.error('Firestore update fuel log error:', err);
      setSyncStatus('error');
    }
  };

  const handleDeleteFuelLog = async (id: string) => {
    setFuelLogs((prev) => prev.filter((log) => log.id !== id));
    setSyncStatus('syncing');

    try {
      await deleteDoc(doc(db, 'fuelLogs', id));
      setSyncStatus('synced');
      showToast(lang === 'bn' ? 'ফুয়েল লগ মুছে ফেলা হয়েছে' : 'Fuel log deleted online');
    } catch (err) {
      console.error('Firestore delete fuel log error:', err);
      setSyncStatus('error');
    }
  };

  // Handlers for Add Maintenance Log
  const handleAddMaintenanceLog = async (newLogData: Omit<MaintenanceLog, 'id'>) => {
    const id = `maint-${Date.now()}`;
    const targetUid = user?.uid || 'guest_driver';
    const newLog: MaintenanceLog = {
      ...newLogData,
      id,
      userId: targetUid
    };

    setMaintenanceLogs((prev) => [newLog, ...prev]);
    setSyncStatus('syncing');

    try {
      const payload = sanitizeForFirestore({
        ...newLog,
        createdAt: serverTimestamp()
      });
      await setDoc(doc(db, 'maintenanceLogs', id), payload);
      setSyncStatus('synced');
      showToast(lang === 'bn' ? 'সার্ভিস লগ অনলাইনে সেভ হয়েছে!' : 'Service log saved to Cloud!');
    } catch (err) {
      console.error('Firestore save maintenance log error:', err);
      setSyncStatus('error');
    }
  };

  const handleEditMaintenanceLog = async (updatedLog: MaintenanceLog) => {
    setMaintenanceLogs((prev) => prev.map((log) => (log.id === updatedLog.id ? updatedLog : log)));
    setSyncStatus('syncing');
    setEditMaintenanceItem(null);

    try {
      const payload = sanitizeForFirestore({
        ...updatedLog,
        updatedAt: serverTimestamp()
      });
      await setDoc(doc(db, 'maintenanceLogs', updatedLog.id), payload, { merge: true });
      setSyncStatus('synced');
      showToast(lang === 'bn' ? 'সার্ভিস লগ অনলাইনে আপডেট হয়েছে!' : 'Service log updated in Cloud!');
    } catch (err) {
      console.error('Firestore update maintenance log error:', err);
      setSyncStatus('error');
    }
  };

  const handleDeleteMaintenanceLog = async (id: string) => {
    setMaintenanceLogs((prev) => prev.filter((log) => log.id !== id));
    setSyncStatus('syncing');

    try {
      await deleteDoc(doc(db, 'maintenanceLogs', id));
      setSyncStatus('synced');
      showToast(lang === 'bn' ? 'সার্ভিস লগ মুছে ফেলা হয়েছে' : 'Service log deleted online');
    } catch (err) {
      console.error('Firestore delete maintenance log error:', err);
      setSyncStatus('error');
    }
  };

  // Force Manual Re-sync Button Handler
  const handleManualSync = async () => {
    setSyncStatus('syncing');
    const targetUid = user?.uid || 'guest_driver';
    try {
      // 1. FETCH & RESTORE FROM CLOUD FIRST
      const fuelQuery = query(collection(db, 'fuelLogs'), where('userId', '==', targetUid));
      const maintQuery = query(collection(db, 'maintenanceLogs'), where('userId', '==', targetUid));
      
      let fuelSnap, maintSnap;
      try {
        [fuelSnap, maintSnap] = await Promise.all([
          getDocsFromServer(fuelQuery),
          getDocsFromServer(maintQuery)
        ]);
      } catch {
        [fuelSnap, maintSnap] = await Promise.all([
          getDocs(fuelQuery),
          getDocs(maintQuery)
        ]);
      }
      
      const cloudFuelDocs = fuelSnap.docs.map(d => ({ id: d.id, ...d.data() } as FuelLog));
      const cloudMaintDocs = maintSnap.docs.map(d => ({ id: d.id, ...d.data() } as MaintenanceLog));
      
      cloudFuelDocs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      cloudMaintDocs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      setFuelLogs(cloudFuelDocs);
      setMaintenanceLogs(cloudMaintDocs);

      // Also fetch settings
      try {
        const settingsSnap = await getDocFromServer(doc(db, 'userSettings', targetUid));
        if (settingsSnap.exists()) {
          const data = settingsSnap.data();
          if (data.customServiceTarget !== undefined) setCustomServiceTarget(data.customServiceTarget);
          if (data.customCurrentOdometer !== undefined) setCustomCurrentOdometer(data.customCurrentOdometer);
        }
      } catch {
        // Ignore settings fetch error if document doesn't exist
      }

      setSyncStatus('synced');
      showToast(
        lang === 'bn'
          ? 'ক্লাউড সিঙ্ক সম্পন্ন হয়েছে'
          : 'Cloud sync complete'
      );
    } catch (err) {
      console.error('Manual sync error:', err);
      setSyncStatus('error');
      showToast(
        lang === 'bn'
          ? 'ক্লাউড সিঙ্ক করার চেষ্টা সফল হয়নি'
          : 'Unable to sync with cloud'
      );
    }
  };

  // Calculate highest odometer for smart defaulting in modals
  const highestOdometerFromFuel = fuelLogs.reduce((max, log) => Math.max(max, log.odometerKm || 0), 0);
  const highestOdometerFromMaint = maintenanceLogs.reduce((max, log) => Math.max(max, log.odometerKm || 0), 0);
  const latestOdometer = Math.max(highestOdometerFromFuel, highestOdometerFromMaint, 0);

  // 5. Active Tab State
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');

  // 6. Modals State
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);

  useEffect(() => {
    if (!user) {
      setShowAuthModal(true);
    }
  }, [user]);
  const [showAddFuelModal, setShowAddFuelModal] = useState<boolean>(false);
  const [showAddMaintenanceModal, setShowAddMaintenanceModal] = useState<boolean>(false);
  const [showTripCalculatorModal, setShowTripCalculatorModal] = useState<boolean>(false);

  // PWA Install Prompt & Network Status State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState<boolean>(false);
  const [showInstallGuideModal, setShowInstallGuideModal] = useState<boolean>(false);
  const [updateAvailable, setUpdateAvailable] = useState<boolean>(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBanner(true);
    };

    const handleOnline = () => {
      setSyncStatus('synced');
      showToast(lang === 'bn' ? 'অনলাইন কানেকশন ফিরে এসেছে' : 'Network connection restored');
    };

    const handleOffline = () => {
      setSyncStatus('offline');
      showToast(lang === 'bn' ? 'আপনি অফলাইনে আছেন (লোকাল ব্যাকআপ চালু)' : 'You are currently offline (Local storage active)');
    };

    const handleUpdateAvailable = () => {
      setUpdateAvailable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('pwa-update-available', handleUpdateAvailable);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('pwa-update-available', handleUpdateAvailable);
    };
  }, [lang]);

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      console.log('PWA install choice outcome:', outcome);
      setDeferredPrompt(null);
      setShowInstallBanner(false);
    } else {
      setShowInstallGuideModal(true);
    }
  };

  const handleApplyUpdate = () => {
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'SKIP_WAITING' });
    }
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-[#F2F3F5] dark:bg-[#09090B] text-slate-900 dark:text-white transition-colors relative">
      
      {/* Top Navigation Header */}
      <Navbar
        user={user}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        onOpenTripCalculator={() => setShowTripCalculatorModal(true)}
        onOpenAuthModal={() => setShowAuthModal(true)}
        onSignOut={handleSignOut}
        onInstallApp={handleInstallPwa}
        canInstall={true}
        lang={lang}
        onToggleLanguage={toggleLanguage}
        syncStatus={syncStatus}
        onManualSync={handleManualSync}
      />

      {/* PWA App Update Toast Banner */}
      {updateAvailable && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-4 duration-300 w-full max-w-md px-4">
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FF5200] text-white shadow-2xl border border-white/20 text-xs font-bold">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0 animate-pulse" />
              <span>{lang === 'bn' ? 'অ্যাপের নতুন আপডেট উপলব্ধ!' : 'New app version available!'}</span>
            </div>
            <button
              onClick={handleApplyUpdate}
              className="px-3 py-1.5 rounded-xl bg-white text-[#FF5200] hover:bg-slate-100 transition font-extrabold text-[11px]"
            >
              {lang === 'bn' ? 'আপডেট রিলোড' : 'Update & Reload'}
            </button>
          </div>
        </div>
      )}

      {/* Floating PWA Install Prompt Banner */}
      {showInstallBanner && deferredPrompt && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 animate-in fade-in slide-in-from-bottom-4 duration-300 w-full max-w-md px-4">
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-900/95 dark:bg-zinc-900/95 text-white backdrop-blur-md shadow-2xl border border-slate-700/80 dark:border-zinc-700/80 text-xs">
            <div className="flex items-center gap-2.5">
              <img 
                src="/icon.svg" 
                alt="Fuel Flow Logo" 
                className="w-8 h-8 rounded-xl object-contain shrink-0" 
                referrerPolicy="no-referrer"
              />
              <div>
                <p className="font-extrabold text-white text-xs">Fuel Flow App</p>
                <p className="text-[10px] text-slate-400 dark:text-zinc-400">
                  {lang === 'bn' ? 'হোম স্ক্রিনে ইনস্টল করুন' : 'Add to Home Screen'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowInstallBanner(false)}
                className="px-2.5 py-1.5 rounded-xl text-slate-400 hover:text-white transition text-[11px]"
              >
                {lang === 'bn' ? 'পরে' : 'Later'}
              </button>
              <button
                onClick={handleInstallPwa}
                className="px-3.5 py-1.5 rounded-xl bg-[#FF5200] hover:bg-[#E04800] text-white font-extrabold transition shadow-lg shadow-[#FF5200]/30 text-[11px]"
              >
                {lang === 'bn' ? 'ইনস্টল' : 'Install'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-20 right-4 z-50 px-4 py-3 rounded-2xl bg-slate-900/95 dark:bg-zinc-800/95 text-white text-xs font-bold shadow-2xl border border-slate-700/80 dark:border-zinc-700/80 flex items-center gap-2.5 backdrop-blur-md"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Screen Content */}
      <main className="max-w-4xl mx-auto px-4 pt-6">
        <Suspense fallback={<div className="p-8 text-center text-slate-500">{lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading...'}</div>}>
          <AnimatePresence mode="wait">
            {activeTab === 'dashboard' && (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                <DashboardView
                  fuelLogs={fuelLogs}
                  maintenanceLogs={maintenanceLogs}
                  onChangeTab={(tab) => setActiveTab(tab)}
                  onOpenAddFuel={() => setShowAddFuelModal(true)}
                  onOpenAddMaintenance={() => setShowAddMaintenanceModal(true)}
                  lang={lang}
                  customServiceTarget={customServiceTarget}
                  customCurrentOdometer={customCurrentOdometer}
                  onSaveCustomTarget={handleSaveCustomTarget}
                  onSaveCustomOdometer={handleSaveCustomOdometer}
                />
              </motion.div>
            )}

            {activeTab === 'fuel' && (
              <motion.div
                key="fuel"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                <FuelView
                  logs={fuelLogs}
                  onOpenAddFuel={() => {
                    setEditFuelItem(null);
                    setShowAddFuelModal(true);
                  }}
                  onDeleteLog={handleDeleteFuelLog}
                  onEditLog={(log) => {
                    setEditFuelItem(log);
                    setShowAddFuelModal(true);
                  }}
                  lang={lang}
                />
              </motion.div>
            )}

            {activeTab === 'maintenance' && (
              <motion.div
                key="maintenance"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                <MaintenanceView
                  logs={maintenanceLogs}
                  onOpenAddMaintenance={() => {
                    setEditMaintenanceItem(null);
                    setShowAddMaintenanceModal(true);
                  }}
                  onDeleteLog={handleDeleteMaintenanceLog}
                  onEditLog={(log) => {
                    setEditMaintenanceItem(log);
                    setShowAddMaintenanceModal(true);
                  }}
                  lang={lang}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </Suspense>
      </main>

      {/* Bottom Tab Bar Navigation */}
      <BottomNav
        activeTab={activeTab}
        onChangeTab={(tab) => setActiveTab(tab)}
        onOpenTripCalculator={() => setShowTripCalculatorModal(true)}
        fuelCount={fuelLogs.length}
        maintenanceCount={maintenanceLogs.length}
        lang={lang}
      />

      {/* Modals */}
      <Suspense fallback={null}>
        {showAuthModal && (
          <AuthModal
            isOpen={showAuthModal}
            onClose={() => { if (user) setShowAuthModal(false); }}
            onAuthenticate={handleAuthenticate}
            lang={lang}
            canClose={!!user}
          />
        )}

        {showAddFuelModal && (
          <AddFuelModal
            isOpen={showAddFuelModal}
            onClose={() => {
              setShowAddFuelModal(false);
              setEditFuelItem(null);
            }}
            onAddLog={handleAddFuelLog}
            onEditLog={handleEditFuelLog}
            editItem={editFuelItem}
            latestOdometer={latestOdometer}
            lang={lang}
          />
        )}

        {showAddMaintenanceModal && (
          <AddMaintenanceModal
            isOpen={showAddMaintenanceModal}
            onClose={() => {
              setShowAddMaintenanceModal(false);
              setEditMaintenanceItem(null);
            }}
            onAddLog={handleAddMaintenanceLog}
            onEditLog={handleEditMaintenanceLog}
            editItem={editMaintenanceItem}
            latestOdometer={latestOdometer}
            lang={lang}
          />
        )}

        {showTripCalculatorModal && (
          <TripCalculatorModal
            isOpen={showTripCalculatorModal}
            onClose={() => setShowTripCalculatorModal(false)}
            onSaveTripToFuelLogs={handleAddFuelLog}
            lang={lang}
          />
        )}

        {showInstallGuideModal && (
          <PwaInstallModal
            isOpen={showInstallGuideModal}
            onClose={() => setShowInstallGuideModal(false)}
            onTriggerInstall={handleInstallPwa}
            hasNativePrompt={!!deferredPrompt}
          />
        )}
      </Suspense>

    </div>
  );
}
