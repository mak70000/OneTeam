import React, { useState, useEffect } from 'react';
import { MapPin, Heart, LogOut, Menu, Plus, User, Clock, Phone, Building, ArrowRight, Save, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db } from './lib/firebase';
import { collection, addDoc, serverTimestamp, onSnapshot, query } from 'firebase/firestore';
import { APIProvider, Map, AdvancedMarker, Pin } from '@vis.gl/react-google-maps';

const API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_PLATFORM_KEY as string) || '';
const hasValidKey = Boolean(API_KEY) && API_KEY !== 'YOUR_API_KEY';

// Types for our "Screens"
type Screen = 'SPLASH' | 'DASHBOARD' | 'LOGIN' | 'VISIT_REGISTRATION' | 'VISITS_HISTORY';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('SPLASH');
  const [selectedEmail, setSelectedEmail] = useState<string | null>(null);
  const [showEmailPicker, setShowEmailPicker] = useState(false);
  const [userName, setUserName] = useState<string>("");
  const [userId, setUserId] = useState<string | null>(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const [currentTime, setCurrentTime] = useState("");
  const [visits, setVisits] = useState<any[]>([]);
  const [loadingVisits, setLoadingVisits] = useState(false);
  const [userLocation, setUserLocation] = useState<{lat: number, lng: number} | null>(null);

  useEffect(() => {
    // Revert to localStorage based initialization
    const initializeApp = () => {
      const salemanName = localStorage.getItem('salemaname');
      const salemanId = localStorage.getItem('salemanid');
      
      if (salemanName && salemanId) {
        setUserName(salemanName);
        setUserId(salemanId);
        setCurrentScreen('DASHBOARD');
      } else {
        const timer = setTimeout(() => {
          setCurrentScreen('LOGIN');
        }, 2000);
        return () => clearTimeout(timer);
      }
    };
    initializeApp();
  }, []);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    if (userId && currentScreen === 'VISITS_HISTORY') {
      setLoadingVisits(true);
      const path = 'visits';
      const q = query(collection(db, path));

      unsubscribe = onSnapshot(q, (snapshot) => {
        const docs = snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .filter((d: any) => d.salesmanId === userId);
        
        // Sort manually in JS to avoid index requirement
        docs.sort((a: any, b: any) => {
          const timeA = (a.createdAt as any)?.toMillis ? (a.createdAt as any).toMillis() : 0;
          const timeB = (b.createdAt as any)?.toMillis ? (b.createdAt as any).toMillis() : 0;
          return timeB - timeA;
        });
          
        setVisits(docs);
        setLoadingVisits(false);
      }, (error) => {
        console.error("Snapshot error:", error);
        setLoadingVisits(false);
      });
    }

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [userId, currentScreen]);

  // Update time and location when entering visit registration
  useEffect(() => {
    if (currentScreen === 'VISIT_REGISTRATION') {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }));

      // Get user location
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            setUserLocation({
              lat: position.coords.latitude,
              lng: position.coords.longitude
            });
          },
          (error) => {
            console.error("Error getting location:", error);
          },
          { enableHighAccuracy: true }
        );
      }
    }
  }, [currentScreen]);

  const handleLogin = () => {
    if (selectedEmail) {
      const name = selectedEmail.split('@')[0]; 
      // استخدام الإيميل لإنشاء معرّف ثابت بدلاً من العشوائي
      const stableId = btoa(selectedEmail).replace(/=/g, ''); 
      
      localStorage.setItem('salemaname', name);
      localStorage.setItem('salemanid', stableId);
      localStorage.setItem('email', selectedEmail);
      
      setUserName(name);
      setUserId(stableId);
      setCurrentScreen('DASHBOARD');
    } else {
      alert("يرجى اختيار حساب قوقل أولاً");
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    setCurrentScreen('SPLASH');
    setSelectedEmail(null);
    setUserId(null);
    setUserName("");
    setShowSidebar(false);
    setTimeout(() => {
      window.location.reload();
    }, 500);
  };

  const mockEmails = [
    "mohamed.amin@gmail.com",
    "ahmed.sales@gmail.com",
    "pharma.rep@gmail.com"
  ];

  const sidebarItems = [
    { id: 'visits', title: "سجل الزيارات", icon: <motion.span className="text-blue-500">📋</motion.span>, action: () => { setCurrentScreen('VISITS_HISTORY'); setShowSidebar(false); } },
    { id: 'achievements', title: "الانجازات", icon: <motion.span className="text-blue-500">🏆</motion.span> },
    { id: 'commissions', title: "عمولات المندوب", icon: <motion.span className="text-blue-500">💰</motion.span> },
    { id: 'collection', title: "تحصيل المندوب", icon: <motion.span className="text-blue-500">📥</motion.span> },
    { id: 'sales', title: "مبيعات المندوب", icon: <motion.span className="text-blue-500">📊</motion.span> },
    { id: 'rating', title: "تقييم المندوب", icon: <motion.span className="text-blue-500">⭐</motion.span> },
  ];

  const handleSidebarItemClick = (item: any) => {
    if (item.action) {
      item.action();
    } else {
      alert("قريباً..");
    }
  };

  const [visitData, setVisitData] = useState({
    customerName: "",
    responsibleName: "",
    responsiblePhone: ""
  });

  const handleVisitSubmit = async () => {
    if (!visitData.customerName) {
      alert("يرجى إدخال اسم العميل");
      return;
    }

    const path = 'visits';
    try {
      if (!userId) {
        alert("يرجى تسجيل الدخول أولاً");
        return;
      }

      await addDoc(collection(db, path), {
        salesmanId: userId,
        salesmanName: userName,
        customerName: visitData.customerName,
        responsibleName: visitData.responsibleName,
        responsiblePhone: visitData.responsiblePhone,
        visitTime: currentTime,
        latitude: userLocation?.lat || null,
        longitude: userLocation?.lng || null,
        createdAt: serverTimestamp()
      });

      alert("تم تسجيل الزيارة بنجاح");
      setVisitData({ customerName: "", responsibleName: "", responsiblePhone: "" });
      setCurrentScreen('DASHBOARD');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  if (!hasValidKey && currentScreen === 'VISIT_REGISTRATION') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-white p-8 text-center font-sans">
        <div className="max-w-md space-y-6">
          <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto text-red-500">
            <MapPin size={40} />
          </div>
          <h2 className="text-2xl font-black text-[#1A365D]">Google Maps API Key Required</h2>
          <p className="text-gray-600 font-medium leading-relaxed">
            لتفعيل ميزة الخرائط وتحديد موقع المناديب، يرجى إضافة مفتاح واجهة برمجة تطبيقات Google Maps في إعدادات التطبيق.
          </p>
          <div className="bg-gray-50 p-6 rounded-2xl text-right space-y-4 border border-gray-100">
            <p className="text-sm font-bold text-gray-800">الخطوات المطلوبة:</p>
            <ol className="text-xs text-gray-500 space-y-3 list-decimal list-inside">
              <li>احصل على مفتاح API من <a href="https://console.cloud.google.com/google/maps-apis/start" target="_blank" rel="noopener" className="text-blue-500 underline">Google Cloud Console</a></li>
              <li>افتح <strong>Settings</strong> (أيقونة الترس في الزاوية العلوية اليمنى)</li>
              <li>اختر <strong>Secrets</strong></li>
              <li>أضف سراً جديداً باسم <code>GOOGLE_MAPS_PLATFORM_KEY</code></li>
            </ol>
          </div>
          <button 
            onClick={() => setCurrentScreen('DASHBOARD')}
            className="w-full bg-[#1A365D] text-white py-4 rounded-2xl font-bold shadow-lg"
          >
            العودة للرئيسية
          </button>
        </div>
      </div>
    );
  }

  return (
    <APIProvider apiKey={API_KEY} version="weekly">
      <div className="min-h-screen bg-[#F5F5F0] flex flex-col items-center font-sans text-[#141414] overflow-x-hidden relative">
      <AnimatePresence mode="wait">
        {/* ... SPLASH and LOGIN screens remain the same ... */}
        {currentScreen === 'SPLASH' && (
          <motion.div
            key="splash"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center min-h-screen gap-6"
          >
            <div className="relative flex items-center justify-center w-48 h-48">
              <div className="absolute inset-0 bg-blue-500 rounded-full opacity-10 animate-pulse"></div>
              <div className="relative flex flex-col items-center">
                <div className="relative">
                  <MapPin size={120} className="text-blue-500 fill-blue-500" />
                  <Heart size={40} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-3/4 text-white fill-white" />
                </div>
              </div>
            </div>
            <div className="text-center space-y-1">
              <h1 className="text-4xl font-bold tracking-tight text-[#4A3728]">One Team</h1>
              <p className="text-xs font-semibold tracking-[0.2em] text-blue-500 uppercase">Make the Change</p>
            </div>
            <div className="absolute bottom-12 text-gray-400 text-sm font-medium">Pharma Art Co Ltd</div>
          </motion.div>
        )}

        {currentScreen === 'LOGIN' && (
          <motion.div
            key="login"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-md flex flex-col min-h-screen bg-white relative overflow-hidden"
          >
            <div className="h-1.5 bg-blue-500 w-full"></div>
            <div className="flex-1 flex flex-col items-center px-8 pt-16 z-10">
              <div className="mb-12 flex flex-col items-center">
                <div className="relative">
                  <MapPin size={90} className="text-blue-500 fill-blue-500" />
                  <Heart size={32} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-3/4 text-white fill-white" />
                </div>
                <h1 className="text-2xl font-bold text-[#4A3728] mt-2">One Team</h1>
                <p className="text-[10px] font-bold text-blue-500 tracking-widest uppercase">Make the Change</p>
              </div>

              <div className="text-center mb-4">
                <h3 className="text-3xl font-bold text-black">تسجيل الدخول</h3>
              </div>

              <p className="text-gray-400 text-lg mb-8 text-center">
                {selectedEmail ? `الحساب المختار: ${selectedEmail}` : "اختر حساب قوقل للدخول"}
              </p>

              <button 
                onClick={() => setShowEmailPicker(true)}
                className="w-full bg-white border border-gray-100 rounded-full py-4 px-6 flex items-center justify-center gap-4 shadow-[0_8px_30px_rgb(0,0,0,0.08)] hover:shadow-lg transition-all active:scale-95 mb-10"
              >
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-7 h-7" />
                <span className="font-bold text-gray-800 text-lg">GOOGLE ACCOUNT</span>
              </button>

              <button 
                onClick={handleLogin}
                className="bg-blue-500 text-white text-2xl font-bold px-12 py-3 rounded-xl shadow-lg hover:bg-blue-600 transition-colors active:scale-95 mb-12"
              >
                دخول
              </button>

              <div className="flex flex-col items-center gap-1 cursor-pointer group">
                <div className="bg-white p-2 rounded-full shadow-md group-hover:scale-110 transition-transform">
                  <svg viewBox="0 0 24 24" width="40" height="40" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" className="text-black">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 1 1-7.6-10.6 8.38 8.38 0 0 1 3.8.9L22 4l-1.5 5.5Z" />
                    <path d="M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" />
                  </svg>
                </div>
                <span className="text-gray-500 font-bold text-lg">contact us</span>
              </div>
            </div>

            <div className="absolute bottom-0 left-0 w-full h-32 pointer-events-none">
              <svg viewBox="0 0 1440 320" className="absolute bottom-0 w-full h-full" preserveAspectRatio="none">
                <path fill="#4285F4" fillOpacity="1" d="M0,224L80,213.3C160,203,320,181,480,186.7C640,192,800,224,960,229.3C1120,235,1280,213,1360,202.7L1440,192L1440,320L1360,320C1280,320,1120,320,960,320C800,320,640,320,480,320C320,320,160,320,80,320L0,320Z"></path>
              </svg>
            </div>

            {/* Email Picker Modal */}
            <AnimatePresence>
              {showEmailPicker && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-50 bg-black/50 flex items-center justify-center p-6"
                >
                  <motion.div 
                    initial={{ scale: 0.9, y: 20 }}
                    animate={{ scale: 1, y: 0 }}
                    className="bg-white w-full rounded-2xl p-6 shadow-2xl"
                  >
                    <h4 className="text-xl font-bold mb-4 text-right">اختر حساباً</h4>
                    <div className="space-y-3">
                      {mockEmails.map((email) => (
                        <button
                          key={email}
                          onClick={() => {
                            setSelectedEmail(email);
                            setShowEmailPicker(false);
                          }}
                          className="w-full text-right p-4 rounded-xl border border-gray-100 hover:bg-blue-50 transition-colors flex items-center justify-between"
                        >
                          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold">
                            {email[0].toUpperCase()}
                          </div>
                          <span className="text-gray-700 font-medium">{email}</span>
                        </button>
                      ))}
                    </div>
                    <button 
                      onClick={() => setShowEmailPicker(false)}
                      className="mt-6 w-full py-2 text-gray-500 font-bold"
                    >
                      إلغاء
                    </button>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {currentScreen === 'DASHBOARD' && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="w-full max-w-md flex flex-col min-h-screen bg-[#F5F7FA] relative"
          >
            {/* Sidebar Overlay */}
            <AnimatePresence>
              {showSidebar && (
                <>
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setShowSidebar(false)}
                    className="absolute inset-0 bg-black/30 z-40"
                  />
                  <motion.div 
                    initial={{ x: '-100%' }}
                    animate={{ x: 0 }}
                    exit={{ x: '-100%' }}
                    transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                    className="absolute top-0 left-0 w-3/4 h-full bg-white z-50 shadow-2xl flex flex-col"
                  >
                    {/* Sidebar Header Image */}
                    <div className="w-full p-4 border-b border-gray-100">
                      <img 
                        src="https://picsum.photos/seed/team/400/300" 
                        alt="Team" 
                        className="w-full h-32 object-cover rounded-lg"
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    {/* Sidebar Menu Items */}
                    <div className="flex-1 py-4">
                      {sidebarItems.map((item) => (
                        <button 
                          key={item.id}
                          onClick={() => handleSidebarItemClick(item)}
                          className="w-full flex items-center justify-between px-8 py-4 hover:bg-blue-50 transition-colors border-b border-gray-50"
                        >
                          <div className="text-xl">{item.icon}</div>
                          <span className="text-blue-900 font-bold text-lg">{item.title}</span>
                        </button>
                      ))}
                    </div>

                    {/* Logout Button */}
                    <button 
                      onClick={handleLogout}
                      className="w-full bg-gray-100 flex items-center justify-between px-8 py-5 hover:bg-gray-200 transition-colors border-t border-gray-200"
                    >
                      <div className="flex items-center gap-4">
                        <LogOut size={24} className="text-red-500" />
                      </div>
                      <span className="text-blue-900 font-bold text-xl">تسجيل خروج</span>
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>

            {/* Header */}
            <div className="bg-blue-500 h-16 flex items-center justify-between px-4 shadow-md sticky top-0 z-20">
              <button 
                onClick={() => setShowSidebar(true)}
                className="text-white p-2"
              >
                <Menu size={24} />
              </button>
              
              <button 
                onClick={handleLogout}
                className="text-white p-2 hover:bg-blue-600 rounded-full transition-colors"
                title="تسجيل الخروج"
              >
                <LogOut size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pb-24">
              {/* Promo Banner */}
              <div className="p-4">
                <div className="relative bg-white rounded-3xl overflow-hidden shadow-xl group border border-white/20">
                  <img 
                    src="https://images.unsplash.com/photo-1587854692152-cbe660feac88?q=80&w=2076&auto=format&fit=crop" 
                    alt="Product" 
                    className="w-full h-72 object-cover group-hover:scale-110 transition-transform duration-700"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex flex-col justify-end p-6">
                    <p className="text-white/80 text-sm font-medium">الشركة الرائدة</p>
                    <h3 className="text-white text-2xl font-bold">Pharma Art Co Ltd</h3>
                  </div>
                </div>
              </div>

              {/* Rep Name Card */}
              <div className="px-4 mb-6">
                <motion.div 
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between"
                >
                  <div className="flex flex-col items-end">
                    <span className="text-gray-400 text-xs font-bold uppercase tracking-wider">مرحباً بك</span>
                    <h3 className="text-[#1A365D] font-black text-xl">د. {userName || "محمد الأمين كرار"}</h3>
                  </div>
                  <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-500">
                    <User size={24} />
                  </div>
                </motion.div>
              </div>

              {/* Grid of Cards */}
              <div className="grid grid-cols-2 gap-4 px-4">
                {[
                  { title: "استعراض الزيارات", icon: "https://cdn-icons-png.flaticon.com/512/2666/2666505.png", color: "bg-orange-50", action: () => setCurrentScreen('VISITS_HISTORY') },
                  { title: "خط السير", icon: "https://cdn-icons-png.flaticon.com/512/854/854878.png", color: "bg-green-50", action: () => alert("قريباً..") },
                  { title: "عمل طلبية", icon: "https://cdn-icons-png.flaticon.com/512/3500/3500833.png", color: "bg-purple-50", action: () => alert("قريباً..") },
                  { title: "طلبيات اليوم", icon: "https://cdn-icons-png.flaticon.com/512/1581/1581884.png", color: "bg-blue-50", action: () => alert("قريباً..") },
                  { title: "تفاصيل الطلبيات", icon: "https://cdn-icons-png.flaticon.com/512/1055/1055644.png", color: "bg-red-50", action: () => alert("قريباً..") },
                  { title: "الإنجازات", icon: "https://cdn-icons-png.flaticon.com/512/3112/3112946.png", color: "bg-yellow-50", action: () => alert("قريباً..") },
                ].map((item, idx) => (
                  <motion.div
                    key={idx}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={item.action}
                    className="bg-white rounded-2xl p-5 shadow-sm flex flex-col items-center justify-center text-center gap-3 border border-gray-100 cursor-pointer hover:shadow-md transition-all group"
                  >
                    <div className={`p-3 rounded-2xl ${item.color} group-hover:scale-110 transition-transform`}>
                      <img src={item.icon} alt={item.title} className="w-10 h-10 object-contain" referrerPolicy="no-referrer" />
                    </div>
                    <span className="text-sm font-bold text-gray-700">{item.title}</span>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Bottom Tab Bar with Centered FAB */}
            <div className="fixed bottom-0 left-0 w-full z-40 px-4 pb-4">
              <div className="relative bg-white h-16 rounded-2xl shadow-[0_-8px_30px_rgb(0,0,0,0.04)] border border-gray-100 flex items-center justify-between px-6">
                
                {/* Left Side Icons */}
                <div className="flex items-center gap-8">
                  <button className="flex flex-col items-center text-blue-600 transition-colors">
                    <User size={22} />
                    <span className="text-[10px] font-bold mt-0.5">الملف</span>
                  </button>
                  <button className="flex flex-col items-center text-gray-400 hover:text-blue-500 transition-colors">
                    <Clock size={22} />
                    <span className="text-[10px] font-bold mt-0.5">السجل</span>
                  </button>
                </div>

                {/* FAB Space Holder */}
                <div className="w-16"></div>

                {/* Right Side Icons */}
                <div className="flex items-center gap-8">
                  <button className="flex flex-col items-center text-gray-400 hover:text-blue-500 transition-colors">
                    <Phone size={22} />
                    <span className="text-[10px] font-bold mt-0.5">تواصل</span>
                  </button>
                  <button className="flex flex-col items-center text-gray-400 hover:text-blue-500 transition-colors">
                    <Save size={22} />
                    <span className="text-[10px] font-bold mt-0.5">المسودة</span>
                  </button>
                </div>

                {/* The Floating Action Button (FAB) */}
                <div className="absolute left-1/2 -translate-x-1/2 -top-8">
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => setCurrentScreen('VISIT_REGISTRATION')}
                    className="w-16 h-16 bg-[#1A365D] rounded-full flex flex-col items-center justify-center text-white shadow-[0_12px_24px_rgb(26,54,93,0.3)] border-4 border-white relative group overflow-hidden"
                    title="تسجيل زيارة"
                  >
                    <div className="absolute inset-0 bg-gradient-to-tr from-[#1A365D] to-[#2B6CB0] opacity-90"></div>
                    <Plus size={32} className="relative z-10" />
                    <span className="relative z-10 text-[8px] font-black uppercase tracking-tighter -mt-1">زيارة</span>
                  </motion.button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
        {currentScreen === 'VISIT_REGISTRATION' && (
          <motion.div
            key="visit-reg"
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="w-full max-w-md flex flex-col min-h-screen bg-[#F0F4F8] relative overflow-hidden"
          >
            {/* Professional Header */}
            <div className="bg-[#1A365D] pt-12 pb-8 px-6 text-right relative">
              <div className="absolute top-4 left-4">
                <button 
                  onClick={() => setCurrentScreen('DASHBOARD')}
                  className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center text-white backdrop-blur-sm hover:bg-white/20 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              <h1 className="text-white text-3xl font-black mb-1">تسجيل زيارة</h1>
              <p className="text-white/60 text-sm font-medium">أكمل البيانات أدناه لإضافة الزيارة</p>
            </div>

            <div className="flex-1 -mt-4 bg-[#F0F4F8] rounded-t-3xl p-6 space-y-6 overflow-y-auto">
              <div className="bg-white p-6 rounded-3xl shadow-xl space-y-5 border border-white">
                {/* Rep Name (Auto) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-end gap-2 text-gray-400">
                    <span className="text-xs font-black uppercase">اسم المندوب</span>
                    <User size={14} />
                  </div>
                  <div className="w-full bg-gray-50 border border-gray-100 py-4 px-5 text-[#1A365D] font-bold text-right rounded-2xl">
                    د. {userName || "محمد الأمين كرار"}
                  </div>
                </div>

                {/* Visit Time (Auto) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-end gap-2 text-gray-400">
                    <span className="text-xs font-black uppercase">وقت الزيارة</span>
                    <Clock size={14} />
                  </div>
                  <div className="w-full bg-gray-50 border border-gray-100 py-4 px-5 text-[#1A365D] font-bold text-right rounded-2xl flex items-center justify-end gap-3">
                    <span className="text-blue-600 font-black">{currentTime}</span>
                    <span className="text-gray-300">|</span>
                    <span>اليوم</span>
                  </div>
                </div>

                <div className="h-px bg-gray-100 my-2"></div>

                {/* Customer Name */}
                <div className="space-y-2 group">
                  <div className="flex items-center justify-end gap-2 text-gray-500 group-focus-within:text-blue-600 transition-colors">
                    <span className="text-xs font-black">اسم العميل / الصيدلية</span>
                    <Building size={14} />
                  </div>
                  <input 
                    type="text" 
                    placeholder="مثال: صيدلية الأمل"
                    value={visitData.customerName}
                    onChange={(e) => setVisitData({ ...visitData, customerName: e.target.value })}
                    className="w-full bg-white border-2 border-gray-100 focus:border-blue-500 py-4 px-5 outline-none transition-all text-right font-bold text-[#1A365D] rounded-2xl shadow-sm focus:shadow-blue-100"
                  />
                </div>

                {/* Responsible Person Name */}
                <div className="space-y-2 group">
                  <div className="flex items-center justify-end gap-2 text-gray-500 group-focus-within:text-blue-600 transition-colors">
                    <span className="text-xs font-black">اسم المسؤول</span>
                    <User size={14} />
                  </div>
                  <input 
                    type="text" 
                    placeholder="الاسم الثلاثي"
                    value={visitData.responsibleName}
                    onChange={(e) => setVisitData({ ...visitData, responsibleName: e.target.value })}
                    className="w-full bg-white border-2 border-gray-100 focus:border-blue-500 py-4 px-5 outline-none transition-all text-right font-bold text-[#1A365D] rounded-2xl shadow-sm focus:shadow-blue-100"
                  />
                </div>

                {/* Responsible Person Phone */}
                <div className="space-y-2 group">
                  <div className="flex items-center justify-end gap-2 text-gray-500 group-focus-within:text-blue-600 transition-colors">
                    <span className="text-xs font-black">رقم التواصل</span>
                    <Phone size={14} />
                  </div>
                  <input 
                    type="tel" 
                    placeholder="09xxx"
                    value={visitData.responsiblePhone}
                    onChange={(e) => setVisitData({ ...visitData, responsiblePhone: e.target.value })}
                    className="w-full bg-white border-2 border-gray-100 focus:border-blue-500 py-4 px-5 outline-none transition-all text-right font-bold text-[#1A365D] rounded-2xl shadow-sm focus:shadow-blue-100"
                  />
                </div>

                {/* Map Section */}
                <div className="space-y-2">
                  <div className="flex items-center justify-end gap-2 text-gray-500">
                    <span className="text-xs font-black uppercase">موقعك الحالي</span>
                    <MapPin size={14} />
                  </div>
                  <div className="w-full h-64 bg-gray-100 rounded-2xl overflow-hidden shadow-inner border-2 border-gray-100 relative">
                    {userLocation ? (
                      <Map
                        defaultCenter={userLocation}
                        center={userLocation}
                        defaultZoom={15}
                        mapId="DEMO_MAP_ID"
                        disableDefaultUI={true}
                        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                        style={{ width: '100%', height: '100%' }}
                      >
                        <AdvancedMarker position={userLocation}>
                          <Pin background="#2563eb" glyphColor="#fff" borderColor="#1e40af" />
                        </AdvancedMarker>
                      </Map>
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-gray-400">
                        <motion.div 
                          animate={{ opacity: [0.5, 1, 0.5] }}
                          transition={{ repeat: Infinity, duration: 1.5 }}
                        >
                          <MapPin size={32} />
                        </motion.div>
                        <span className="text-xs font-bold">جاري تحديد الموقع...</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <motion.button 
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleVisitSubmit}
                className="w-full bg-[#1A365D] text-white flex items-center justify-center gap-3 py-5 rounded-3xl shadow-2xl hover:bg-[#122540] transition-all"
              >
                <Save size={22} />
                <span className="text-xl font-bold">حفظ وإرسال</span>
              </motion.button>

              <p className="text-center text-gray-400 text-xs font-medium pb-8 italic">
                سيتم إرسال الموقع الجغرافي تلقائياً عند الحفظ
              </p>
            </div>
          </motion.div>
        )}

        {currentScreen === 'VISITS_HISTORY' && (
          <motion.div
            key="visits-history"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -100 }}
            className="w-full max-w-md flex flex-col min-h-screen bg-[#F8FAFC] relative overflow-hidden"
          >
            {/* Header */}
            <div className="bg-[#1A365D] pt-12 pb-6 px-6 text-right relative shadow-lg">
              <div className="absolute top-4 left-4">
                <button 
                  onClick={() => setCurrentScreen('DASHBOARD')}
                  className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center text-white backdrop-blur-sm hover:bg-white/20 transition-colors"
                >
                  <ArrowRight size={20} className="rotate-180" />
                </button>
              </div>
              <h1 className="text-white text-3xl font-black mb-1">سجل الزيارات</h1>
              <p className="text-white/60 text-sm font-medium">عرض جميع الزيارات المسجلة</p>
            </div>

            <div className="flex-1 p-6 overflow-y-auto pb-24">
              {loadingVisits ? (
                <div className="flex flex-col items-center justify-center h-64 gap-4 text-gray-400">
                  <motion.div 
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                    className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full"
                  />
                  <span className="font-bold">جاري تحميل البيانات...</span>
                </div>
              ) : visits.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 gap-4 text-gray-300">
                  <Clock size={64} opacity={0.2} />
                  <span className="font-bold text-lg">لا يوجد زيارات مسجلة بعد</span>
                </div>
              ) : (
                <div className="space-y-4 text-right">
                  {visits.map((visit, index) => (
                    <motion.div
                      key={visit.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-3 relative overflow-hidden group"
                    >
                      <div className="absolute top-0 right-0 w-1.5 h-full bg-blue-500"></div>
                      
                      <div className="flex items-center justify-between">
                        <div className="bg-blue-50 px-3 py-1 rounded-full text-blue-600 text-[10px] font-black">
                          {visit.visitTime}
                        </div>
                        <h4 className="text-[#1A365D] font-black text-lg">{visit.customerName}</h4>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="flex flex-col items-end">
                          <span className="text-[10px] text-gray-400 font-bold">المسؤول</span>
                          <span className="text-gray-700 text-sm font-bold flex items-center justify-end gap-1">
                            {visit.responsibleName || "-"} <User size={12} className="text-gray-300" />
                          </span>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-[10px] text-gray-400 font-bold">رقم الهاتف</span>
                          <span className="text-gray-700 text-sm font-bold flex items-center justify-end gap-1">
                            {visit.responsiblePhone || "-"} <Phone size={12} className="text-gray-300" />
                          </span>
                        </div>
                      </div>

                      <div className="h-px bg-gray-50 my-1"></div>

                      <div className="flex items-center justify-end gap-2 text-gray-400 text-[10px]">
                        <span>{visit.createdAt?.toDate ? visit.createdAt.toDate().toLocaleDateString('ar-EG') : 'قيد المعالجة...'}</span>
                        <MapPin size={10} />
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>

            {/* Fixed Back Button Overlay for better UX */}
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-40">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setCurrentScreen('DASHBOARD')}
                className="bg-[#1A365D] text-white px-8 py-3 rounded-full shadow-2xl font-black text-sm flex items-center gap-2 border-4 border-white"
              >
                <ArrowRight size={16} className="rotate-180" />
                العودة للرئيسية
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </APIProvider>
  );
}
