import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

// diet-app の Firebase（Web用の設定値）。.env.local がない環境でもこのプロジェクトにつながる。
// Web用の設定値は公開される前提のもので、データは認証と firestore.rules で守っている。
// .env.local に値があれば、そちらを優先する。
const defaultFirebaseConfig = {
  apiKey: 'AIzaSyA7CTRB4wHVrrM7WF6r9QOhFT6Iwkqr1tw',
  authDomain: 'diet-app-57019.firebaseapp.com',
  projectId: 'diet-app-57019',
  storageBucket: 'diet-app-57019.firebasestorage.app',
  messagingSenderId: '226898154767',
  appId: '1:226898154767:web:ada4b7d7010dae17bb5a7a',
}

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || defaultFirebaseConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || defaultFirebaseConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || defaultFirebaseConfig.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || defaultFirebaseConfig.storageBucket,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || defaultFirebaseConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || defaultFirebaseConfig.appId,
}

const ENV_NAMES: Record<keyof typeof firebaseConfig, string> = {
  apiKey: 'VITE_FIREBASE_API_KEY',
  authDomain: 'VITE_FIREBASE_AUTH_DOMAIN',
  projectId: 'VITE_FIREBASE_PROJECT_ID',
  storageBucket: 'VITE_FIREBASE_STORAGE_BUCKET',
  messagingSenderId: 'VITE_FIREBASE_MESSAGING_SENDER_ID',
  appId: 'VITE_FIREBASE_APP_ID',
}

/** 読み込めなかった環境変数の名前（値は含まない）。原因の切り分け用 */
export const missingFirebaseEnvNames = (Object.keys(firebaseConfig) as (keyof typeof firebaseConfig)[])
  .filter((key) => {
    const value = firebaseConfig[key]
    return typeof value !== 'string' || value.trim().length === 0
  })
  .map((key) => ENV_NAMES[key])

export const isFirebaseConfigured = missingFirebaseEnvNames.length === 0

const firebaseApp = isFirebaseConfigured
  ? getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
  : null

export const auth = firebaseApp ? getAuth(firebaseApp) : null
export const db = firebaseApp ? getFirestore(firebaseApp) : null
