import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { initializeFirestore } from 'firebase/firestore'
import { FIREBASE_CONFIG, isCloud } from '../config/firebase'

// في الوضع المحلي (من غير مفاتيح) الاتنين بيبقوا null ومفيش أي اتصال بـ Firebase
const app = isCloud ? initializeApp(FIREBASE_CONFIG) : null

export const auth = app ? getAuth(app) : null
export const db = app ? initializeFirestore(app, { ignoreUndefinedProperties: true }) : null
