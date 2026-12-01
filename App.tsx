
import React, { useState, useEffect, useMemo } from 'react';
import { StaffManagement } from './components/StaffManagement';
import UtilitiesManagement from './components/UtilitiesManagement';
import RoomManagement from './components/RoomManagement';
import { ActivitiesManagement } from './components/activities/ActivitiesManagement';
import WalkInManagement from './components/WalkInManagement';
import AssetManagement from './components/AssetManagement';
import Modal from './components/Modal';
import { getSupabaseConfig } from './lib/supabase';
import { fetchAllFromSupabase, syncEntityToSupabase, deleteEntityFromSupabase, authenticateAdmin, authenticateStaff, restoreBackendSession, logoutBackendSession, setDemoMode, AllHostelData } from './services/supabaseService';
import type { Staff, Shift, Task, UtilityRecord, Room, Bed, Absence, Activity, SpeedBoatTrip, Booking, Extra, SalaryAdvance, Bonus, TaxiBoatOption, ExternalSale, PlatformPayment, WalkInGuest, AccommodationBooking, PaymentType, Asset } from './types';
import { EntityCondition, TaskStatus, BedStatus, Role, PaymentStatus } from './types';
import { KeyIcon, LockClosedIcon, ShieldCheckIcon, ArrowRightOnRectangleIcon, EyeIcon, EyeSlashIcon, UserCircleIcon, CircleStackIcon } from './constants';

export interface AuthSession {
  role: Role;
  username: string;
  staffId?: string;
  staffName?: string;
  isMasterAdmin?: boolean;
  isDemo?: boolean;
}

// Mock Data
const MOCK_STAFF_DATA: Staff[] = [
    { id: 'staff1', name: 'John Doe', role: Role.Admin, salary: 25000, contact: 'john.d@example.com', employeeId: 'EMP1001', loginId: 'admin', password: 'admin123' },
    { id: 'staff2', name: 'Jane Smith', role: Role.Staff, salary: 20000, contact: 'jane.s@example.com', employeeId: 'EMP1002', loginId: 'jane', password: 'jane123' },
    { id: 'staff3', name: 'Peter Jones', role: Role.Staff, salary: 17000, contact: 'peter.j@example.com', employeeId: 'EMP1003', loginId: 'peter', password: 'peter123' },
];
const MOCK_SHIFTS_DATA: Shift[] = [
    { id: 'shift1', date: '2024-07-29', staffName: 'Jane Smith', startTime: '07:00', endTime: '15:00' },
    { id: 'shift2', date: '2024-07-29', staffName: 'Peter Jones', startTime: '09:00', endTime: '17:00' },
    { id: 'shift3', date: '2024-07-30', staffName: 'Jane Smith', startTime: '07:00', endTime: '15:00' },
];
const MOCK_TASKS_DATA: Task[] = [
    { id: 'task1', description: 'Fix window latch in Economy Twin', assignedTo: 'staff3', dueDate: '2024-08-01', status: TaskStatus['In Progress'] },
    { id: 'task2', description: 'Monthly fire extinguisher check', assignedTo: 'staff3', dueDate: '2024-08-05', status: TaskStatus.Pending },
    { id: 'task3', description: 'Administer evening medications', assignedTo: 'staff2', dueDate: '2024-07-29', status: TaskStatus.Completed },
];
const MOCK_UTILITIES_DATA: UtilityRecord[] = [
    { id: 'util1', utilityType: 'Electricity', date: '2024-07-01', cost: 150.75, billImage: '' },
    { id: 'util2', utilityType: 'Water', date: '2024-07-01', cost: 80.20, billImage: '' },
    { id: 'util3', utilityType: 'Electricity', date: '2024-06-01', cost: 162.50, billImage: '' },
    { id: 'util4', utilityType: 'Internet', date: '2024-07-05', cost: 59.99, billImage: '' },
];
const MOCK_UTILITY_CATEGORIES = ['Food', 'Internet', 'Water', 'Cleaning', 'Transport', 'Electricity', 'Plumber'];

const MOCK_ABSENCES_DATA: Absence[] = [
    { id: 'abs1', staffId: 'staff2', date: '2024-07-25', reason: 'Sick leave' },
    { id: 'abs2', staffId: 'staff3', date: '2024-07-28', reason: 'Personal day' },
];
const MOCK_SALARY_ADVANCES_DATA: SalaryAdvance[] = [
    { id: 'adv1', staffId: 'staff3', date: '2024-07-15', amount: 500, reason: 'Emergency' },
    { id: 'adv2', staffId: 'staff2', date: '2024-07-20', amount: 1000 },
];

const MOCK_BONUSES_DATA: Bonus[] = [
    { id: 'bonus1', staffId: 'staff2', date: '2024-07-26', amount: 1500, reason: 'High Season Performance' },
    { id: 'bonus2', staffId: 'staff3', date: '2024-07-27', amount: 800, reason: 'Excellent Guest Reviews' },
];

const MOCK_EXTERNAL_SALES_DATA: ExternalSale[] = [
    { id: 'ext1', date: '2024-07-28', amount: 12500, description: 'Weekend bar sales' },
    { id: 'ext2', date: '2024-07-27', amount: 9800, description: 'Bar and snacks' },
    { id: 'ext3', date: '2024-06-28', amount: 11000 },
];

const MOCK_PLATFORM_PAYMENTS_DATA: PlatformPayment[] = [
    { id: 'pp1', date: '2024-07-28', platform: 'Booking.com', amount: 45000, bookingReference: 'BKNG12345' },
    { id: 'pp2', date: '2024-07-27', platform: 'Hostelworld', amount: 28000, bookingReference: 'HW54321' },
    { id: 'pp3', date: '2024-06-25', platform: 'Agoda', amount: 19500 },
];


const MOCK_ACTIVITIES_DATA: Activity[] = [
    {
        id: 'activity1',
        name: 'Short Trip',
        type: 'Internal',
        description: 'A guided hike through lush jungle trails to a stunning, secluded waterfall. Includes a packed lunch and swimming time.',
        price: 700,
        imageUrl: 'https://placehold.co/600x400/22c55e/ffffff?text=Short+Trip',
        commission: 100
    },
    {
        id: 'activity2',
        name: 'Far Trip',
        type: 'External',
        description: 'Enjoy a relaxing evening on the water with complimentary drinks and snacks as you watch the beautiful sunset over the ocean.',
        price: 800,
        imageUrl: 'https://placehold.co/600x400/f97316/ffffff?text=Far+Trip',
        commission: 120,
        companyCost: 600,
    },
    {
        id: 'activity3',
        name: 'Sunrise Trip',
        type: 'Internal',
        description: 'Visit a bustling local market to source fresh ingredients, then learn to cook authentic regional dishes with a local chef.',
        price: 700,
        imageUrl: 'https://placehold.co/600x400/3b82f6/ffffff?text=Sunrise+Trip'
    },
];

const MOCK_SPEEDBOAT_DATA: SpeedBoatTrip[] = [
    { id: 'sb1', route: 'Lipe - Pakbara', company: 'Satun Pakbara', price: 600, cost: 450, commission: 50 },
    { id: 'sb1b', route: 'Lipe - Pakbara', company: 'Bundhaya', price: 650, cost: 500, commission: 50 },
    { id: 'sb2', route: 'Lipe - Langkawi', company: 'Ferry Langkawi', price: 1400, cost: 1200, commission: 100 },
    { id: 'sb3', route: 'Lipe - Hatyai (speed boat + minivan)', company: 'Tigerline', price: 850, cost: 600 },
    { id: 'sb4', route: 'Lipe - Phuket (speed boat + minivan)', company: 'Bundhaya Speed Boat', price: 2450, cost: 2000, commission: 150 },
    { id: 'sb5', route: 'Lipe - Lanta', company: 'Satun Pakbara', price: 1700, cost: 1400 },
    { id: 'sb6', route: 'Lipe - Phiphi (speed boat)', company: 'Tigerline', price: 2300, cost: 1700, commission: 200 },
];

const MOCK_TAXI_BOAT_OPTIONS: TaxiBoatOption[] = [
    { id: 'taxi1', name: 'One Way', price: 200, commission: 20 },
    { id: 'taxi2', name: 'Round Trip', price: 350, commission: 35 },
];

const MOCK_EXTRAS_DATA: Extra[] = [
    { id: 'fruits', name: 'Fruits set', price: 100 },
    { id: 'veggie', name: 'Veggie option', price: 150 },
    { id: 'lunch', name: 'Lunch set', price: 150 },
    { id: 'musli', name: 'Musli', price: 50 },
    { id: 'snorkel', name: 'Snorkel', price: 50 },
    { id: 'gopro', name: 'Go pro (per day)', price: 600 },
    { id: 'paddle_hour', name: 'Paddle board (per hour)', price: 200, commission: 20 },
    { id: 'paddle_day', name: 'Paddle board (per day)', price: 600, commission: 50 },
];

const MOCK_PAYMENT_TYPES: PaymentType[] = [
    { id: 'pm_cash', name: 'Cash' },
    { id: 'pm_card', name: 'Credit Card' },
    { id: 'pm_inet', name: 'Internet Payment' },
];


const generateBeds = (roomId: string, count: number): Bed[] => {
    return Array.from({ length: count }, (_, i) => ({
        id: `${roomId}-bed${i + 1}`,
        number: i + 1,
        status: BedStatus.Ready,
    }));
};

// Generate 14 bungalows
const bungalows: Room[] = Array.from({ length: 14 }, (_, i) => {
    const bungalowNumber = i + 1;
    let condition = EntityCondition.Good;
    let maintenanceNotes = '';
    let bedStatus = BedStatus.Ready;

    // Add some variety for demonstration
    if (bungalowNumber === 3) {
        condition = EntityCondition.Fair;
        maintenanceNotes = 'Leaky faucet in the bathroom.';
    }
    if (bungalowNumber === 5) {
        bedStatus = BedStatus['Needs Cleaning'];
    }
    if (bungalowNumber === 8) {
        maintenanceNotes = 'AC unit filter needs cleaning.';
    }
    if (bungalowNumber === 11) {
        bedStatus = BedStatus['Needs Cleaning'];
    }
    if (bungalowNumber === 12) {
        condition = EntityCondition['Needs Repair'];
        maintenanceNotes = 'Front door lock is broken.';
    }

    return {
        id: `bungalow${bungalowNumber}`,
        name: `Bungalow ${bungalowNumber}`,
        condition: condition,
        maintenanceNotes: maintenanceNotes,
        beds: [{
            id: `bungalow${bungalowNumber}-bed1`,
            number: 1,
            status: bedStatus,
        }],
    };
});

const MOCK_ROOMS_DATA: Room[] = [
    ...bungalows,
    {
        id: 'room2',
        name: 'Dorm A',
        condition: EntityCondition.Excellent,
        maintenanceNotes: '',
        beds: generateBeds('room2', 6),
    },
    {
        id: 'room3',
        name: 'Dorm B',
        condition: EntityCondition.Fair,
        maintenanceNotes: 'Window latch is loose on bed 3 window.',
        beds: generateBeds('room3', 7),
    }
];

const MOCK_WALK_IN_GUESTS_DATA: WalkInGuest[] = [
    { id: 'walkin1', guestName: 'Alex Ray', roomId: 'bungalow1', checkInDate: '2024-07-28', numberOfNights: 2, pricePerNight: 500, amountPaid: 1000, paymentMethod: 'Cash', nationality: 'USA', status: PaymentStatus.Paid },
    { id: 'walkin2', guestName: 'Mia Wong', roomId: 'room2', bedNumber: 2, checkInDate: '2024-07-29', numberOfNights: 3, pricePerNight: 250, amountPaid: 500, paymentMethod: 'Credit Card', nationality: 'Canada', status: PaymentStatus['Deposit Paid'] },
];

const MOCK_ACCOMMODATION_BOOKINGS_DATA: AccommodationBooking[] = [
    { id: 'accbook1', guestName: 'Leo Messi', platform: 'Booking.com', roomId: 'bungalow2', checkInDate: '2024-07-30', numberOfNights: 4, totalPrice: 2200, amountPaid: 220, status: PaymentStatus['Deposit Paid'] },
    { id: 'accbook2', guestName: 'Cristiano Ronaldo', platform: 'Hostelworld', roomId: 'room3', bedNumber: 1, checkInDate: '2024-08-01', numberOfNights: 5, totalPrice: 1500, amountPaid: 1500, status: PaymentStatus.Paid },
    { id: 'accbook3', guestName: 'Neymar Jr', platform: 'Agoda', roomId: 'bungalow4', checkInDate: '2024-08-02', numberOfNights: 2, totalPrice: 1100, amountPaid: 110, status: PaymentStatus['Deposit Paid'] },
];


// Pre-occupy some beds as requested for demonstration
// Bungalow statuses are set during generation. Now set for dorms.
// Dorm A is now at index 14
MOCK_ROOMS_DATA[14].beds[0].status = BedStatus['Needs Cleaning'];
// Dorm B is now at index 15
MOCK_ROOMS_DATA[15].beds[6].status = BedStatus['Needs Cleaning'];
// End Mock Data

type View = 'rooms' | 'staff' | 'utilities' | 'activities' | 'booking' | 'assets';

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<View>('activities');

  // Master Admin Password state (defaults to 'admin888', configurable by Admin)
  const [adminMasterPassword, setAdminMasterPassword] = useState<string>(() => {
    return 'admin888';
  });

  // The server validates credentials and stores the signed session in an HttpOnly cookie.
  const [currentSession, setCurrentSession] = useState<AuthSession | null>(null);
  const [isSessionLoading, setIsSessionLoading] = useState(true);

  // Role derived directly from active session
  const currentUserRole: Role = currentSession?.role || Role.Staff;

  useEffect(() => {
    localStorage.removeItem('hideaway_auth_session');
    localStorage.removeItem('hideaway_logged_out');
    let active = true;
    restoreBackendSession().then(session => {
      if (active && session) {
        setDemoMode(false);
        setCurrentSession(session as AuthSession);
      }
    }).finally(() => {
      if (active) setIsSessionLoading(false);
    });
    return () => { active = false; };
  }, []);

  const [staff, setStaff] = useState<Staff[]>(() => {
    try {
      const saved = localStorage.getItem('hideaway_staff_data');
      const parsed = saved ? JSON.parse(saved) : null;
      if (Array.isArray(parsed)) return parsed;
    } catch (error) {
      console.warn('Could not read locally cached staff records:', error);
    }
    return MOCK_STAFF_DATA;
  });

  // Modal state for Admin Master Password Control
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [changePasswordError, setChangePasswordError] = useState('');
  const [changePasswordSuccess, setChangePasswordSuccess] = useState('');
  const [showModalPasswords, setShowModalPasswords] = useState(false);

  // Login form state
  const [loginMode, setLoginMode] = useState<'admin' | 'staff'>('admin');
  const [adminInputPassword, setAdminInputPassword] = useState('');
  const [staffInputUser, setStaffInputUser] = useState('');
  const [staffInputPassword, setStaffInputPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  const handleLogout = async () => {
    if (currentSession?.isDemo) {
      setDemoMode(false);
      window.location.reload();
      return;
    }
    try { await logoutBackendSession(); } catch (error) { console.warn('Logout request failed:', error); }
    setDemoMode(false);
    setCurrentSession(null);
    setAdminInputPassword('');
    setStaffInputUser('');
    setStaffInputPassword('');
    setLoginError('');
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      const result = await authenticateAdmin(adminInputPassword);
      setDemoMode(false);
      setCurrentSession(result.session as AuthSession);
      setAdminInputPassword('');
    } catch (error: any) {
      setLoginError(error?.message || 'Invalid Master Admin Password. Please try again.');
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      const result = await authenticateStaff(staffInputUser, staffInputPassword);
      setDemoMode(false);
      setCurrentSession(result.session as AuthSession);
      setStaffInputUser('');
      setStaffInputPassword('');
    } catch (error: any) {
      setLoginError(error?.message || 'Invalid staff login ID or password.');
    }
  };

  const handleDemoAdminLogin = () => {
    setLoginError('');
    setDemoMode(true);
    setCurrentSession({
      role: Role.Admin,
      username: 'demo-admin',
      staffName: 'Demo Administrator',
      isMasterAdmin: false,
      isDemo: true,
    });
  };

  const handleChangeMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangePasswordError('');
    setChangePasswordSuccess('');

    if (currentPasswordInput !== adminMasterPassword) {
      setChangePasswordError('Current Master Password does not match.');
      return;
    }
    if (newPasswordInput.length < 4) {
      setChangePasswordError('New password must be at least 4 characters long.');
      return;
    }
    if (newPasswordInput !== confirmPasswordInput) {
      setChangePasswordError('New passwords do not match.');
      return;
    }

    const saved = await syncEntityToSupabase('system_config', {
      key: 'admin_master_password',
      value: JSON.stringify(newPasswordInput),
    });
    if (!saved) {
      setChangePasswordError('Could not save the new password to Supabase. Please retry after checking the database connection.');
      return;
    }
    setAdminMasterPassword(newPasswordInput);
    setChangePasswordSuccess('Master Admin Password successfully updated and synced to Supabase!');
    setTimeout(() => {
      setIsChangePasswordModalOpen(false);
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setConfirmPasswordInput('');
      setChangePasswordSuccess('');
      setChangePasswordError('');
    }, 1200);
  };
  const [shifts, setShifts] = useState<Shift[]>(MOCK_SHIFTS_DATA);
  const [tasks, setTasks] = useState<Task[]>(MOCK_TASKS_DATA);
  const [utilityRecords, setUtilityRecords] = useState<UtilityRecord[]>(MOCK_UTILITIES_DATA);
  const [utilityCategories, setUtilityCategories] = useState<string[]>(MOCK_UTILITY_CATEGORIES);
  const [rooms, setRooms] = useState<Room[]>(MOCK_ROOMS_DATA);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [absences, setAbsences] = useState<Absence[]>(MOCK_ABSENCES_DATA);
  const [salaryAdvances, setSalaryAdvances] = useState<SalaryAdvance[]>(MOCK_SALARY_ADVANCES_DATA);
  const [bonuses, setBonuses] = useState<Bonus[]>(MOCK_BONUSES_DATA);
  const [activities, setActivities] = useState<Activity[]>(MOCK_ACTIVITIES_DATA);
  const [speedBoatTrips, setSpeedBoatTrips] = useState<SpeedBoatTrip[]>(MOCK_SPEEDBOAT_DATA);
  const [taxiBoatOptions, setTaxiBoatOptions] = useState<TaxiBoatOption[]>(MOCK_TAXI_BOAT_OPTIONS);
  const [extras, setExtras] = useState<Extra[]>(MOCK_EXTRAS_DATA);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [externalSales, setExternalSales] = useState<ExternalSale[]>(MOCK_EXTERNAL_SALES_DATA);
  const [platformPayments, setPlatformPayments] = useState<PlatformPayment[]>(MOCK_PLATFORM_PAYMENTS_DATA);
  const [walkInGuests, setWalkInGuests] = useState<WalkInGuest[]>(MOCK_WALK_IN_GUESTS_DATA);
  const [accommodationBookings, setAccommodationBookings] = useState<AccommodationBooking[]>(MOCK_ACCOMMODATION_BOOKINGS_DATA);
  const [paymentTypes, setPaymentTypes] = useState<PaymentType[]>(MOCK_PAYMENT_TYPES);

  // Supabase Auto-hydration (reads Vercel env vars in background)
  const [supabaseConfig, setSupabaseConfig] = useState(getSupabaseConfig());
  const [isSupabaseLoading, setIsSupabaseLoading] = useState(false);
  const [supabaseLoadError, setSupabaseLoadError] = useState<string | null>(null);
  const [supabaseSyncError, setSupabaseSyncError] = useState<string | null>(null);

  useEffect(() => {
    const handleSyncError = (event: Event) => {
      setSupabaseSyncError((event as CustomEvent<string>).detail);
    };
    window.addEventListener('supabase-sync-error', handleSyncError);
    return () => window.removeEventListener('supabase-sync-error', handleSyncError);
  }, []);

  const refreshFromSupabase = async () => {
    if (currentSession?.isDemo) return;
    const conf = getSupabaseConfig();
    setSupabaseConfig(conf);
    if (!conf.isConfigured) {
      setIsSupabaseLoading(false);
      return;
    }

    setIsSupabaseLoading(true);
    setSupabaseLoadError(null);
    try {
      const data = await fetchAllFromSupabase();
      if (data) {
        const databaseStaff = data.staff || [];
        let legacyStaff: Staff[] = [];
        if (currentSession?.role === Role.Admin) {
          try {
            const saved = localStorage.getItem('hideaway_staff_data');
            const parsed = saved ? JSON.parse(saved) : null;
            if (Array.isArray(parsed)) legacyStaff = parsed;
          } catch (error) {
            console.warn('Could not read locally cached staff records:', error);
          }

          let migrationSucceeded = true;
          for (const member of legacyStaff) {
            const employeeId = member.employeeId || member.id;
            const savedToDatabase = await syncEntityToSupabase('staff_members', {
              id: member.id,
              name: member.name,
              role: member.role,
              salary: member.salary || 0,
              contact: member.contact || null,
              employee_id: employeeId,
              login_id: member.loginId || employeeId.toLowerCase(),
              password: member.password || 'staff123',
            });
            if (!savedToDatabase) {
              migrationSucceeded = false;
              break;
            }
          }
          if (migrationSucceeded && legacyStaff.length) localStorage.removeItem('hideaway_staff_data');
          const mergedStaff = new Map(databaseStaff.map(member => [member.id, member]));
          for (const member of legacyStaff) mergedStaff.set(member.id, member);
          if (mergedStaff.size) setStaff([...mergedStaff.values()]);
        } else if (databaseStaff.length) {
          setStaff(databaseStaff);
        }

        // Keep the app's built-in starting options when a table has not been
        // seeded yet. A non-empty Supabase table remains the source of truth.
        if (data.shifts?.length) setShifts(data.shifts);
        if (data.tasks?.length) setTasks(data.tasks);
        if (data.absences?.length) setAbsences(data.absences);
        if (data.salaryAdvances?.length) setSalaryAdvances(data.salaryAdvances);
        if (data.bonuses?.length) setBonuses(data.bonuses);
        if (data.rooms?.length) setRooms(data.rooms);
        if (data.assets?.length) setAssets(data.assets);
        if (data.walkInGuests?.length) setWalkInGuests(data.walkInGuests);
        if (data.accommodationBookings?.length) setAccommodationBookings(data.accommodationBookings);
        if (data.activities?.length) setActivities(data.activities);
        if (data.speedBoatTrips?.length) setSpeedBoatTrips(data.speedBoatTrips);
        if (data.taxiBoatOptions?.length) setTaxiBoatOptions(data.taxiBoatOptions);
        if (data.extras?.length) setExtras(data.extras);
        if (data.bookings?.length) setBookings(data.bookings);
        if (data.utilityRecords?.length) setUtilityRecords(data.utilityRecords);
        if (data.externalSales?.length) setExternalSales(data.externalSales);
        if (data.platformPayments?.length) setPlatformPayments(data.platformPayments);
        if (data.utilityCategories?.length) setUtilityCategories(data.utilityCategories);
        if (data.paymentTypes?.length) setPaymentTypes(data.paymentTypes);
        if (data.adminMasterPassword) setAdminMasterPassword(data.adminMasterPassword);
      }
    } catch (err) {
      console.warn('Initial Supabase fetch error:', err);
      setSupabaseLoadError(err instanceof Error ? err.message : 'Could not load data from Supabase.');
    } finally {
      setIsSupabaseLoading(false);
    }
  };

  useEffect(() => {
    if (!isSessionLoading && currentSession && !currentSession.isDemo) refreshFromSupabase();
  }, [isSessionLoading, currentSession]);

  const allCurrentData: AllHostelData = useMemo(() => ({
    staff,
    shifts,
    tasks,
    absences,
    salaryAdvances,
    bonuses,
    rooms,
    assets,
    walkInGuests,
    accommodationBookings,
    activities,
    speedBoatTrips,
    taxiBoatOptions,
    extras,
    bookings,
    utilityRecords,
    utilityCategories,
    paymentTypes,
    externalSales,
    platformPayments,
    adminMasterPassword,
  }), [
    staff, shifts, tasks, absences, salaryAdvances, bonuses, rooms, assets,
    walkInGuests, accommodationBookings, activities, speedBoatTrips,
    taxiBoatOptions, extras, bookings, utilityRecords, externalSales,
    platformPayments, utilityCategories, paymentTypes, adminMasterPassword,
  ]);

  // Helper for ID generation
  const generateId = () => `id_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  const syncBookingToSupabase = (b: Booking) => {
    syncEntityToSupabase('activity_bookings', {
      id: b.id,
      item_id: b.itemId,
      item_type: b.itemType,
      item_name: b.itemName,
      staff_id: b.staffId && b.staffId.trim() ? b.staffId : null,
      booking_date: b.bookingDate,
      customer_price: b.customerPrice,
      number_of_people: b.numberOfPeople,
      discount: b.discount || 0,
      extras: b.extras || null,
      extras_total: b.extrasTotal || 0,
      payment_method: b.paymentMethod,
      receipt_image: b.receiptImage || null,
      fuel_cost: b.fuelCost || 0,
      captain_cost: b.captainCost || 0,
      item_cost: b.itemCost || 0,
      employee_commission: b.employeeCommission || 0,
      hostel_commission: b.hostelCommission || 0,
    });
  };

  // Booking Handler for Activity
  const handleBookActivity = (activityId: string, staffId: string, numberOfPeople: number, discount: number, extras: Omit<Extra, 'id' | 'commission'>[], paymentMethod: string, bookingDate: string, receiptImage?: string, fuelCost?: number, captainCost?: number, employeeCommission?: number) => {
    const activity = activities.find(a => a.id === activityId);
    if (!activity) {
        console.error("Activity not found!");
        return;
    }

    const extrasTotal = extras.reduce((sum, extra) => sum + extra.price, 0);
    const totalEmployeeCommission = (employeeCommission || 0) * numberOfPeople;
    
    let itemCost: number | undefined = undefined;
    if (activity.type === 'Internal') {
        const internalCost = (fuelCost || 0) + (captainCost || 0);
        if (internalCost > 0) itemCost = internalCost;
    } else { // External
        const externalCost = (activity.companyCost || 0) * numberOfPeople;
        if (externalCost > 0) itemCost = externalCost;
    }

    const newBooking: Booking = {
        id: generateId(),
        itemId: activityId,
        itemType: 'activity',
        itemName: activity.name,
        staffId,
        bookingDate: bookingDate,
        customerPrice: activity.price * numberOfPeople,
        numberOfPeople,
        discount,
        extras,
        extrasTotal,
        paymentMethod,
        receiptImage,
        fuelCost,
        captainCost,
        itemCost: itemCost,
        employeeCommission: totalEmployeeCommission,
    };

    setBookings(prev => [...prev, newBooking]);
    syncBookingToSupabase(newBooking);
    
    const staffMember = staff.find(s => s.id === staffId);
    const basePrice = activity.price * numberOfPeople;
    const finalPrice = basePrice + extrasTotal - (discount || 0);
    
    let costBreakdown = '';
    if (activity.type === 'Internal') {
        costBreakdown = `\nFuel Cost: ${fuelCost || 0} THB\nCaptain Cost: ${captainCost || 0} THB`;
    } else {
        costBreakdown = `\nCompany Cost: ${itemCost || 0} THB`;
    }

    alert(`Booking confirmed for ${activity.name} by ${staffMember?.name}!\n\nBooking Date: ${bookingDate}\n${numberOfPeople} person(s) x ${activity.price} THB = ${basePrice} THB\nExtras: ${extrasTotal} THB\nDiscount: ${discount || 0} THB\nFinal Price: ${finalPrice} THB\nPayment Method: ${paymentMethod}${costBreakdown}\nEmployee Commission: ${totalEmployeeCommission || 0} THB`);
  };
  
  // Booking Handler for Speed Boat
  const handleBookSpeedBoatTrip = (tripId: string, staffId: string, numberOfPeople: number, paymentMethod: string, bookingDate: string, receiptImage?: string, employeeCommission?: number) => {
    const trip = speedBoatTrips.find(t => t.id === tripId);
    if (!trip) {
        console.error("Speed boat trip not found!");
        return;
    }

    const totalEmployeeCommission = (employeeCommission || 0) * numberOfPeople;
    
    const newBooking: Booking = {
        id: generateId(),
        itemId: tripId,
        itemType: 'speedboat',
        itemName: `${trip.route} (${trip.company})`,
        staffId,
        bookingDate: bookingDate,
        customerPrice: trip.price * numberOfPeople,
        numberOfPeople,
        paymentMethod,
        receiptImage,
        itemCost: trip.cost * numberOfPeople,
        employeeCommission: totalEmployeeCommission,
    };

    setBookings(prev => [...prev, newBooking]);
    syncBookingToSupabase(newBooking);
    
    const staffMember = staff.find(s => s.id === staffId);
    const finalPrice = trip.price * numberOfPeople;
    alert(`Booking confirmed for ${trip.route} by ${staffMember?.name}!\n\nBooking Date: ${bookingDate}\n${numberOfPeople} person(s) x ${trip.price} THB = ${finalPrice} THB\nPayment Method: ${paymentMethod}\n\nEmployee Commission: ${totalEmployeeCommission || 0} THB`);
  };

  // Booking Handler for Private Tour
    const handleBookPrivateTour = (tourType: 'Half Day' | 'Full Day', price: number, numberOfPeople: number, staffId: string, paymentMethod: string, bookingDate: string, receiptImage?: string, fuelCost?: number, captainCost?: number, employeeCommission?: number, hostelCommission?: number) => {
        const newBooking: Booking = {
            id: generateId(),
            itemId: 'private_tour',
            itemType: 'private_tour',
            itemName: `Private Tour - ${tourType}`,
            staffId,
            bookingDate: bookingDate,
            customerPrice: price,
            numberOfPeople,
            paymentMethod,
            receiptImage,
            fuelCost,
            captainCost,
            itemCost: (fuelCost || 0) + (captainCost || 0),
            employeeCommission,
            hostelCommission,
        };

        setBookings(prev => [...prev, newBooking]);
        syncBookingToSupabase(newBooking);
        
        const staffMember = staff.find(s => s.id === staffId);
        alert(`Private Tour booking confirmed by ${staffMember?.name}!\n\nBooking Date: ${bookingDate}\nType: ${tourType}\nFor: ${numberOfPeople} person(s)\nPrice: ${price} THB\nPayment Method: ${paymentMethod}\n\nFuel Cost: ${fuelCost || 0} THB\nCaptain Cost: ${captainCost || 0} THB\nHostel Commission: ${hostelCommission || 0} THB\nEmployee Commission: ${employeeCommission || 0} THB`);
    };

    // Booking Handler for Standalone Extra
    const handleBookStandaloneExtra = (extra: Extra, staffId: string, paymentMethod: string, bookingDate: string, receiptImage?: string, quantity: number = 1, employeeCommission?: number) => {
        const finalPrice = extra.price * quantity;
        
        let itemName = extra.name;
        if (extra.id === 'paddle_hour' && quantity > 1) {
            itemName = `${extra.name} (${quantity} hours)`;
        } else if (extra.id === 'paddle_day' && quantity > 1) {
            itemName = `${extra.name} (${quantity} days)`;
        } else if (quantity > 1) {
            itemName = `${extra.name} (x${quantity})`;
        }

        const totalEmployeeCommission = employeeCommission ? employeeCommission * quantity : undefined;

        const newBooking: Booking = {
            id: generateId(),
            itemId: extra.id,
            itemType: 'extra',
            itemName: itemName,
            staffId,
            bookingDate: bookingDate,
            customerPrice: finalPrice,
            numberOfPeople: quantity, // Using this field to store quantity/hours
            paymentMethod,
            receiptImage,
            employeeCommission: totalEmployeeCommission,
        };
        setBookings(prev => [...prev, newBooking]);
        syncBookingToSupabase(newBooking);
        const staffMember = staff.find(s => s.id === staffId);
        
        let alertMessage = `Sold ${itemName} for ${finalPrice} THB by ${staffMember?.name} on ${bookingDate}.`;
        if (totalEmployeeCommission) {
            alertMessage += `\nEmployee Commission: ${totalEmployeeCommission} THB`;
        }
        alert(alertMessage);
    };

    // Booking Handler for Taxi Boat
    const handleBookTaxiBoat = (taxiOptionId: string, staffId: string, numberOfPeople: number, paymentMethod: string, bookingDate: string, receiptImage?: string, employeeCommission?: number) => {
        const taxiOption = taxiBoatOptions.find(t => t.id === taxiOptionId);
        if (!taxiOption) return;

        const totalEmployeeCommission = (employeeCommission || 0) * numberOfPeople;

        const newBooking: Booking = {
            id: generateId(),
            itemId: taxiOption.id,
            itemType: 'taxi_boat',
            itemName: `Taxi Boat - ${taxiOption.name}`,
            staffId,
            bookingDate: bookingDate,
            customerPrice: taxiOption.price * numberOfPeople,
            numberOfPeople,
            paymentMethod,
            receiptImage,
            employeeCommission: totalEmployeeCommission,
        };
        setBookings(prev => [...prev, newBooking]);
        syncBookingToSupabase(newBooking);
        const staffMember = staff.find(s => s.id === staffId);
        alert(`Taxi Boat (${taxiOption.name}) booked for ${numberOfPeople} person(s) at ${taxiOption.price * numberOfPeople} THB by ${staffMember?.name} on ${bookingDate}.\nEmployee Commission: ${totalEmployeeCommission || 0} THB`);
    };

    // CRUD Handlers for Bookings
    const handleUpdateBooking = (updatedBooking: Booking) => {
        setBookings(bookings.map(b => b.id === updatedBooking.id ? updatedBooking : b));
        syncBookingToSupabase(updatedBooking);
    };

    const handleDeleteBooking = (bookingId: string) => {
        setBookings(bookings.filter(b => b.id !== bookingId));
        deleteEntityFromSupabase('activity_bookings', bookingId);
    };


  // CRUD Handlers for Staff
  const handleAddStaff = (newStaff: Omit<Staff, 'id'>) => {
    const created: Staff = { ...newStaff, id: generateId() };
    setStaff(prev => [...prev, created]);
    syncEntityToSupabase('staff_members', {
      id: created.id,
      name: created.name,
      role: created.role,
      salary: created.salary,
      contact: created.contact || '',
      employee_id: created.employeeId,
      login_id: created.loginId || created.employeeId.toLowerCase(),
      password: created.password || 'staff123',
    });
  };

  const handleUpdateStaff = (updatedStaff: Staff) => {
    setStaff(prev => prev.map(s => s.id === updatedStaff.id ? updatedStaff : s));
    syncEntityToSupabase('staff_members', {
      id: updatedStaff.id,
      name: updatedStaff.name,
      role: updatedStaff.role,
      salary: updatedStaff.salary,
      contact: updatedStaff.contact || '',
      employee_id: updatedStaff.employeeId,
      login_id: updatedStaff.loginId || updatedStaff.employeeId.toLowerCase(),
      password: updatedStaff.password || 'staff123',
    });
  };

  const handleDeleteStaff = (staffId: string) => {
    setStaff(prev => prev.filter(s => s.id !== staffId));
    deleteEntityFromSupabase('staff_members', staffId);
  };

  // CRUD Handlers for Tasks
  const handleAddTask = (newTask: Omit<Task, 'id'>) => {
    const created: Task = { ...newTask, id: generateId() };
    setTasks(prev => [...prev, created]);
    syncEntityToSupabase('staff_tasks', {
      id: created.id,
      description: created.description,
      assigned_to: created.assignedTo || null,
      due_date: created.dueDate,
      status: created.status,
    });
  };

  const handleUpdateTask = (updatedTask: Task) => {
    setTasks(prev => prev.map(t => t.id === updatedTask.id ? updatedTask : t));
    syncEntityToSupabase('staff_tasks', {
      id: updatedTask.id,
      description: updatedTask.description,
      assigned_to: updatedTask.assignedTo || null,
      due_date: updatedTask.dueDate,
      status: updatedTask.status,
    });
  };

  const handleDeleteTask = (taskId: string) => {
    setTasks(prev => prev.filter(t => t.id !== taskId));
    deleteEntityFromSupabase('staff_tasks', taskId);
  };

  // CRUD Handlers for Utilities
  const handleAddUtilityRecord = (newRecord: Omit<UtilityRecord, 'id'>) => {
    const created: UtilityRecord = { ...newRecord, id: generateId() };
    setUtilityRecords(prev => [...prev, created]);
    syncEntityToSupabase('utility_records', {
      id: created.id,
      utility_type: created.utilityType,
      date: created.date,
      cost: created.cost,
      bill_image: created.billImage || '',
    });
  };

  const handleUpdateUtilityRecord = (updatedRecord: UtilityRecord) => {
    setUtilityRecords(prev => prev.map(u => u.id === updatedRecord.id ? updatedRecord : u));
    syncEntityToSupabase('utility_records', {
      id: updatedRecord.id,
      utility_type: updatedRecord.utilityType,
      date: updatedRecord.date,
      cost: updatedRecord.cost,
      bill_image: updatedRecord.billImage || '',
    });
  };

  const handleDeleteUtilityRecord = (recordId: string) => {
    setUtilityRecords(prev => prev.filter(u => u.id !== recordId));
    deleteEntityFromSupabase('utility_records', recordId);
  };
  
  // CRUD Handlers for Utility Categories
  const handleAddUtilityCategory = (newCategory: string) => {
    if (newCategory && !utilityCategories.map(c => c.toLowerCase()).includes(newCategory.toLowerCase())) {
        setUtilityCategories(prev => [...prev, newCategory].sort());
        syncEntityToSupabase('utility_categories', { name: newCategory });
    }
  };

  const handleDeleteUtilityCategory = (categoryToDelete: string) => {
      setUtilityCategories(prev => prev.filter(c => c !== categoryToDelete));
      deleteEntityFromSupabase('utility_categories', categoryToDelete, 'name');
  };

  // CRUD Handlers for Rooms
  const handleAddRoom = (newRoom: Omit<Room, 'id'>) => {
    const created: Room = { ...newRoom, id: generateId() };
    setRooms(prev => [...prev, created]);
    syncEntityToSupabase('rooms', {
      id: created.id,
      name: created.name,
      condition: created.condition,
      maintenance_notes: created.maintenanceNotes || '',
      beds: created.beds || [],
    });
  };

  const handleUpdateRoom = (updatedRoom: Room) => {
    setRooms(prev => prev.map(r => r.id === updatedRoom.id ? updatedRoom : r));
    syncEntityToSupabase('rooms', {
      id: updatedRoom.id,
      name: updatedRoom.name,
      condition: updatedRoom.condition,
      maintenance_notes: updatedRoom.maintenanceNotes || '',
      beds: updatedRoom.beds || [],
    });
  };

  const handleDeleteRoom = (roomId: string) => {
    setRooms(prev => prev.filter(r => r.id !== roomId));
    deleteEntityFromSupabase('rooms', roomId);
  };

  const handleAddAsset = (newAsset: Omit<Asset, 'id'>) => {
    const created: Asset = { ...newAsset, id: generateId() };
    setAssets(prev => [...prev, created]);
    syncEntityToSupabase('assets', {
      id: created.id,
      name: created.name,
      type: created.type,
      location: created.location,
      purchase_date: created.purchaseDate,
      warranty: created.warranty || null,
      supplier: created.supplier,
      condition: created.condition,
    });
  };

  const handleUpdateAsset = (updatedAsset: Asset) => {
    setAssets(prev => prev.map(asset => asset.id === updatedAsset.id ? updatedAsset : asset));
    syncEntityToSupabase('assets', {
      id: updatedAsset.id,
      name: updatedAsset.name,
      type: updatedAsset.type,
      location: updatedAsset.location,
      purchase_date: updatedAsset.purchaseDate,
      warranty: updatedAsset.warranty || null,
      supplier: updatedAsset.supplier,
      condition: updatedAsset.condition,
    });
  };

  const handleDeleteAsset = (assetId: string) => {
    setAssets(prev => prev.filter(asset => asset.id !== assetId));
    deleteEntityFromSupabase('assets', assetId);
  };
  
  // CRUD Handlers for Absences
  const handleAddAbsence = (newAbsence: Omit<Absence, 'id'>) => {
    const created: Absence = { ...newAbsence, id: generateId() };
    setAbsences(prev => [...prev, created]);
    syncEntityToSupabase('staff_absences', {
      id: created.id,
      staff_id: created.staffId,
      date: created.date,
      reason: created.reason || '',
    });
  };

  const handleUpdateAbsence = (updatedAbsence: Absence) => {
    setAbsences(prev => prev.map(a => a.id === updatedAbsence.id ? updatedAbsence : a));
    syncEntityToSupabase('staff_absences', {
      id: updatedAbsence.id,
      staff_id: updatedAbsence.staffId,
      date: updatedAbsence.date,
      reason: updatedAbsence.reason || '',
    });
  };

  const handleDeleteAbsence = (absenceId: string) => {
    setAbsences(prev => prev.filter(a => a.id !== absenceId));
    deleteEntityFromSupabase('staff_absences', absenceId);
  };

  // CRUD Handlers for Salary Advances
  const handleAddSalaryAdvance = (newAdvance: Omit<SalaryAdvance, 'id'>) => {
    const created: SalaryAdvance = { ...newAdvance, id: generateId() };
    setSalaryAdvances(prev => [...prev, created]);
    syncEntityToSupabase('staff_advances', {
      id: created.id,
      staff_id: created.staffId,
      date: created.date,
      amount: created.amount,
      reason: created.reason || '',
    });
  };

  const handleUpdateSalaryAdvance = (updatedAdvance: SalaryAdvance) => {
    setSalaryAdvances(prev => prev.map(a => a.id === updatedAdvance.id ? updatedAdvance : a));
    syncEntityToSupabase('staff_advances', {
      id: updatedAdvance.id,
      staff_id: updatedAdvance.staffId,
      date: updatedAdvance.date,
      amount: updatedAdvance.amount,
      reason: updatedAdvance.reason || '',
    });
  };

  const handleDeleteSalaryAdvance = (advanceId: string) => {
    setSalaryAdvances(prev => prev.filter(a => a.id !== advanceId));
    deleteEntityFromSupabase('staff_advances', advanceId);
  };

  // CRUD Handlers for Staff Bonuses
  const handleAddBonus = (newBonus: Omit<Bonus, 'id'>) => {
    const created: Bonus = { ...newBonus, id: generateId() };
    setBonuses(prev => [...prev, created]);
    syncEntityToSupabase('staff_bonuses', {
      id: created.id,
      staff_id: created.staffId,
      date: created.date,
      amount: created.amount,
      reason: created.reason || '',
    });
  };

  const handleUpdateBonus = (updatedBonus: Bonus) => {
    setBonuses(prev => prev.map(b => b.id === updatedBonus.id ? updatedBonus : b));
    syncEntityToSupabase('staff_bonuses', {
      id: updatedBonus.id,
      staff_id: updatedBonus.staffId,
      date: updatedBonus.date,
      amount: updatedBonus.amount,
      reason: updatedBonus.reason || '',
    });
  };

  const handleDeleteBonus = (bonusId: string) => {
    setBonuses(prev => prev.filter(b => b.id !== bonusId));
    deleteEntityFromSupabase('staff_bonuses', bonusId);
  };
  
  // CRUD Handlers for External Sales
  const handleAddExternalSale = (newSale: Omit<ExternalSale, 'id'>) => {
    const created: ExternalSale = { ...newSale, id: generateId() };
    setExternalSales(prev => [...prev, created]);
    syncEntityToSupabase('external_sales', {
      id: created.id,
      date: created.date,
      amount: created.amount,
      description: created.description || '',
    });
  };

  const handleUpdateExternalSale = (updatedSale: ExternalSale) => {
    setExternalSales(prev => prev.map(s => s.id === updatedSale.id ? updatedSale : s));
    syncEntityToSupabase('external_sales', {
      id: updatedSale.id,
      date: updatedSale.date,
      amount: updatedSale.amount,
      description: updatedSale.description || '',
    });
  };

  const handleDeleteExternalSale = (saleId: string) => {
    setExternalSales(prev => prev.filter(s => s.id !== saleId));
    deleteEntityFromSupabase('external_sales', saleId);
  };
  
  // CRUD Handlers for Platform Payments
  const handleAddPlatformPayment = (newPayment: Omit<PlatformPayment, 'id'>) => {
    const created: PlatformPayment = { ...newPayment, id: generateId() };
    setPlatformPayments(prev => [...prev, created]);
    syncEntityToSupabase('platform_payments', {
      id: created.id,
      date: created.date,
      platform: created.platform,
      amount: created.amount,
      booking_reference: created.bookingReference || '',
    });
  };

  const handleUpdatePlatformPayment = (updatedPayment: PlatformPayment) => {
    setPlatformPayments(prev => prev.map(p => p.id === updatedPayment.id ? updatedPayment : p));
    syncEntityToSupabase('platform_payments', {
      id: updatedPayment.id,
      date: updatedPayment.date,
      platform: updatedPayment.platform,
      amount: updatedPayment.amount,
      booking_reference: updatedPayment.bookingReference || '',
    });
  };

  const handleDeletePlatformPayment = (paymentId: string) => {
    setPlatformPayments(prev => prev.filter(p => p.id !== paymentId));
    deleteEntityFromSupabase('platform_payments', paymentId);
  };

  // CRUD Handlers for Walk-in Guests
  const handleAddWalkInGuest = (newGuest: Omit<WalkInGuest, 'id'>) => {
    const created: WalkInGuest = { ...newGuest, id: generateId() };
    setWalkInGuests(prev => [...prev, created]);
    syncEntityToSupabase('walk_in_guests', {
      id: created.id,
      guest_name: created.guestName,
      room_id: created.roomId || null,
      bed_number: created.bedNumber || null,
      check_in_date: created.checkInDate,
      number_of_nights: created.numberOfNights,
      price_per_night: created.pricePerNight,
      amount_paid: created.amountPaid,
      payment_method: created.paymentMethod,
      nationality: created.nationality || '',
      id_number: created.idNumber || '',
      notes: created.notes || '',
      status: created.status,
    });
  };

  const handleUpdateWalkInGuest = (updatedGuest: WalkInGuest) => {
    setWalkInGuests(prev => prev.map(g => g.id === updatedGuest.id ? updatedGuest : g));
    syncEntityToSupabase('walk_in_guests', {
      id: updatedGuest.id,
      guest_name: updatedGuest.guestName,
      room_id: updatedGuest.roomId || null,
      bed_number: updatedGuest.bedNumber || null,
      check_in_date: updatedGuest.checkInDate,
      number_of_nights: updatedGuest.numberOfNights,
      price_per_night: updatedGuest.pricePerNight,
      amount_paid: updatedGuest.amountPaid,
      payment_method: updatedGuest.paymentMethod,
      nationality: updatedGuest.nationality || '',
      id_number: updatedGuest.idNumber || '',
      notes: updatedGuest.notes || '',
      status: updatedGuest.status,
    });
  };

  const handleDeleteWalkInGuest = (guestId: string) => {
    setWalkInGuests(prev => prev.filter(g => g.id !== guestId));
    deleteEntityFromSupabase('walk_in_guests', guestId);
  };
  
  // CRUD Handlers for Accommodation Bookings
  const handleAddAccommodationBooking = (newBooking: Omit<AccommodationBooking, 'id'>) => {
    const created: AccommodationBooking = { ...newBooking, id: generateId() };
    setAccommodationBookings(prev => [...prev, created]);
    syncEntityToSupabase('accommodation_bookings', {
      id: created.id,
      guest_name: created.guestName,
      platform: created.platform,
      room_id: created.roomId || null,
      bed_number: created.bedNumber || null,
      check_in_date: created.checkInDate,
      number_of_nights: created.numberOfNights,
      total_price: created.totalPrice,
      amount_paid: created.amountPaid,
      status: created.status,
    });
  };

  const handleUpdateAccommodationBooking = (updatedBooking: AccommodationBooking) => {
    setAccommodationBookings(prev => prev.map(b => b.id === updatedBooking.id ? updatedBooking : b));
    syncEntityToSupabase('accommodation_bookings', {
      id: updatedBooking.id,
      guest_name: updatedBooking.guestName,
      platform: updatedBooking.platform,
      room_id: updatedBooking.roomId || null,
      bed_number: updatedBooking.bedNumber || null,
      check_in_date: updatedBooking.checkInDate,
      number_of_nights: updatedBooking.numberOfNights,
      total_price: updatedBooking.totalPrice,
      amount_paid: updatedBooking.amountPaid,
      status: updatedBooking.status,
    });
  };

  const handleDeleteAccommodationBooking = (bookingId: string) => {
    setAccommodationBookings(prev => prev.filter(b => b.id !== bookingId));
    deleteEntityFromSupabase('accommodation_bookings', bookingId);
  };

  // CRUD Handlers for Speed Boat Trips
  const handleAddSpeedBoatTrip = (newTrip: Omit<SpeedBoatTrip, 'id'>) => {
    const item = { ...newTrip, id: generateId() };
    setSpeedBoatTrips(prev => [...prev, item]);
    syncEntityToSupabase('speedboat_trips', {
      id: item.id,
      route: item.route,
      company: item.company,
      price: item.price,
      cost: item.cost,
      commission: item.commission || 0,
    });
  };
  const handleUpdateSpeedBoatTrip = (updatedTrip: SpeedBoatTrip) => {
    setSpeedBoatTrips(prev => prev.map(t => t.id === updatedTrip.id ? updatedTrip : t));
    syncEntityToSupabase('speedboat_trips', {
      id: updatedTrip.id,
      route: updatedTrip.route,
      company: updatedTrip.company,
      price: updatedTrip.price,
      cost: updatedTrip.cost,
      commission: updatedTrip.commission || 0,
    });
  };
  const handleDeleteSpeedBoatTrip = (tripId: string) => {
    setSpeedBoatTrips(prev => prev.filter(t => t.id !== tripId));
    deleteEntityFromSupabase('speedboat_trips', tripId);
  };

  // CRUD Handlers for Activities
  const handleAddActivity = (newActivity: Omit<Activity, 'id'>) => {
    const item = { ...newActivity, id: generateId() };
    setActivities(prev => [...prev, item]);
    syncEntityToSupabase('activities', {
      id: item.id,
      name: item.name,
      description: item.description || '',
      price: item.price,
      image_url: item.imageUrl || '',
      commission: item.commission || 0,
      type: item.type || 'Internal',
      company_cost: item.companyCost || 0,
    });
  };
  const handleUpdateActivity = (updatedActivity: Activity) => {
    setActivities(prev => prev.map(a => a.id === updatedActivity.id ? updatedActivity : a));
    syncEntityToSupabase('activities', {
      id: updatedActivity.id,
      name: updatedActivity.name,
      description: updatedActivity.description || '',
      price: updatedActivity.price,
      image_url: updatedActivity.imageUrl || '',
      commission: updatedActivity.commission || 0,
      type: updatedActivity.type || 'Internal',
      company_cost: updatedActivity.companyCost || 0,
    });
  };
  const handleDeleteActivity = (activityId: string) => {
    setActivities(prev => prev.filter(a => a.id !== activityId));
    deleteEntityFromSupabase('activities', activityId);
  };

  // CRUD Handlers for Taxi Boat Options
  const handleAddTaxiBoatOption = (newOption: Omit<TaxiBoatOption, 'id'>) => {
    const item = { ...newOption, id: generateId() };
    setTaxiBoatOptions(prev => [...prev, item]);
    syncEntityToSupabase('taxi_boat_options', {
      id: item.id,
      name: item.name,
      price: item.price,
      commission: item.commission || 0,
    });
  };
  const handleUpdateTaxiBoatOption = (updatedOption: TaxiBoatOption) => {
    setTaxiBoatOptions(prev => prev.map(o => o.id === updatedOption.id ? updatedOption : o));
    syncEntityToSupabase('taxi_boat_options', {
      id: updatedOption.id,
      name: updatedOption.name,
      price: updatedOption.price,
      commission: updatedOption.commission || 0,
    });
  };
  const handleDeleteTaxiBoatOption = (optionId: string) => {
    setTaxiBoatOptions(prev => prev.filter(o => o.id !== optionId));
    deleteEntityFromSupabase('taxi_boat_options', optionId);
  };
  
  // CRUD Handlers for Extras
  const handleAddExtra = (newExtra: Omit<Extra, 'id'>) => {
    const item = { ...newExtra, id: generateId() };
    setExtras(prev => [...prev, item]);
    syncEntityToSupabase('extras', {
      id: item.id,
      name: item.name,
      price: item.price,
      commission: item.commission || 0,
    });
  };
  const handleUpdateExtra = (updatedExtra: Extra) => {
    setExtras(prev => prev.map(e => e.id === updatedExtra.id ? updatedExtra : e));
    syncEntityToSupabase('extras', {
      id: updatedExtra.id,
      name: updatedExtra.name,
      price: updatedExtra.price,
      commission: updatedExtra.commission || 0,
    });
  };
  const handleDeleteExtra = (extraId: string) => {
    setExtras(prev => prev.filter(e => e.id !== extraId));
    deleteEntityFromSupabase('extras', extraId);
  };
  
  // CRUD Handlers for Payment Types
  const handleAddPaymentType = (newType: Omit<PaymentType, 'id'>) => {
    const created = { ...newType, id: generateId() };
    setPaymentTypes(prev => [...prev, created]);
    syncEntityToSupabase('payment_types', created);
  };
  const handleUpdatePaymentType = (updatedType: PaymentType) => {
    setPaymentTypes(prev => prev.map(p => p.id === updatedType.id ? updatedType : p));
    syncEntityToSupabase('payment_types', updatedType);
  };
  const handleDeletePaymentType = (typeId: string) => {
    setPaymentTypes(prev => prev.filter(p => p.id !== typeId));
    deleteEntityFromSupabase('payment_types', typeId);
  };

  const TABS: { id: View; label: string }[] = [
    { id: 'rooms', label: 'Rooms & Beds' },
    { id: 'booking', label: 'Booking' },
    { id: 'staff', label: 'Staff & HR' },
    { id: 'utilities', label: 'Utilities' },
    { id: 'activities', label: 'Activities' },
    { id: 'assets', label: 'Asset Inventory' },
  ];
  
  const visibleTabs = useMemo(() => {
    if (currentUserRole === Role.Admin) {
      return TABS;
    }
    return TABS.filter(tab => ['rooms', 'booking', 'activities', 'utilities'].includes(tab.id));
  }, [currentUserRole]);

  useEffect(() => {
      const isCurrentViewVisible = visibleTabs.some(tab => tab.id === currentView);
      if (!isCurrentViewVisible) {
          setCurrentView(visibleTabs[0].id);
      }
  }, [currentUserRole, currentView, visibleTabs]);


  const renderContent = () => {
    switch (currentView) {
      case 'rooms':
        return <RoomManagement rooms={rooms} onAddRoom={handleAddRoom} onUpdateRoom={handleUpdateRoom} onDeleteRoom={handleDeleteRoom} currentUserRole={currentUserRole} />;
      case 'booking':
        return <WalkInManagement 
                    rooms={rooms}
                    walkInGuests={walkInGuests}
                    accommodationBookings={accommodationBookings}
                    paymentTypes={paymentTypes}
                    onAddWalkInGuest={handleAddWalkInGuest}
                    onUpdateWalkInGuest={handleUpdateWalkInGuest}
                    onDeleteWalkInGuest={handleDeleteWalkInGuest}
                    onAddAccommodationBooking={handleAddAccommodationBooking}
                    onUpdateAccommodationBooking={handleUpdateAccommodationBooking}
                    onDeleteAccommodationBooking={handleDeleteAccommodationBooking}
                />;
      case 'staff':
        return currentUserRole === Role.Admin ? (
          <StaffManagement 
            staff={staff} 
            shifts={shifts} 
            tasks={tasks} 
            absences={absences} 
            salaryAdvances={salaryAdvances} 
            bonuses={bonuses}
            bookings={bookings} 
            onAddStaff={handleAddStaff} 
            onUpdateStaff={handleUpdateStaff} 
            onDeleteStaff={handleDeleteStaff} 
            onAddTask={handleAddTask} 
            onUpdateTask={handleUpdateTask} 
            onDeleteTask={handleDeleteTask} 
            onAddAbsence={handleAddAbsence} 
            onUpdateAbsence={handleUpdateAbsence} 
            onDeleteAbsence={handleDeleteAbsence} 
            onAddSalaryAdvance={handleAddSalaryAdvance} 
            onUpdateSalaryAdvance={handleUpdateSalaryAdvance} 
            onDeleteSalaryAdvance={handleDeleteSalaryAdvance}
            onAddBonus={handleAddBonus}
            onUpdateBonus={handleUpdateBonus}
            onDeleteBonus={handleDeleteBonus}
          />
        ) : null;
      case 'utilities':
          return <UtilitiesManagement 
                    records={utilityRecords} 
                    onAddRecord={handleAddUtilityRecord} 
                    onUpdateRecord={handleUpdateUtilityRecord} 
                    onDeleteRecord={handleDeleteUtilityRecord}
                    utilityCategories={utilityCategories}
                    onAddCategory={handleAddUtilityCategory}
                    onDeleteCategory={handleDeleteUtilityCategory}
                    currentUserRole={currentUserRole}
                 />;
      case 'activities':
          return <ActivitiesManagement 
                    activities={activities} 
                    speedBoatTrips={speedBoatTrips} 
                    taxiBoatOptions={taxiBoatOptions}
                    extras={extras}
                    staff={staff} 
                    bookings={bookings} 
                    externalSales={externalSales}
                    platformPayments={platformPayments}
                    utilityRecords={utilityRecords}
                    salaryAdvances={salaryAdvances}
                    bonuses={bonuses}
                    absences={absences}
                    walkInGuests={walkInGuests}
                    accommodationBookings={accommodationBookings}
                    rooms={rooms}
                    paymentTypes={paymentTypes}
                    onBookActivity={handleBookActivity} 
                    onBookSpeedBoat={handleBookSpeedBoatTrip} 
                    onBookPrivateTour={handleBookPrivateTour}
                    onBookStandaloneExtra={handleBookStandaloneExtra}
                    onBookTaxiBoat={handleBookTaxiBoat}
                    onUpdateBooking={handleUpdateBooking}
                    onDeleteBooking={handleDeleteBooking}
                    onAddExternalSale={handleAddExternalSale}
                    onUpdateExternalSale={handleUpdateExternalSale}
                    onDeleteExternalSale={handleDeleteExternalSale}
                    onAddPlatformPayment={handleAddPlatformPayment}
                    onUpdatePlatformPayment={handleUpdatePlatformPayment}
                    onDeletePlatformPayment={handleDeletePlatformPayment}
                    onAddSpeedBoatTrip={handleAddSpeedBoatTrip}
                    onUpdateSpeedBoatTrip={handleUpdateSpeedBoatTrip}
                    onDeleteSpeedBoatTrip={handleDeleteSpeedBoatTrip}
                    onAddActivity={handleAddActivity}
                    onUpdateActivity={handleUpdateActivity}
                    onDeleteActivity={handleDeleteActivity}
                    onAddTaxiBoatOption={handleAddTaxiBoatOption}
                    onUpdateTaxiBoatOption={handleUpdateTaxiBoatOption}
                    onDeleteTaxiBoatOption={handleDeleteTaxiBoatOption}
                    onAddExtra={handleAddExtra}
                    onUpdateExtra={handleUpdateExtra}
                    onDeleteExtra={handleDeleteExtra}
                    onAddPaymentType={handleAddPaymentType}
                    onUpdatePaymentType={handleUpdatePaymentType}
                    onDeletePaymentType={handleDeletePaymentType}
                    currentUserRole={currentUserRole}
                 />;
      case 'assets':
        return currentUserRole === Role.Admin ? (
          <AssetManagement assets={assets} onAddAsset={handleAddAsset} onUpdateAsset={handleUpdateAsset} onDeleteAsset={handleDeleteAsset} />
        ) : null;
      default:
        return null;
    }
  };

  if (isSessionLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <p className="font-semibold text-slate-800">Checking your session…</p>
        </div>
      </div>
    );
  }

  if (currentSession && supabaseConfig.isConfigured && isSupabaseLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="rounded-xl border border-blue-200 bg-white p-6 text-center shadow-sm">
          <p className="font-semibold text-slate-800">Loading hostel data</p>
          <p className="mt-1 text-sm text-slate-500">Connecting to Supabase…</p>
        </div>
      </div>
    );
  }

  if (currentSession && supabaseConfig.isConfigured && supabaseLoadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="max-w-lg rounded-xl border border-red-200 bg-white p-6 shadow-sm">
          <p className="font-semibold text-red-800">Could not load hostel data</p>
          <p className="mt-2 text-sm text-slate-700">{supabaseLoadError}</p>
          <p className="mt-2 text-sm text-slate-500">The app is paused so demo defaults cannot be mistaken for your saved database records.</p>
          <button type="button" onClick={refreshFromSupabase} className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Retry connection</button>
        </div>
      </div>
    );
  }

  // If no user is logged in, display the Secure Login Portal
  if (!currentSession) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 flex flex-col justify-center items-center px-4 py-12">
        {(isSupabaseLoading || supabaseLoadError || supabaseSyncError) && (
          <div className="w-full max-w-md mb-4 space-y-2">
            {isSupabaseLoading && <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">Loading data from Supabase…</div>}
            {supabaseLoadError && <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">Database load failed: {supabaseLoadError}</div>}
            {supabaseSyncError && <button type="button" onClick={() => setSupabaseSyncError(null)} className="w-full rounded-lg bg-amber-50 px-4 py-3 text-left text-sm text-amber-900">{supabaseSyncError} (dismiss)</button>}
          </div>
        )}
        <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-100">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-700 to-indigo-800 px-6 py-8 text-center text-white relative">
            <div className="w-16 h-16 bg-white/10 rounded-2xl mx-auto flex items-center justify-center mb-3 backdrop-blur-sm border border-white/20 shadow-inner">
              <LockClosedIcon className="w-8 h-8 text-blue-200" />
            </div>
            <h1 className="text-2xl font-black tracking-tight">The Hideaway</h1>
            <p className="text-blue-200 text-xs mt-1 font-medium tracking-wide uppercase">Internal Hostel Management System</p>
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-blue-500/30 border border-blue-300/30 text-blue-100 text-[11px] font-medium mt-3">
              <ShieldCheckIcon className="w-3.5 h-3.5" />
              <span>Restricted Access Control</span>
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 text-sm font-semibold">
            <button
              type="button"
              onClick={() => { setLoginMode('admin'); setLoginError(''); }}
              className={`py-3.5 text-center transition-all flex items-center justify-center space-x-2 border-b-2 ${
                loginMode === 'admin'
                  ? 'border-indigo-600 text-indigo-700 bg-white shadow-sm'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100/50'
              }`}
            >
              <KeyIcon className="w-4 h-4" />
              <span>Admin Access</span>
            </button>
            <button
              type="button"
              onClick={() => { setLoginMode('staff'); setLoginError(''); }}
              className={`py-3.5 text-center transition-all flex items-center justify-center space-x-2 border-b-2 ${
                loginMode === 'staff'
                  ? 'border-indigo-600 text-indigo-700 bg-white shadow-sm'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100/50'
              }`}
            >
              <UserCircleIcon className="w-4 h-4" />
              <span>Staff Portal</span>
            </button>
          </div>

          {/* Form Container */}
          <div className="p-6">
            {loginError && (
              <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start space-x-2">
                <span className="font-bold">⚠️</span>
                <span>{loginError}</span>
              </div>
            )}

            {loginMode === 'admin' ? (
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                      Admin Master Password
                    </label>
                  </div>
                  <div className="relative">
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      value={adminInputPassword}
                      onChange={(e) => setAdminInputPassword(e.target.value)}
                      placeholder="Enter Admin Master Password"
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white pr-10 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                    >
                      {showLoginPassword ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Gated access controlled by Admin. Provides full rights over rooms, bookings, staff HR, bonuses & finances.
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold text-sm shadow-md hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 flex items-center justify-center space-x-2"
                >
                  <KeyIcon className="w-4 h-4" />
                  <span>Enter as Admin</span>
                </button>

              </form>
            ) : (
              <form onSubmit={handleStaffLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Staff Login ID or Employee ID
                  </label>
                  <input
                    type="text"
                    value={staffInputUser}
                    onChange={(e) => setStaffInputUser(e.target.value)}
                    placeholder="e.g. jane or EMP1002"
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Staff Password
                  </label>
                  <div className="relative">
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      value={staffInputPassword}
                      onChange={(e) => setStaffInputPassword(e.target.value)}
                      placeholder="Enter assigned password"
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white pr-10 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                    >
                      {showLoginPassword ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Assigned by the Admin in the Staff & HR section. Restricted to operational views.
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold text-sm shadow-md hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 flex items-center justify-center space-x-2"
                >
                  <UserCircleIcon className="w-4 h-4" />
                  <span>Log In to Staff Portal</span>
                </button>

              </form>
            )}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={handleDemoAdminLogin}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Enter as Demo Admin
              </button>
              <p className="mt-2 text-center text-xs text-slate-500">Uses sample data. Changes are not saved.</p>
            </div>
          </div>
        </div>

        <p className="text-slate-400 text-xs mt-6 text-center">
          The Hideaway Hostel Management • Koh Lipe, Thailand
        </p>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen font-sans">
      {currentSession.isDemo && (
        <div className="bg-amber-100 px-4 py-2 text-center text-sm font-semibold text-amber-900">
          Demo Admin — sample data only; changes are not saved.
        </div>
      )}
      <header className="bg-white shadow-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center py-3.5 gap-3 border-b border-slate-100">
                 <div className="flex items-center space-x-3">
                     <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-sm">
                         <ShieldCheckIcon className="w-5 h-5" />
                     </div>
                     <div>
                         <h1 className="text-lg font-bold text-slate-800 leading-tight">The Hideaway</h1>
                         <p className="text-xs text-slate-500 font-medium">Internal Hostel Management</p>
                     </div>
                 </div>

                 <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    {/* Active User Badge */}
                    <div className="flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold border shadow-sm">
                      {currentSession.isMasterAdmin ? (
                        <span className="flex items-center space-x-1 text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
                          <span>👑</span>
                          <span>Admin (Master Access)</span>
                        </span>
                      ) : currentSession.role === Role.Admin ? (
                        <span className="flex items-center space-x-1 text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                          <ShieldCheckIcon className="w-3.5 h-3.5" />
                          <span>Admin: {currentSession.staffName || currentSession.username}</span>
                        </span>
                      ) : (
                        <span className="flex items-center space-x-1 text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <UserCircleIcon className="w-3.5 h-3.5" />
                          <span>Staff: {currentSession.staffName || currentSession.username}</span>
                        </span>
                      )}
                    </div>

                    {/* Admin Master Password Control Button */}
                    {currentUserRole === Role.Admin && !currentSession.isDemo && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsChangePasswordModalOpen(true);
                          setChangePasswordError('');
                          setChangePasswordSuccess('');
                          setCurrentPasswordInput('');
                          setNewPasswordInput('');
                          setConfirmPasswordInput('');
                        }}
                        className="flex items-center space-x-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md border border-slate-300 transition-colors shadow-sm"
                        title="Change Admin Master Password"
                      >
                        <KeyIcon className="w-3.5 h-3.5 text-indigo-600" />
                        <span className="hidden md:inline">Change Master Password</span>
                        <span className="md:hidden">Password</span>
                      </button>
                    )}


                    {/* Logout Button */}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex items-center space-x-1 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md border border-red-200 transition-colors shadow-sm"
                      title="Log out of system"
                    >
                      <ArrowRightOnRectangleIcon className="w-3.5 h-3.5" />
                      <span>Logout</span>
                    </button>

                    <div id="google_translate_element"></div>
                 </div>
            </div>

            {/* Navigation Tabs */}
            <nav className="flex space-x-2 sm:space-x-4 overflow-x-auto -mb-px pt-1" aria-label="Tabs">
                {visibleTabs.map(tab => (
                    <button key={tab.id} onClick={() => setCurrentView(tab.id)}
                        className={`${
                            currentView === tab.id
                            ? 'border-blue-500 text-blue-600 font-bold'
                            : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300 font-medium'
                        } whitespace-nowrap py-3 px-1 border-b-2 text-sm transition-colors`}
                    >
                        {tab.label}
                    </button>
                ))}
            </nav>
        </div>
      </header>

      {(isSupabaseLoading || supabaseLoadError || supabaseSyncError) && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 space-y-2">
          {isSupabaseLoading && <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-800">Loading data from Supabase…</div>}
          {supabaseLoadError && <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">Database load failed: {supabaseLoadError}. Data shown may be incomplete or from the demo defaults.</div>}
          {supabaseSyncError && <button type="button" onClick={() => setSupabaseSyncError(null)} className="w-full rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-left text-sm text-amber-900">{supabaseSyncError} (dismiss)</button>}
        </div>
      )}

      {/* Admin Master Password Management Modal */}
      <Modal
        isOpen={isChangePasswordModalOpen}
        onClose={() => setIsChangePasswordModalOpen(false)}
        title="Admin Master Password Settings"
      >
        <form onSubmit={handleChangeMasterPassword} className="space-y-4">
          <p className="text-xs text-slate-500 leading-relaxed">
            The Admin Master Password gives unrestricted access to all properties, room availability, bookings, staff credentials, bonus logic, and financial reports.
          </p>

          {changePasswordError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 font-medium">
              ⚠️ {changePasswordError}
            </div>
          )}

          {changePasswordSuccess && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-md text-xs text-green-700 font-medium">
              ✅ {changePasswordSuccess}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
              Current Master Password
            </label>
            <input
              type={showModalPasswords ? 'text' : 'password'}
              value={currentPasswordInput}
              onChange={(e) => setCurrentPasswordInput(e.target.value)}
              required
              placeholder="Enter current master password"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
              New Master Password
            </label>
            <input
              type={showModalPasswords ? 'text' : 'password'}
              value={newPasswordInput}
              onChange={(e) => setNewPasswordInput(e.target.value)}
              required
              placeholder="Enter new password (at least 4 chars)"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
              Confirm New Master Password
            </label>
            <input
              type={showModalPasswords ? 'text' : 'password'}
              value={confirmPasswordInput}
              onChange={(e) => setConfirmPasswordInput(e.target.value)}
              required
              placeholder="Re-type new password"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setShowModalPasswords(!showModalPasswords)}
              className="text-xs text-slate-500 hover:text-slate-800 flex items-center space-x-1"
            >
              {showModalPasswords ? <EyeSlashIcon className="w-4 h-4 mr-1" /> : <EyeIcon className="w-4 h-4 mr-1" />}
              <span>{showModalPasswords ? 'Hide' : 'Show'} passwords</span>
            </button>
            <span className="text-[11px] text-slate-400">Current default: admin888</span>
          </div>

          <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsChangePasswordModalOpen(false)}
              className="px-4 py-2 bg-slate-200 text-slate-800 rounded-md hover:bg-slate-300 text-sm font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-semibold shadow-sm transition-colors"
            >
              Update Master Password
            </button>
          </div>
        </form>
      </Modal>
 

      <main className="py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {renderContent()}
        </div>
      </main>
    </div>
  );
};

export default App;

