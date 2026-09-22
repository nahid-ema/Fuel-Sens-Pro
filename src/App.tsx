import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FuelLog, MaintenanceLog, PartSchedule, User, TabType } from './types';
import { INITIAL_FUEL_LOGS, INITIAL_MAINTENANCE_LOGS, INITIAL_PART_SCHEDULES, PART_PRESETS } from './data/initialData';
import { Language } from './lib/translations';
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
  const [editPartScheduleItem, setEditPartScheduleItem] = useState<PartSchedule | null>(null);
  const [recordChangeItem, setRecordChangeItem] = useState<PartSchedule | null>(null);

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

  // 5. Part Change Schedules State
  const [partSchedules, setPartSchedules] = useState<PartSchedule[]>(() => {
    const saved = localStorage.getItem('fuelflow_part_schedules');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // Fallback
      }
    }
    return INITIAL_PART_SCHEDULES;
  });

  // Keep refs to current state to prevent stale closure during Firestore callbacks
  const fuelLogsRef = useRef(fuelLogs);
  useEffect(() => { fuelLogsRef.current = fuelLogs; }, [fuelLogs]);

  const maintenanceLogsRef = useRef(maintenanceLogs);
  useEffect(() => { maintenanceLogsRef.current = maintenanceLogs; }, [maintenanceLogs]);

  const partSchedulesRef = useRef(partSchedules);
  useEffect(() => { partSchedulesRef.current = partSchedules; }, [partSchedules]);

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
  const seededPartUidRef = useRef<Set<string>>(new Set());

  // Real-time Firestore Sync for Fuel Logs, Maintenance Logs & Settings
  useEffect(() => {
    const targetUid = user?.uid || auth.currentUser?.uid;
    if (!targetUid) {
      setSyncStatus('synced');
      return;
    }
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

    // 3. Part Schedules Query
    const partQuery = query(
      collection(db, 'partSchedules'),
      where('userId', '==', targetUid)
    );

    const unsubParts = onSnapshot(
      partQuery,
      (snapshot) => {
        setSyncStatus('synced');
        const cloudDocs: PartSchedule[] = snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() } as PartSchedule)
        );

        if (snapshot.empty && !seededPartUidRef.current.has(targetUid)) {
          seededPartUidRef.current.add(targetUid);
          const initialSchedules = partSchedulesRef.current;
          if (initialSchedules.length > 0) {
            initialSchedules.forEach((localDoc) => {
              const payload = sanitizeForFirestore({
                ...localDoc,
                userId: targetUid,
                updatedAt: serverTimestamp()
              });
              setDoc(doc(db, 'partSchedules', localDoc.id), payload).catch(() => {});
            });
          }
        } else {
          seededPartUidRef.current.add(targetUid);
          setPartSchedules(cloudDocs);
        }
      },
      (err) => {
        console.warn('Part schedules snapshot note:', err);
      }
    );

    // 4. User Settings Query (Target KM & Current Odometer)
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
      unsubParts();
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

  useEffect(() => {
    localStorage.setItem('fuelflow_part_schedules', JSON.stringify(partSchedules));
  }, [partSchedules]);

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

      const updatedParts = partSchedules.map((part) => ({ ...part, userId: newUser.uid }));
      setPartSchedules(updatedParts);
      for (const part of updatedParts) {
        const payload = sanitizeForFirestore({ ...part, updatedAt: serverTimestamp() });
        await setDoc(doc(db, 'partSchedules', part.id), payload);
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
    setPartSchedules([]);
    setCustomServiceTarget(null);
    setCustomCurrentOdometer(null);
    localStorage.removeItem('fuelflow_fuel_logs');
    localStorage.removeItem('fuelflow_maintenance_logs');
    localStorage.removeItem('fuelflow_part_schedules');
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

    const authUid = auth.currentUser?.uid || user?.uid;
    if (authUid) {
      try {
        await deleteDoc(doc(db, 'fuelLogs', id));
        setSyncStatus('synced');
      } catch (err) {
        console.warn('Firestore delete fuel log note:', err);
        setSyncStatus('synced');
      }
    } else {
      setSyncStatus('synced');
    }
    showToast(lang === 'bn' ? 'ফুয়েল লগ মুছে ফেলা হয়েছে' : 'Fuel log deleted');
  };

  // Handlers for Add Maintenance Log
  const handleAddMaintenanceLog = async (newLogData: Omit<MaintenanceLog, 'id'>) => {
    const id = `maint-${Date.now()}`;
    const targetUid = auth.currentUser?.uid || user?.uid || 'guest_driver';
    const newLog: MaintenanceLog = {
      ...newLogData,
      id,
      userId: targetUid
    };

    setMaintenanceLogs((prev) => [newLog, ...prev]);
    setSyncStatus('syncing');

    if (auth.currentUser?.uid) {
      try {
        const payload = sanitizeForFirestore({
          ...newLog,
          userId: auth.currentUser.uid,
          createdAt: serverTimestamp()
        });
        await setDoc(doc(db, 'maintenanceLogs', id), payload);
        setSyncStatus('synced');
      } catch (err) {
        console.warn('Firestore save maintenance log note:', err);
        setSyncStatus('synced');
      }
    } else {
      setSyncStatus('synced');
    }
    showToast(lang === 'bn' ? 'সার্ভিস লগ সেভ হয়েছে!' : 'Service log saved!');
  };

  const handleEditMaintenanceLog = async (updatedLog: MaintenanceLog) => {
    setMaintenanceLogs((prev) => prev.map((log) => (log.id === updatedLog.id ? updatedLog : log)));
    setSyncStatus('syncing');
    setEditMaintenanceItem(null);

    if (auth.currentUser?.uid) {
      try {
        const payload = sanitizeForFirestore({
          ...updatedLog,
          userId: auth.currentUser.uid,
          updatedAt: serverTimestamp()
        });
        await setDoc(doc(db, 'maintenanceLogs', updatedLog.id), payload, { merge: true });
        setSyncStatus('synced');
      } catch (err) {
        console.warn('Firestore update maintenance log note:', err);
        setSyncStatus('synced');
      }
    } else {
      setSyncStatus('synced');
    }
    showToast(lang === 'bn' ? 'সার্ভিস লগ আপডেট হয়েছে!' : 'Service log updated!');
  };

  const handleDeleteMaintenanceLog = async (id: string) => {
    setMaintenanceLogs((prev) => prev.filter((log) => log.id !== id));
    setSyncStatus('syncing');

    if (auth.currentUser?.uid || user?.uid) {
      try {
        await deleteDoc(doc(db, 'maintenanceLogs', id));
        setSyncStatus('synced');
      } catch (err) {
        console.warn('Firestore delete maintenance log note:', err);
        setSyncStatus('synced');
      }
    } else {
      setSyncStatus('synced');
    }
    showToast(lang === 'bn' ? 'সার্ভিস লগ মুছে ফেলা হয়েছে' : 'Service log deleted');
  };

  // Handlers for Part Change Schedules
  const handleAddPartSchedule = async (scheduleData: Omit<PartSchedule, 'id'>) => {
    const authUid = auth.currentUser?.uid || user?.uid;
    const targetUid = authUid || 'guest_driver';
    const newSchedule: PartSchedule = {
      ...scheduleData,
      id: `ps_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      userId: targetUid
    };

    setPartSchedules((prev) => [newSchedule, ...prev]);
    setSyncStatus('syncing');

    if (authUid) {
      try {
        const payload = sanitizeForFirestore({
          ...newSchedule,
          userId: authUid,
          updatedAt: serverTimestamp()
        });
        await setDoc(doc(db, 'partSchedules', newSchedule.id), payload);
        setSyncStatus('synced');
      } catch (err) {
        console.warn('Firestore add part schedule note:', err);
        setSyncStatus('synced');
      }
    } else {
      setSyncStatus('synced');
    }
    showToast(lang === 'bn' ? 'নতুন পার্টস পরিবর্তন শিডিউল যুক্ত হয়েছে!' : 'Part change schedule saved!');
  };

  const handleEditPartSchedule = async (updated: PartSchedule) => {
    setPartSchedules((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    setSyncStatus('syncing');
    setEditPartScheduleItem(null);

    const authUid = auth.currentUser?.uid || user?.uid;
    if (authUid) {
      try {
        const payload = sanitizeForFirestore({
          ...updated,
          userId: authUid,
          updatedAt: serverTimestamp()
        });
        await setDoc(doc(db, 'partSchedules', updated.id), payload, { merge: true });
        setSyncStatus('synced');
      } catch (err) {
        console.warn('Firestore edit part schedule note:', err);
        setSyncStatus('synced');
      }
    } else {
      setSyncStatus('synced');
    }
    showToast(lang === 'bn' ? 'পার্ট শিডিউল আপডেট করা হয়েছে!' : 'Part schedule updated!');
  };

  const handleDeletePartSchedule = async (id: string) => {
    setPartSchedules((prev) => prev.filter((s) => s.id !== id));
    setSyncStatus('syncing');

    const authUid = auth.currentUser?.uid || user?.uid;
    if (authUid) {
      try {
        await deleteDoc(doc(db, 'partSchedules', id));
        setSyncStatus('synced');
      } catch (err) {
        console.warn('Firestore delete part schedule note:', err);
        setSyncStatus('synced');
      }
    } else {
      setSyncStatus('synced');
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
    setSyncStatus('syncing');

    const authUid = auth.currentUser?.uid || user?.uid;
    if (authUid) {
      try {
        const payload = sanitizeForFirestore({
          ...updatedPart,
          userId: authUid,
          updatedAt: serverTimestamp()
        });
        await setDoc(doc(db, 'partSchedules', partId), payload, { merge: true });
      } catch (err) {
        console.warn('Record part change Firestore note:', err);
      }
    }

    // Automatically create a maintenance history log if user opted in
    if (createServiceLog) {
      await handleAddMaintenanceLog({
        serviceTitle: `${part.partName} Replacement`,
        category: part.category === 'Fluids' ? 'Engine Oil' : part.category === 'Brakes' ? 'Brake Service' : part.category === 'Tires & Wheels' ? 'Tires' : 'General Service',
        odometerKm: newKm,
        totalCost: cost || 0,
        date: newDate,
        notes: notes || `Replaced ${part.partName} as per ${part.intervalKm.toLocaleString()} KM replacement schedule.`
      });
    }

    // Update current odometer if the replacement odometer is higher
    if (newKm > (customCurrentOdometer || 0)) {
      await handleSaveCustomOdometer(newKm);
    }

    setSyncStatus('synced');
    showToast(lang === 'bn' ? 'পার্টস পরিবর্তন সফলভাবে রেকর্ড করা হয়েছে!' : 'Part replacement recorded successfully!');
  };

  const handleAddStandardPresets = async () => {
    const authUid = auth.currentUser?.uid || user?.uid;
    const targetUid = authUid || 'guest_driver';
    const existingNames = new Set(partSchedules.map((s) => s.partName.toLowerCase()));

    const toAdd = PART_PRESETS.filter((p) => !existingNames.has(p.partName.toLowerCase()));
    if (toAdd.length === 0) {
      showToast(lang === 'bn' ? 'সকল স্ট্যান্ডার্ড পার্টস শিডিউল ইতিমধ্যেই যুক্ত আছে।' : 'All standard part presets already exist.');
      return;
    }

    const currentKm = customCurrentOdometer !== null ? customCurrentOdometer : latestOdometer;
    const newSchedules: PartSchedule[] = toAdd.map((preset, index) => ({
      id: `ps_${Date.now()}_${index}`,
      userId: targetUid,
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
    setSyncStatus('syncing');

    if (authUid) {
      try {
        for (const s of newSchedules) {
          const payload = sanitizeForFirestore({
            ...s,
            userId: authUid,
            updatedAt: serverTimestamp()
          });
          await setDoc(doc(db, 'partSchedules', s.id), payload);
        }
        setSyncStatus('synced');
      } catch (err) {
        console.warn('Sync standard presets note:', err);
        setSyncStatus('synced');
      }
    } else {
      setSyncStatus('synced');
    }
    showToast(lang === 'bn' ? 'স্ট্যান্ডার্ড বাইক পার্টস শিডিউল যুক্ত হয়েছে!' : 'Standard bike presets added!');
  };

  // Force Manual Re-sync Button Handler
  const handleManualSync = async () => {
    setSyncStatus('syncing');
    const targetUid = user?.uid || 'guest_driver';
    try {
      // 1. FETCH & RESTORE FROM CLOUD FIRST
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
      
      const cloudFuelDocs = fuelSnap.docs.map(d => ({ id: d.id, ...d.data() } as FuelLog));
      const cloudMaintDocs = maintSnap.docs.map(d => ({ id: d.id, ...d.data() } as MaintenanceLog));
      const cloudPartDocs = partSnap.docs.map(d => ({ id: d.id, ...d.data() } as PartSchedule));
      
      cloudFuelDocs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      cloudMaintDocs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      setFuelLogs(cloudFuelDocs);
      setMaintenanceLogs(cloudMaintDocs);
      setPartSchedules(cloudPartDocs);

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
  const highestOdometerFromParts = partSchedules.reduce((max, part) => Math.max(max, part.lastChangedKm || 0), 0);
  const latestOdometer = Math.max(highestOdometerFromFuel, highestOdometerFromMaint, highestOdometerFromParts, 0);
  const effectiveCurrentOdometer = customCurrentOdometer !== null ? customCurrentOdometer : latestOdometer;

  // Calculate parts needing attention (due soon <= 350 km or overdue)
  const partAttentionCount = partSchedules.filter((p) => {
    const kmLeft = (p.lastChangedKm + p.intervalKm) - effectiveCurrentOdometer;
    return kmLeft <= 350;
  }).length;

  // 5. Active Tab State
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');

  // 6. Modals State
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
                partSchedules={partSchedules}
                onChangeTab={(tab) => setActiveTab(tab)}
                onOpenAddFuel={() => setShowAddFuelModal(true)}
                onOpenAddMaintenance={() => setShowAddMaintenanceModal(true)}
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
        onOpenTripCalculator={() => setShowTripCalculatorModal(true)}
        fuelCount={fuelLogs.length}
        maintenanceCount={maintenanceLogs.length}
        partAttentionCount={partAttentionCount}
        lang={lang}
      />

      {/* Modals */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => { if (user) setShowAuthModal(false); }}
        onAuthenticate={handleAuthenticate}
        lang={lang}
        canClose={!!user}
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
        latestOdometer={latestOdometer}
        lang={lang}
      />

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
        lang={lang}
      />

      <PwaInstallModal
        isOpen={showInstallGuideModal}
        onClose={() => setShowInstallGuideModal(false)}
        onTriggerInstall={handleInstallPwa}
        hasNativePrompt={!!deferredPrompt}
      />

    </div>
  );
}
