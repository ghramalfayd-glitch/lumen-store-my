// إعدادات Firebase — من Firebase Console ← Project settings ← Your apps ← Web app ← firebaseConfig
// (خطوات الإعداد الكاملة في README.md)
//
// لو سبتي القيم دي كما هي (YOUR_...) المشروع بيشتغل في "الوضع المحلي": كل حاجة محفوظة في متصفح كل جهاز.
// أول ما تحطي القيم الحقيقية بيتحول تلقائيًا للوضع السحابي: الطلبات والعملاء والمنتجات والتقييمات
// كلها على Firestore وبتظهر لكل الأجهزة، والدخول بيبقى بـ Firebase Authentication.
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyClqBnaBJl33HGJRBZSNayfV9kVy65qa-Q",
  authDomain: "e-commerce-b1cfd.firebaseapp.com",
  projectId: "e-commerce-b1cfd",
  storageBucket: "e-commerce-b1cfd.firebasestorage.app",
  messagingSenderId: "6892870376",
  appId: "1:6892870376:web:b82f890baa8039492fc75d",
  measurementId: "G-KBYYKQXMDE"
}; 

const filled = (v) => Boolean(v) && !String(v).startsWith('YOUR_')

// true لو القيم الأساسية اتملت
export const isCloud = filled(FIREBASE_CONFIG.apiKey) && filled(FIREBASE_CONFIG.projectId) && filled(FIREBASE_CONFIG.appId)
