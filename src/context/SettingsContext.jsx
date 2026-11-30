import { createContext, useCallback, useContext, useMemo } from 'react'
import { useRecords } from '../hooks/useRecords'
import { COUPONS, FREE_SHIPPING_FROM, SHIPPING_FEE, STORE_WHATSAPP } from '../data/products'

const SettingsContext = createContext(null)

// القيم الافتراضية من data/products.js، وأي تعديل من لوحة التحكم بيتحفظ (محليًا أو على Firestore)
const defaults = {
  shippingFee: SHIPPING_FEE,
  freeShippingFrom: FREE_SHIPPING_FROM,
  whatsapp: STORE_WHATSAPP,
  coupons: COUPONS,
}

const MAIN = 'main'

export function SettingsProvider({ children }) {
  const { items, batch } = useRecords('settings')
  const stored = items.find((i) => i.id === MAIN)

  const settings = useMemo(() => {
    const { id, ...rest } = stored || {}
    return { ...defaults, ...rest }
  }, [stored])

  const update = useCallback(
    (patch) => batch([{ type: 'set', id: MAIN, data: patch, merge: true }]),
    [batch]
  )

  // mergeFields بيستبدل خريطة الكوبونات كلها (علشان الحذف يشتغل)
  const setCoupons = useCallback(
    (coupons) => batch([{ type: 'set', id: MAIN, data: { coupons }, mergeFields: ['coupons'] }]),
    [batch]
  )

  const addCoupon = useCallback(
    (code, percent, label) => setCoupons({ ...settings.coupons, [code]: { percent, label } }),
    [setCoupons, settings.coupons]
  )

  const removeCoupon = useCallback(
    (code) => {
      const { [code]: _removed, ...rest } = settings.coupons
      return setCoupons(rest)
    },
    [setCoupons, settings.coupons]
  )

  const reset = useCallback(() => batch([{ type: 'del', id: MAIN }]), [batch])

  const value = useMemo(
    () => ({ settings, update, addCoupon, removeCoupon, reset }),
    [settings, update, addCoupon, removeCoupon, reset]
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export const useSettings = () => useContext(SettingsContext)
