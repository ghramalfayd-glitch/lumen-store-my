import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import useLocalStorage from '../hooks/useLocalStorage'
import { useRecords } from '../hooks/useRecords'
import { auth, db } from '../services/firebase'
import { isCloud } from '../config/firebase'
import { isAdminEmail } from '../config/admin'

const AuthContext = createContext(null)

/* ============================================================
   الوضع المحلي: حسابات محفوظة في localStorage (للتجربة فقط)
   ============================================================ */

// هاش بسيط للتجربة فقط (مش بديل عن باك اند حقيقي)
function hashPass(email, password) {
  const str = `${email.toLowerCase()}::${password}`
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

// الدور بيتحدد من الإيميل دايمًا: إيميل الأدمن = أدمن، أي إيميل تاني = عميل
const roleOf = (email) => (isAdminEmail(email) ? 'admin' : 'customer')

function loadUsers() {
  try {
    const list = JSON.parse(window.localStorage.getItem('lumen-users') || '[]')
    return list
      .filter((u) => u.id !== 'admin-1') // حساب الأدمن الافتراضي القديم (admin@lumen.com) اتشال
      .map((u) => ({ ...u, role: roleOf(u.email) }))
  } catch {
    return []
  }
}

function LocalAuthProvider({ children }) {
  const [users, setUsers] = useState(loadUsers)
  const [sessionId, setSessionId] = useLocalStorage('lumen-session', null)

  useEffect(() => {
    try {
      window.localStorage.setItem('lumen-users', JSON.stringify(users))
    } catch {
      /* ignore */
    }
  }, [users])

  const user = useMemo(() => {
    const u = users.find((x) => x.id === sessionId)
    if (!u) return null
    const { pass, ...safe } = u
    return safe
  }, [users, sessionId])

  const register = useCallback(
    async ({ name, email, phone, password }) => {
      const mail = email.trim().toLowerCase()
      if (users.some((u) => u.email === mail)) return { ok: false, error: 'الإيميل ده مسجل قبل كده، جربي تسجلي دخول' }
      const newUser = {
        id: `u-${Date.now()}`,
        name: name.trim(),
        email: mail,
        phone: phone.trim(),
        role: roleOf(mail),
        pass: hashPass(mail, password),
        createdAt: new Date().toISOString(),
      }
      setUsers((prev) => [...prev, newUser])
      setSessionId(newUser.id)
      return { ok: true, user: newUser }
    },
    [users, setUsers, setSessionId]
  )

  const login = useCallback(
    async (email, password) => {
      const mail = email.trim().toLowerCase()
      const found = users.find((u) => u.email === mail && u.pass === hashPass(mail, password))
      if (!found) return { ok: false, error: 'الإيميل أو كلمة السر غير صحيحة' }
      setSessionId(found.id)
      return { ok: true, user: found }
    },
    [users, setSessionId]
  )

  const logout = useCallback(async () => setSessionId(null), [setSessionId])

  const value = useMemo(
    () => ({
      user,
      loading: false,
      isAdmin: user?.role === 'admin',
      customers: users.filter((u) => u.role === 'customer').map(({ pass, ...rest }) => rest),
      register,
      login,
      logout,
      resendVerification: async () => ({ ok: true }),
      refreshUser: async () => {},
    }),
    [user, users, register, login, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/* ============================================================
   الوضع السحابي: Firebase Authentication + Firestore
   ============================================================ */

function authError(e) {
  switch (e?.code) {
    case 'auth/email-already-in-use':
      return 'الإيميل ده مسجل قبل كده، جربي تسجلي دخول'
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'الإيميل أو كلمة السر غير صحيحة'
    case 'auth/weak-password':
      return 'كلمة السر ضعيفة، اكتبي 6 حروف أو أكتر'
    case 'auth/too-many-requests':
      return 'محاولات كتير، استني شوية وجربي تاني'
    case 'auth/network-request-failed':
      return 'مفيش اتصال بالإنترنت'
    case 'auth/operation-not-allowed':
      return 'تسجيل الدخول بالإيميل مش مفعّل في Firebase (Authentication ← Sign-in method)'
    default:
      return `حصلت مشكلة: ${e?.message || 'غير معروفة'}`
  }
}

function CloudAuthProvider({ children }) {
  const [fbUser, setFbUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)

  // حالة الدخول
  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setFbUser(u)
        if (!u) {
          setProfile(null)
          setLoading(false)
        }
      }),
    []
  )

  // بيانات العميل (الاسم والموبايل) من Firestore
  useEffect(() => {
    if (!fbUser) return undefined
    return onSnapshot(
      doc(db, 'users', fbUser.uid),
      (snap) => {
        setProfile(snap.exists() ? snap.data() : null)
        setLoading(false)
      },
      () => {
        setProfile(null)
        setLoading(false)
      }
    )
  }, [fbUser])

  const user = useMemo(() => {
    if (!fbUser) return null
    const adminEmail = isAdminEmail(fbUser.email)
    return {
      id: fbUser.uid,
      name: profile?.name || fbUser.displayName || fbUser.email.split('@')[0],
      email: fbUser.email,
      phone: profile?.phone || '',
      createdAt: profile?.createdAt || fbUser.metadata?.creationTime || new Date().toISOString(),
      // الأدمن لازم إيميله يكون متفعّل (نفس شرط قواعد Firestore)
      role: adminEmail && fbUser.emailVerified ? 'admin' : 'customer',
      adminPending: adminEmail && !fbUser.emailVerified,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fbUser, profile, tick])

  const isAdmin = user?.role === 'admin'

  // قايمة العملاء: بتتحمّل للأدمن بس
  const { items: allUsers } = useRecords('users', { enabled: isAdmin })
  const customers = useMemo(() => allUsers.filter((u) => !isAdminEmail(u.email)), [allUsers])

  const register = useCallback(async ({ name, email, phone, password }) => {
    const mail = email.trim().toLowerCase()
    try {
      const cred = await createUserWithEmailAndPassword(auth, mail, password)
      await updateProfile(cred.user, { displayName: name.trim() })
      await setDoc(doc(db, 'users', cred.user.uid), {
        name: name.trim(),
        email: mail,
        phone: phone.trim(),
        createdAt: new Date().toISOString(),
      })
      const adminEmail = isAdminEmail(mail)
      if (adminEmail) await sendEmailVerification(cred.user)
      setTick((t) => t + 1)
      return { ok: true, user: { role: 'customer', adminPending: adminEmail } }
    } catch (e) {
      return { ok: false, error: authError(e) }
    }
  }, [])

  const login = useCallback(async (email, password) => {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password)
      const adminEmail = isAdminEmail(cred.user.email)
      return {
        ok: true,
        user: {
          role: adminEmail && cred.user.emailVerified ? 'admin' : 'customer',
          adminPending: adminEmail && !cred.user.emailVerified,
        },
      }
    } catch (e) {
      return { ok: false, error: authError(e) }
    }
  }, [])

  const logout = useCallback(() => signOut(auth), [])

  const resendVerification = useCallback(async () => {
    try {
      await sendEmailVerification(auth.currentUser)
      return { ok: true }
    } catch (e) {
      return { ok: false, error: authError(e) }
    }
  }, [])

  // بعد ما تضغطي على رابط التفعيل في الإيميل: بنحدّث الحالة والـ token علشان قواعد Firestore تشوف التفعيل
  const refreshUser = useCallback(async () => {
    if (!auth.currentUser) return
    await auth.currentUser.reload()
    await auth.currentUser.getIdToken(true)
    setTick((t) => t + 1)
  }, [])

  const value = useMemo(
    () => ({ user, loading, isAdmin, customers, register, login, logout, resendVerification, refreshUser }),
    [user, loading, isAdmin, customers, register, login, logout, resendVerification, refreshUser]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const AuthProvider = isCloud ? CloudAuthProvider : LocalAuthProvider

export const useAuth = () => useContext(AuthContext)
