import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FuelLog, MaintenanceLog, PartSchedule, User, TabType } from './types';
import { INITIAL_FUEL_LOGS, INITIAL_MAINTENANCE_LOGS, INITIAL_PART_SCHEDULES, PART_PRESETS } from './data/initialData';
import { Language } from './lib/translations';
import { getPartHealth } from './lib/partUtils';
import { exportFuelFlowCsv } from './lib/exportUtils';
import { Navbar } from './components/Navbar';
import { BottomNav } from './components/BottomNav';
import { DashboardView } from './components/DashboardView';
import { FuelView } from './components/FuelView';
import { MaintenanceView } from './components/MaintenanceView';
import { AuthModal } from './components/AuthModal';
import { AddFuelModal } from './components/AddFuelModal';
import { AddMaintenanceModal } from './components/AddMaintenanceModal';
import { AddPartScheduleModal } from './components/AddPartScheduleModal';
import { RecordPartChangeModal } from './components/RecordPartChangeModal';
import { TripCalculatorModal } from './components/TripCalculatorModal';
import { PwaInstallModal } from './components/PwaInstallModal';
import { CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';
import {
  auth,
  db,
  OperationType,
  logFirestoreError,
  onAuthStateChanged,
  firebaseSignOut,
  collection,
  doc,
  setDoc,
  getDocs,
  getDocFromServer,
  getDocsFromServer,
  deleteDoc,
  deleteField,
  onSnapshot,
  query,
  where,
  serverTimestamp
} from './lib/firebase';

// Truncate strings defensively to honor firebase-blueprint.json maxLength constraints
function clampStr(value: string | undefined, maxLen: number): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

// Ensure document IDs strictly match ^[a-zA-Z0-9_\-]+$ (1..128 chars)
function makeSafeDocId(prefix: string, existingId?: string): string {
  if (existingId && /^[a-zA-Z0-9_-]{1,128}$/.test(existingId)) {
    return existingId;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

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

function getActiveAuthUid(): string | null {
  const current = auth.currentUser;
  if (current && !current.isAnonymous) {
    return current.uid;
  }
  return null;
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

  // Theme State (Dark vs Light)
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('fuelflow_theme');
    if (saved !== null) {
      return saved === 'dark';
    }
    return true;
  });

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
  const [toast, setToast] = useState<{ message: string; variant: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Edit & Modal Target States
  const [editFuelItem, setEditFuelItem] = useState<FuelLog | null>(null);
  const [editMaintenanceItem, setEditMaintenanceItem] = useState<MaintenanceLog | null>(null);
  const [editPartScheduleItem, setEditPartScheduleItem] = useState<PartSchedule | null>(null);
  const [recordChangeItem, setRecordChangeItem] = useState<PartSchedule | null>(null);

  const showToast = (message: string, variant: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, variant });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3600);
  };

  // Test Firebase Connection on App Load
  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        setSyncStatus('synced');
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error('Please check your Firebase configuration.');
          setSyncStatus('offline');
        } else {
          setSyncStatus('synced');
        }
      }
    }
    testConnection();
  }, []);

  // User Authentication State
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('fuelflow_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && !parsed.isGuest && parsed.uid) {
          return parsed;
        }
      } catch {
        // Fallback
      }
    }
    return null;
  });

  const [authReady, setAuthReady] = useState<boolean>(false);

  // Listen to Firebase auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser && !firebaseUser.isAnonymous) {
        const u: User = {
          email: firebaseUser.email || 'driver@fuelflow.app',
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Rider',
          isGuest: false,
          uid: firebaseUser.uid
        };
        setUser(u);
        localStorage.setItem('fuelflow_user', JSON.stringify(u));
      } else {
        setUser(null);
        localStorage.removeItem('fuelflow_user');
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Fuel Logs State
  const [fuelLogs, setFuelLogs] = useState<FuelLog[]>(() => {
    const saved = localStorage.getItem('fuelflow_fuel_logs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // Fallback
      }
    }
    return INITIAL_FUEL_LOGS;
  });

  // Maintenance Logs State
  const [maintenanceLogs, setMaintenanceLogs] = useState<MaintenanceLog[]>(() => {
    const saved = localStorage.getItem('fuelflow_maintenance_logs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // Fallback
      }
    }
    return INITIAL_MAINTENANCE_LOGS;
  });

  // Part Change Schedules State
  const [partSchedules, setPartSchedules] = useState<PartSchedule[]>(() => {
    const saved = localStorage.getItem('fuelflow_part_schedules');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // Fallback
      }
    }
    return INITIAL_PART_SCHEDULES;
  });

  const fuelLogsRef = useRef(fuelLogs);
  useEffect(() => { fuelLogsRef.current = fuelLogs; }, [fuelLogs]);

  const maintenanceLogsRef = useRef(maintenanceLogs);
  useEffect(() => { maintenanceLogsRef.current = maintenanceLogs; }, [maintenanceLogs]);

  const partSchedulesRef = useRef(partSchedules);
  useEffect(() => { partSchedulesRef.current = partSchedules; }, [partSchedules]);

  // Custom Service Target & Odometer Settings
  const [customServiceTarget, setCustomServiceTarget] = useState<number | null>(() => {
    const saved = localStorage.getItem('fuelflow_next_service_target');
    const parsed = saved ? parseInt(saved, 10) : NaN;
    return !isNaN(parsed) ? parsed : null;
  });

  const [customCurrentOdometer, setCustomCurrentOdometer] = useState<number | null>(() => {
    const saved = localStorage.getItem('fuelflow_current_odometer');
    const parsed = saved ? parseInt(saved, 10) : NaN;
    return !isNaN(parsed) ? parsed : null;
  });

  // Real-time Firestore Sync (ONLY when auth is ready and user is authenticated)
  useEffect(() => {
    if (!authReady) return;
    const targetUid = getActiveAuthUid();
    if (!targetUid) {
      setSyncStatus('synced');
      return;
    }

    setSyncStatus('syncing');

    const fuelQuery = query(collection(db, 'fuelLogs'), where('userId', '==', targetUid));
    const unsubFuel = onSnapshot(
      fuelQuery,
      (snapshot) => {
        setSyncStatus('synced');
        const cloudDocs: FuelLog[] = snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() } as FuelLog)
        );
        cloudDocs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setFuelLogs(cloudDocs);
      },
      (err) => {
        logFirestoreError(err, OperationType.LIST, 'fuelLogs');
        setSyncStatus('error');
      }
    );

    const maintQuery = query(collection(db, 'maintenanceLogs'), where('userId', '==', targetUid));
    const unsubMaint = onSnapshot(
      maintQuery,
      (snapshot) => {
        setSyncStatus('synced');
        const cloudDocs: MaintenanceLog[] = snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() } as MaintenanceLog)
        );
        cloudDocs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setMaintenanceLogs(cloudDocs);
      },
      (err) => {
        logFirestoreError(err, OperationType.LIST, 'maintenanceLogs');
        setSyncStatus('error');
      }
    );

    const partQuery = query(collection(db, 'partSchedules'), where('userId', '==', targetUid));
    const unsubParts = onSnapshot(
      partQuery,
      (snapshot) => {
        setSyncStatus('synced');
        const cloudDocs: PartSchedule[] = snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() } as PartSchedule)
        );
        setPartSchedules(cloudDocs);
      },
      (err) => {
        logFirestoreError(err, OperationType.LIST, 'partSchedules');
        setSyncStatus('error');
      }
    );

    const settingsDocRef = doc(db, 'userSettings', targetUid);
    const unsubSettings = onSnapshot(
      settingsDocRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.customServiceTarget !== undefined) {
            setCustomServiceTarget(data.customServiceTarget);
            if (data.customServiceTarget === null) {
              localStorage.removeItem('fuelflow_next_service_target');
            } else {
              localStorage.setItem('fuelflow_next_service_target', String(data.customServiceTarget));
            }
          }
          if (data.customCurrentOdometer !== undefined) {
            setCustomCurrentOdometer(data.customCurrentOdometer);
            if (data.customCurrentOdometer === null) {
              localStorage.removeItem('fuelflow_current_odometer');
            } else {
              localStorage.setItem('fuelflow_current_odometer', String(data.customCurrentOdometer));
            }
          }
        }
      },
      (err) => {
        logFirestoreError(err, OperationType.GET, `userSettings/${targetUid}`);
      }
    );

    return () => {
      unsubFuel();
      unsubMaint();
      unsubParts();
      unsubSettings();
    };
  }, [authReady, user?.uid]);

  // Persist local offline backup
  useEffect(() => {
    localStorage.setItem('fuelflow_fuel_logs', JSON.stringify(fuelLogs));
  }, [fuelLogs]);

  useEffect(() => {
    localStorage.setItem('fuelflow_maintenance_logs', JSON.stringify(maintenanceLogs));
  }, [maintenanceLogs]);

  useEffect(() => {
    localStorage.setItem('fuelflow_part_schedules', JSON.stringify(partSchedules));
  }, [partSchedules]);

  // Build validated Firestore payloads
  const buildFuelCreatePayload = (log: FuelLog, uid: string) =>
    sanitizeForFirestore({
      id: log.id,
      userId: uid,
      date: clampStr(log.date, 20) || new Date().toISOString().split('T')[0],
      travelKm: Math.max(0, Number(log.travelKm) || 0),
      perLiterCost: Math.max(0, Number(log.perLiterCost) || 0),
      totalCost: Math.max(0, Number(log.totalCost) || 0),
      liters: Math.max(0, Number(log.liters) || 0),
      efficiency: Math.max(0, Number(log.efficiency) || 0),
      fuelGrade: clampStr(log.fuelGrade, 60) || 'Fuel Log',
      odometerKm: log.odometerKm !== undefined && !isNaN(log.odometerKm) ? Math.max(0, Number(log.odometerKm)) : undefined,
      notes: clampStr(log.notes, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

  const buildMaintCreatePayload = (log: MaintenanceLog, uid: string) =>
    sanitizeForFirestore({
      id: log.id,
      userId: uid,
      serviceTitle: clampStr(log.serviceTitle, 160) || 'Service',
      date: clampStr(log.date, 20) || new Date().toISOString().split('T')[0],
      odometerKm: Math.max(0, Number(log.odometerKm) || 0),
      totalCost: Math.max(0, Number(log.totalCost) || 0),
      category: clampStr(log.category, 60),
      notes: clampStr(log.notes, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

  const buildPartCreatePayload = (part: PartSchedule, uid: string) =>
    sanitizeForFirestore({
      id: part.id,
      userId: uid,
      partName: clampStr(part.partName, 160) || 'Part',
      category: clampStr(part.category, 60) || 'Other',
      intervalKm: Math.max(1, Number(part.intervalKm) || 1000),
      intervalMonths: part.intervalMonths && part.intervalMonths > 0 ? Math.round(part.intervalMonths) : undefined,
      lastChangedKm: Math.max(0, Number(part.lastChangedKm) || 0),
      lastChangedDate: clampStr(part.lastChangedDate, 20) || new Date().toISOString().split('T')[0],
      recommendedBrand: clampStr(part.recommendedBrand, 160),
      notes: clampStr(part.notes, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

  // Authenticate & migrate guest-local records cleanly to the user's cloud account
  const handleAuthenticate = async (newUser: User) => {
    setUser(newUser);
    localStorage.setItem('fuelflow_user', JSON.stringify(newUser));

    const uid = newUser.uid || getActiveAuthUid();
    if (!uid) return;

    const guestFuel = fuelLogsRef.current.filter((l) => !l.userId || l.userId === 'guest_driver');
    const guestMaint = maintenanceLogsRef.current.filter((l) => !l.userId || l.userId === 'guest_driver');
    const guestParts = partSchedulesRef.current.filter((p) => !p.userId || p.userId === 'guest_driver');
    const hasLocalSettings = customCurrentOdometer !== null || customServiceTarget !== null;

    if (guestFuel.length === 0 && guestMaint.length === 0 && guestParts.length === 0 && !hasLocalSettings) {
      showToast(lang === 'bn' ? 'সফলভাবে সাইন ইন করা হয়েছে!' : 'Signed in successfully!');
      return;
    }

    setSyncStatus('syncing');
    try {
      for (const log of guestFuel) {
        const safeId = makeSafeDocId('fuel');
        await setDoc(doc(db, 'fuelLogs', safeId), buildFuelCreatePayload({ ...log, id: safeId }, uid));
      }

      for (const log of guestMaint) {
        const safeId = makeSafeDocId('maint');
        await setDoc(doc(db, 'maintenanceLogs', safeId), buildMaintCreatePayload({ ...log, id: safeId }, uid));
      }

      for (const part of guestParts) {
        const safeId = makeSafeDocId('ps');
        await setDoc(doc(db, 'partSchedules', safeId), buildPartCreatePayload({ ...part, id: safeId }, uid));
      }

      if (hasLocalSettings) {
        await setDoc(
          doc(db, 'userSettings', uid),
          sanitizeForFirestore({
            userId: uid,
            customCurrentOdometer: customCurrentOdometer !== null ? customCurrentOdometer : undefined,
            customServiceTarget: customServiceTarget !== null ? customServiceTarget : undefined,
            updatedAt: serverTimestamp(),
          }),
          { merge: true }
        );
      }

      setSyncStatus('synced');
      showToast(
        lang === 'bn'
          ? 'আপনার সমস্ত ডেটা ক্লাউড অ্যাকাউন্টে সিঙ্ক হয়েছে!'
          : 'Your local records have been synced to your account!'
      );
    } catch (err) {
      logFirestoreError(err, OperationType.WRITE, 'migration');
      setSyncStatus('error');
      showToast(
        lang === 'bn' ? 'সাইন ইন হয়েছে, তবে কিছু ডেটা সিঙ্ক হয়নি।' : 'Signed in, but some local records could not sync.',
        'error'
      );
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

    // Clear local data on sign out so next user starts fresh
    setFuelLogs([]);
    setMaintenanceLogs([]);
    setPartSchedules([]);
    setCustomServiceTarget(null);
    setCustomCurrentOdometer(null);
    localStorage.removeItem('fuelflow_fuel_logs');
    localStorage.removeItem('fuelflow_maintenance_logs');
    localStorage.removeItem('fuelflow_part_schedules');
    localStorage.removeItem('fuelflow_next_service_target');
    localStorage.removeItem('fuelflow_current_odometer');
    showToast(lang === 'bn' ? 'সফলভাবে সাইন আউট করা হয়েছে' : 'Signed out successfully');
  };

  // Save Custom Service Target
  const handleSaveCustomTarget = async (target: number | null) => {
    setCustomServiceTarget(target);
    if (target === null) localStorage.removeItem('fuelflow_next_service_target');
    else localStorage.setItem('fuelflow_next_service_target', target.toString());

    const authUid = getActiveAuthUid();
    if (authUid) {
      setSyncStatus('syncing');
      try {
        await setDoc(
          doc(db, 'userSettings', authUid),
          {
            userId: authUid,
            customServiceTarget: target,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
        setSyncStatus('synced');
      } catch (err) {
        logFirestoreError(err, OperationType.WRITE, `userSettings/${authUid}`);
        setSyncStatus('error');
      }
    }
    showToast(lang === 'bn' ? 'সার্ভিস টার্গেট সেভ হয়েছে!' : 'Next service target saved!');
  };

  // Save Custom Current Odometer
  const handleSaveCustomOdometer = async (odometer: number | null, silent: boolean = false) => {
    setCustomCurrentOdometer(odometer);
    if (odometer === null) localStorage.removeItem('fuelflow_current_odometer');
    else localStorage.setItem('fuelflow_current_odometer', odometer.toString());

    const authUid = getActiveAuthUid();
    if (authUid) {
      setSyncStatus('syncing');
      try {
        await setDoc(
          doc(db, 'userSettings', authUid),
          {
            userId: authUid,
            customCurrentOdometer: odometer,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
        setSyncStatus('synced');
      } catch (err) {
        logFirestoreError(err, OperationType.WRITE, `userSettings/${authUid}`);
        setSyncStatus('error');
      }
    }
    if (!silent) {
      showToast(lang === 'bn' ? 'বর্তমান ওডোমিটার সেভ হয়েছে!' : 'Current odometer updated!');
    }
  };

  // Fuel Log Handlers
  const handleAddFuelLog = async (newLogData: Omit<FuelLog, 'id'>) => {
    const id = makeSafeDocId('fuel');
    const authUid = getActiveAuthUid();
    const newLog: FuelLog = {
      ...newLogData,
      id,
      userId: authUid || 'guest_driver'
    };

    setFuelLogs((prev) =>
      [newLog, ...prev].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    );

    // Auto-advance current odometer if the new fill-up has a higher reading
    if (newLog.odometerKm && newLog.odometerKm > effectiveCurrentOdometer) {
      handleSaveCustomOdometer(newLog.odometerKm, true);
    }

    if (authUid) {
      setSyncStatus('syncing');
      try {
        await setDoc(doc(db, 'fuelLogs', id), buildFuelCreatePayload(newLog, authUid));
        setSyncStatus('synced');
      } catch (err) {
        logFirestoreError(err, OperationType.CREATE, `fuelLogs/${id}`);
        setSyncStatus('error');
      }
    }
    showToast(lang === 'bn' ? 'ফুয়েল লগ সেভ হয়েছে!' : 'Fuel fill-up saved!');
  };

  const handleEditFuelLog = async (updatedLog: FuelLog) => {
    setFuelLogs((prev) =>
      prev
        .map((log) => (log.id === updatedLog.id ? updatedLog : log))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    );
    setEditFuelItem(null);

    const authUid = getActiveAuthUid();
    if (authUid) {
      setSyncStatus('syncing');
      try {
        const updatePayload: Record<string, any> = {
          id: updatedLog.id,
          userId: authUid,
          date: clampStr(updatedLog.date, 20) || new Date().toISOString().split('T')[0],
          travelKm: Math.max(0, Number(updatedLog.travelKm) || 0),
          perLiterCost: Math.max(0, Number(updatedLog.perLiterCost) || 0),
          totalCost: Math.max(0, Number(updatedLog.totalCost) || 0),
          liters: Math.max(0, Number(updatedLog.liters) || 0),
          efficiency: Math.max(0, Number(updatedLog.efficiency) || 0),
          fuelGrade: clampStr(updatedLog.fuelGrade, 60) || 'Fuel Log',
          odometerKm:
            updatedLog.odometerKm !== undefined && !isNaN(updatedLog.odometerKm)
              ? Math.max(0, Number(updatedLog.odometerKm))
              : deleteField(),
          notes: clampStr(updatedLog.notes, 500) ?? deleteField(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'fuelLogs', updatedLog.id), updatePayload, { merge: true });
        setSyncStatus('synced');
      } catch (err) {
        logFirestoreError(err, OperationType.UPDATE, `fuelLogs/${updatedLog.id}`);
        setSyncStatus('error');
      }
    }
    showToast(lang === 'bn' ? 'ফুয়েল লগ আপডেট হয়েছে!' : 'Fuel log updated!');
  };

  const handleDeleteFuelLog = async (id: string) => {
    setFuelLogs((prev) => prev.filter((log) => log.id !== id));

    const authUid = getActiveAuthUid();
    if (authUid) {
      setSyncStatus('syncing');
      try {
        await deleteDoc(doc(db, 'fuelLogs', id));
        setSyncStatus('synced');
      } catch (err) {
        logFirestoreError(err, OperationType.DELETE, `fuelLogs/${id}`);
        setSyncStatus('error');
      }
    }
    showToast(lang === 'bn' ? 'ফুয়েল লগ মুছে ফেলা হয়েছে' : 'Fuel log deleted');
  };

  // Maintenance Log Handlers
  const handleAddMaintenanceLog = async (newLogData: Omit<MaintenanceLog, 'id'>, silent: boolean = false) => {
    const id = makeSafeDocId('maint');
    const authUid = getActiveAuthUid();
    const newLog: MaintenanceLog = {
      ...newLogData,
      id,
      userId: authUid || 'guest_driver'
    };

    setMaintenanceLogs((prev) =>
      [newLog, ...prev].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    );

    if (newLog.odometerKm > effectiveCurrentOdometer) {
      handleSaveCustomOdometer(newLog.odometerKm, true);
    }

    if (authUid) {
      setSyncStatus('syncing');
      try {
        await setDoc(doc(db, 'maintenanceLogs', id), buildMaintCreatePayload(newLog, authUid));
        setSyncStatus('synced');
      } catch (err) {
        logFirestoreError(err, OperationType.CREATE, `maintenanceLogs/${id}`);
        setSyncStatus('error');
      }
    }
    if (!silent) {
      showToast(lang === 'bn' ? 'সার্ভিস লগ সেভ হয়েছে!' : 'Service log saved!');
    }
  };

  const handleEditMaintenanceLog = async (updatedLog: MaintenanceLog) => {
    setMaintenanceLogs((prev) =>
      prev
        .map((log) => (log.id === updatedLog.id ? updatedLog : log))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    );
    setEditMaintenanceItem(null);

    const authUid = getActiveAuthUid();
    if (authUid) {
      setSyncStatus('syncing');
      try {
        const updatePayload: Record<string, any> = {
          id: updatedLog.id,
          userId: authUid,
          serviceTitle: clampStr(updatedLog.serviceTitle, 160) || 'Service',
          date: clampStr(updatedLog.date, 20) || new Date().toISOString().split('T')[0],
          odometerKm: Math.max(0, Number(updatedLog.odometerKm) || 0),
          totalCost: Math.max(0, Number(updatedLog.totalCost) || 0),
          category: clampStr(updatedLog.category, 60) ?? deleteField(),
          notes: clampStr(updatedLog.notes, 500) ?? deleteField(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'maintenanceLogs', updatedLog.id), updatePayload, { merge: true });
        setSyncStatus('synced');
      } catch (err) {
        logFirestoreError(err, OperationType.UPDATE, `maintenanceLogs/${updatedLog.id}`);
        setSyncStatus('error');
      }
    }
    showToast(lang === 'bn' ? 'সার্ভিস লগ আপডেট হয়েছে!' : 'Service log updated!');
  };

  const handleDeleteMaintenanceLog = async (id: string) => {
    setMaintenanceLogs((prev) => prev.filter((log) => log.id !== id));

    const authUid = getActiveAuthUid();
    if (authUid) {
      setSyncStatus('syncing');
      try {
        await deleteDoc(doc(db, 'maintenanceLogs', id));
        setSyncStatus('synced');
      } catch (err) {
        logFirestoreError(err, OperationType.DELETE, `maintenanceLogs/${id}`);
        setSyncStatus('error');
      }
    }
    showToast(lang === 'bn' ? 'সার্ভিস লগ মুছে ফেলা হয়েছে' : 'Service log deleted');
  };

  // Part Schedule Handlers
  const handleAddPartSchedule = async (scheduleData: Omit<PartSchedule, 'id'>) => {
    const id = makeSafeDocId('ps');
    const authUid = getActiveAuthUid();
    const newSchedule: PartSchedule = {
      ...scheduleData,
      id,
      userId: authUid || 'guest_driver'
    };

    setPartSchedules((prev) => [newSchedule, ...prev]);

    if (authUid) {
      setSyncStatus('syncing');
      try {
        await setDoc(doc(db, 'partSchedules', id), buildPartCreatePayload(newSchedule, authUid));
        setSyncStatus('synced');
      } catch (err) {
        logFirestoreError(err, OperationType.CREATE, `partSchedules/${id}`);
        setSyncStatus('error');
      }
    }
    showToast(lang === 'bn' ? 'নতুন পার্টস পরিবর্তন শিডিউল যুক্ত হয়েছে!' : 'Part change schedule saved!');
  };

  const handleEditPartSchedule = async (updated: PartSchedule) => {
    setPartSchedules((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    setEditPartScheduleItem(null);

    const authUid = getActiveAuthUid();
    if (authUid) {
      setSyncStatus('syncing');
      try {
        const updatePayload: Record<string, any> = {
          id: updated.id,
          userId: authUid,
          partName: clampStr(updated.partName, 160) || 'Part',
          category: clampStr(updated.category, 60) || 'Other',
          intervalKm: Math.max(1, Number(updated.intervalKm) || 1000),
          intervalMonths:
            updated.intervalMonths && updated.intervalMonths > 0
              ? Math.round(updated.intervalMonths)
              : deleteField(),
          lastChangedKm: Math.max(0, Number(updated.lastChangedKm) || 0),
          lastChangedDate: clampStr(updated.lastChangedDate, 20) || new Date().toISOString().split('T')[0],
          recommendedBrand: clampStr(updated.recommendedBrand, 160) ?? deleteField(),
          notes: clampStr(updated.notes, 500) ?? deleteField(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'partSchedules', updated.id), updatePayload, { merge: true });
        setSyncStatus('synced');
      } catch (err) {
        logFirestoreError(err, OperationType.UPDATE, `partSchedules/${updated.id}`);
        setSyncStatus('error');
      }
    }
    showToast(lang === 'bn' ? 'পার্ট শিডিউল আপডেট করা হয়েছে!' : 'Part schedule updated!');
  };

  const handleDeletePartSchedule = async (id: string) => {
    setPartSchedules((prev) => prev.filter((s) => s.id !== id));

    const authUid = getActiveAuthUid();
    if (authUid) {
      setSyncStatus('syncing');
      try {
        await deleteDoc(doc(db, 'partSchedules', id));
        setSyncStatus('synced');
      } catch (err) {
        logFirestoreError(err, OperationType.DELETE, `partSchedules/${id}`);
        setSyncStatus('error');
      }
    }
    showToast(lang === 'bn' ? 'পার্ট শিডিউল মুছে ফেলা হয়েছে' : 'Part schedule removed');
  };

  const handleRecordPartChange = async (
    partId: string,
    newKm: number,
    newDate: string,
    cost?: number,
    notes?: string,
    createServiceLog: boolean = true
  ) => {
    const part = partSchedules.find((s) => s.id === partId);
    if (!part) return;

    const updatedPart: PartSchedule = {
      ...part,
      lastChangedKm: newKm,
      lastChangedDate: newDate
    };

    setPartSchedules((prev) => prev.map((s) => (s.id === partId ? updatedPart : s)));

    const authUid = getActiveAuthUid();
    if (authUid) {
      setSyncStatus('syncing');
      try {
        await setDoc(
          doc(db, 'partSchedules', partId),
          {
            id: updatedPart.id,
            userId: authUid,
            partName: clampStr(updatedPart.partName, 160) || 'Part',
            category: clampStr(updatedPart.category, 60) || 'Other',
            intervalKm: Math.max(1, Number(updatedPart.intervalKm) || 1000),
            lastChangedKm: Math.max(0, Number(newKm) || 0),
            lastChangedDate: clampStr(newDate, 20) || new Date().toISOString().split('T')[0],
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        setSyncStatus('synced');
      } catch (err) {
        logFirestoreError(err, OperationType.UPDATE, `partSchedules/${partId}`);
        setSyncStatus('error');
      }
    }

    if (createServiceLog) {
      await handleAddMaintenanceLog(
        {
          serviceTitle: `${part.partName} Replacement`,
          category:
            part.category === 'Fluids'
              ? 'Engine Oil'
              : part.category === 'Brakes'
              ? 'Brake Service'
              : part.category === 'Tires & Wheels'
              ? 'Tires'
              : part.category === 'Transmission & Chain'
              ? 'Transmission'
              : 'General Service',
          odometerKm: newKm,
          totalCost: cost || 0,
          date: newDate,
          notes:
            notes ||
            `Replaced ${part.partName} as per ${part.intervalKm.toLocaleString()} KM replacement schedule.`
        },
        true
      );
    }

    if (newKm > effectiveCurrentOdometer) {
      await handleSaveCustomOdometer(newKm, true);
    }

    showToast(
      lang === 'bn'
        ? 'পার্টস পরিবর্তন সফলভাবে রেকর্ড করা হয়েছে!'
        : 'Part replacement recorded successfully!'
    );
  };

  const handleAddStandardPresets = async () => {
    const authUid = getActiveAuthUid();
    const existingNames = new Set(partSchedules.map((s) => s.partName.toLowerCase()));

    const toAdd = PART_PRESETS.filter((p) => !existingNames.has(p.partName.toLowerCase()));
    if (toAdd.length === 0) {
      showToast(
        lang === 'bn'
          ? 'সকল স্ট্যান্ডার্ড পার্টস শিডিউল ইতিমধ্যেই যুক্ত আছে।'
          : 'All standard bike part presets are already added.'
      );
      return;
    }

    const currentKm = effectiveCurrentOdometer;
    const baseTime = Date.now();
    const newSchedules: PartSchedule[] = toAdd.map((preset, index) => ({
      id: `ps_${baseTime}_${index}`,
      userId: authUid || 'guest_driver',
      partName: preset.partName,
      category: preset.category,
      intervalKm: preset.defaultIntervalKm,
      intervalMonths: preset.defaultIntervalMonths,
      lastChangedKm: Math.max(0, currentKm - Math.floor(preset.defaultIntervalKm * 0.4)),
      lastChangedDate: new Date().toISOString().split('T')[0],
      recommendedBrand: preset.recommendedBrand,
      notes: preset.notes
    }));

    setPartSchedules((prev) => [...prev, ...newSchedules]);

    if (authUid) {
      setSyncStatus('syncing');
      try {
        for (const s of newSchedules) {
          await setDoc(doc(db, 'partSchedules', s.id), buildPartCreatePayload(s, authUid));
        }
        setSyncStatus('synced');
      } catch (err) {
        logFirestoreError(err, OperationType.CREATE, 'partSchedules');
        setSyncStatus('error');
      }
    }
    showToast(
      lang === 'bn'
        ? `${newSchedules.length}টি স্ট্যান্ডার্ড বাইক পার্টস যুক্ত হয়েছে!`
        : `Added ${newSchedules.length} standard bike presets!`
    );
  };

  // Manual Cloud Sync Handler
  const handleManualSync = async () => {
    const targetUid = getActiveAuthUid();
    if (!targetUid) {
      setShowAuthModal(true);
      showToast(
        lang === 'bn'
          ? 'ক্লাউড সিঙ্ক চালু করতে অনুগ্রহ করে সাইন ইন করুন।'
          : 'Sign in to sync your logs with Firebase Cloud.'
      );
      return;
    }

    setSyncStatus('syncing');
    try {
      const fuelQuery = query(collection(db, 'fuelLogs'), where('userId', '==', targetUid));
      const maintQuery = query(collection(db, 'maintenanceLogs'), where('userId', '==', targetUid));
      const partQuery = query(collection(db, 'partSchedules'), where('userId', '==', targetUid));

      let fuelSnap, maintSnap, partSnap;
      try {
        [fuelSnap, maintSnap, partSnap] = await Promise.all([
          getDocsFromServer(fuelQuery),
          getDocsFromServer(maintQuery),
          getDocsFromServer(partQuery)
        ]);
      } catch {
        [fuelSnap, maintSnap, partSnap] = await Promise.all([
          getDocs(fuelQuery),
          getDocs(maintQuery),
          getDocs(partQuery)
        ]);
      }

      const cloudFuelDocs = fuelSnap.docs.map((d) => ({ id: d.id, ...d.data() } as FuelLog));
      const cloudMaintDocs = maintSnap.docs.map((d) => ({ id: d.id, ...d.data() } as MaintenanceLog));
      const cloudPartDocs = partSnap.docs.map((d) => ({ id: d.id, ...d.data() } as PartSchedule));

      cloudFuelDocs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      cloudMaintDocs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      setFuelLogs(cloudFuelDocs);
      setMaintenanceLogs(cloudMaintDocs);
      setPartSchedules(cloudPartDocs);

      try {
        const settingsSnap = await getDocFromServer(doc(db, 'userSettings', targetUid));
        if (settingsSnap.exists()) {
          const data = settingsSnap.data();
          if (data.customServiceTarget !== undefined) setCustomServiceTarget(data.customServiceTarget);
          if (data.customCurrentOdometer !== undefined) setCustomCurrentOdometer(data.customCurrentOdometer);
        }
      } catch {
        // Ignore if settings doc does not exist yet
      }

      setSyncStatus('synced');
      showToast(lang === 'bn' ? 'ক্লাউড সিঙ্ক সম্পন্ন হয়েছে' : 'Cloud sync complete');
    } catch (err) {
      logFirestoreError(err, OperationType.LIST, 'manualSync');
      setSyncStatus('error');
      showToast(
        lang === 'bn' ? 'ক্লাউড সিঙ্ক করার চেষ্টা সফল হয়নি' : 'Unable to sync with cloud',
        'error'
      );
    }
  };

  // CSV Backup Export
  const handleExportCsv = () => {
    exportFuelFlowCsv(fuelLogs, maintenanceLogs, partSchedules);
    showToast(lang === 'bn' ? 'CSV ব্যাকআপ ডাউনলোড হয়েছে!' : 'CSV backup downloaded!');
  };

  // Derived metrics shared across views & modals
  const latestOdometer = useMemo(() => {
    const highestFuel = fuelLogs.reduce((max, log) => Math.max(max, log.odometerKm || 0), 0);
    const highestMaint = maintenanceLogs.reduce((max, log) => Math.max(max, log.odometerKm || 0), 0);
    const highestParts = partSchedules.reduce((max, part) => Math.max(max, part.lastChangedKm || 0), 0);
    return Math.max(highestFuel, highestMaint, highestParts, 0);
  }, [fuelLogs, maintenanceLogs, partSchedules]);

  const effectiveCurrentOdometer = customCurrentOdometer !== null ? customCurrentOdometer : latestOdometer;

  const { avgEfficiency, lastFuelPrice } = useMemo(() => {
    const totalKm = fuelLogs.reduce((acc, log) => acc + log.travelKm, 0);
    const totalLiters = fuelLogs.reduce((acc, log) => acc + log.liters, 0);
    return {
      avgEfficiency: totalLiters > 0 ? totalKm / totalLiters : 0,
      lastFuelPrice: fuelLogs.length > 0 ? fuelLogs[0].perLiterCost : 145
    };
  }, [fuelLogs]);

  // Consistent part attention count (KM + time interval)
  const partAttentionCount = useMemo(
    () =>
      partSchedules.filter((p) => {
        const health = getPartHealth(p, effectiveCurrentOdometer);
        return health.status === 'overdue' || health.status === 'dueSoon';
      }).length,
    [partSchedules, effectiveCurrentOdometer]
  );

  // Navigation State
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [maintenanceSubTab, setMaintenanceSubTab] = useState<'schedules' | 'history'>('schedules');

  const navigateToMaintenance = (subTab: 'schedules' | 'history') => {
    setMaintenanceSubTab(subTab);
    setActiveTab('maintenance');
  };

  // Modals State
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showAddFuelModal, setShowAddFuelModal] = useState<boolean>(false);
  const [showAddMaintenanceModal, setShowAddMaintenanceModal] = useState<boolean>(false);
  const [showAddPartScheduleModal, setShowAddPartScheduleModal] = useState<boolean>(false);
  const [showRecordPartChangeModal, setShowRecordPartChangeModal] = useState<boolean>(false);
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
      showToast(
        lang === 'bn'
          ? 'আপনি অফলাইনে আছেন (লোকাল ব্যাকআপ চালু)'
          : 'You are currently offline (Local storage active)'
      );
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
      await deferredPrompt.userChoice;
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
        onExportData={handleExportCsv}
        canInstall={true}
        lang={lang}
        onToggleLanguage={toggleLanguage}
        syncStatus={syncStatus}
        onManualSync={handleManualSync}
      />

      {/* PWA App Update Toast Banner */}
      {updateAvailable && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4">
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FF5200] text-white shadow-2xl border border-white/20 text-xs font-bold">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{lang === 'bn' ? 'অ্যাপের নতুন আপডেট উপলব্ধ!' : 'New app version available!'}</span>
            </div>
            <button
              onClick={handleApplyUpdate}
              className="px-3 py-1.5 rounded-xl bg-white text-[#FF5200] hover:bg-slate-100 transition font-extrabold text-[11px] whitespace-nowrap shrink-0"
            >
              {lang === 'bn' ? 'আপডেট রিলোড' : 'Update & Reload'}
            </button>
          </div>
        </div>
      )}

      {/* Floating PWA Install Prompt Banner */}
      {showInstallBanner && deferredPrompt && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-full max-w-md px-4">
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-900/95 dark:bg-zinc-900/95 text-white backdrop-blur-md shadow-2xl border border-slate-700/80 dark:border-zinc-700/80 text-xs">
            <div className="flex items-center gap-2.5">
              <img
                src="/icon.svg"
                alt="Fuel Flow Logo"
                className="w-8 h-8 rounded-xl object-contain shrink-0"
                referrerPolicy="no-referrer"
              />
              <div>
                <p className="font-extrabold text-white text-xs">Fuel Flow</p>
                <p className="text-[10px] text-slate-400 dark:text-zinc-400">
                  {lang === 'bn' ? 'হোম স্ক্রিনে ইনস্টল করুন' : 'Add to Home Screen'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowInstallBanner(false)}
                className="px-2.5 py-1.5 rounded-xl text-slate-400 hover:text-white transition text-[11px] whitespace-nowrap"
              >
                {lang === 'bn' ? 'পরে' : 'Later'}
              </button>
              <button
                onClick={handleInstallPwa}
                className="px-3.5 py-1.5 rounded-xl bg-[#FF5200] hover:bg-[#E04800] text-white font-extrabold transition shadow-lg shadow-[#FF5200]/30 text-[11px] whitespace-nowrap"
              >
                {lang === 'bn' ? 'ইনস্টল' : 'Install'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-20 right-4 z-50 px-4 py-3 rounded-2xl bg-slate-900/95 dark:bg-zinc-800/95 text-white text-xs font-bold shadow-2xl border border-slate-700/80 dark:border-zinc-700/80 flex items-center gap-2.5 backdrop-blur-md max-w-[calc(100vw-2rem)]"
          >
            {toast.variant === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Screen Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              <DashboardView
                fuelLogs={fuelLogs}
                maintenanceLogs={maintenanceLogs}
                partSchedules={partSchedules}
                onChangeTab={(tab) => setActiveTab(tab)}
                onOpenMaintenanceSubTab={navigateToMaintenance}
                onOpenAddFuel={() => {
                  setEditFuelItem(null);
                  setShowAddFuelModal(true);
                }}
                onOpenAddMaintenance={() => {
                  setEditMaintenanceItem(null);
                  setShowAddMaintenanceModal(true);
                }}
                onOpenAddPartSchedule={() => {
                  setEditPartScheduleItem(null);
                  setShowAddPartScheduleModal(true);
                }}
                onOpenRecordChange={(part) => {
                  setRecordChangeItem(part);
                  setShowRecordPartChangeModal(true);
                }}
                lang={lang}
                customServiceTarget={customServiceTarget}
                customCurrentOdometer={customCurrentOdometer}
                onSaveCustomTarget={handleSaveCustomTarget}
                onSaveCustomOdometer={(odo) => handleSaveCustomOdometer(odo, false)}
              />
            </motion.div>
          )}

          {activeTab === 'fuel' && (
            <motion.div
              key="fuel"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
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
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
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
                partSchedules={partSchedules}
                currentOdometer={effectiveCurrentOdometer}
                onOpenAddSchedule={() => {
                  setEditPartScheduleItem(null);
                  setShowAddPartScheduleModal(true);
                }}
                onOpenEditSchedule={(part) => {
                  setEditPartScheduleItem(part);
                  setShowAddPartScheduleModal(true);
                }}
                onOpenRecordChange={(part) => {
                  setRecordChangeItem(part);
                  setShowRecordPartChangeModal(true);
                }}
                onDeleteSchedule={handleDeletePartSchedule}
                onAddStandardPresets={handleAddStandardPresets}
                activeSubTab={maintenanceSubTab}
                onChangeSubTab={setMaintenanceSubTab}
                lang={lang}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Tab Bar Navigation */}
      <BottomNav
        activeTab={activeTab}
        onChangeTab={(tab) => setActiveTab(tab)}
        fuelCount={fuelLogs.length}
        maintenanceCount={maintenanceLogs.length}
        partAttentionCount={partAttentionCount}
        lang={lang}
      />

      {/* Modals */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onAuthenticate={handleAuthenticate}
        lang={lang}
        canClose={true}
      />

      <AddFuelModal
        isOpen={showAddFuelModal}
        onClose={() => {
          setShowAddFuelModal(false);
          setEditFuelItem(null);
        }}
        onAddLog={handleAddFuelLog}
        onEditLog={handleEditFuelLog}
        editItem={editFuelItem}
        latestOdometer={effectiveCurrentOdometer}
        defaultFuelPrice={lastFuelPrice}
        lang={lang}
      />

      <AddMaintenanceModal
        isOpen={showAddMaintenanceModal}
        onClose={() => {
          setShowAddMaintenanceModal(false);
          setEditMaintenanceItem(null);
        }}
        onAddLog={(log) => handleAddMaintenanceLog(log, false)}
        onEditLog={handleEditMaintenanceLog}
        editItem={editMaintenanceItem}
        latestOdometer={effectiveCurrentOdometer}
        lang={lang}
      />

      <AddPartScheduleModal
        isOpen={showAddPartScheduleModal}
        onClose={() => {
          setShowAddPartScheduleModal(false);
          setEditPartScheduleItem(null);
        }}
        onAddSchedule={handleAddPartSchedule}
        onEditSchedule={handleEditPartSchedule}
        editItem={editPartScheduleItem}
        currentOdometer={effectiveCurrentOdometer}
        lang={lang}
      />

      <RecordPartChangeModal
        isOpen={showRecordPartChangeModal}
        onClose={() => {
          setShowRecordPartChangeModal(false);
          setRecordChangeItem(null);
        }}
        part={recordChangeItem}
        currentOdometer={effectiveCurrentOdometer}
        onConfirmChange={handleRecordPartChange}
        lang={lang}
      />

      <TripCalculatorModal
        isOpen={showTripCalculatorModal}
        onClose={() => setShowTripCalculatorModal(false)}
        onSaveTripToFuelLogs={handleAddFuelLog}
        defaultFuelPrice={lastFuelPrice}
        defaultEfficiency={avgEfficiency}
        lang={lang}
      />

      <PwaInstallModal
        isOpen={showInstallGuideModal}
        onClose={() => setShowInstallGuideModal(false)}
        onTriggerInstall={handleInstallPwa}
        hasNativePrompt={!!deferredPrompt}
        lang={lang}
      />
    </div>
  );
}
