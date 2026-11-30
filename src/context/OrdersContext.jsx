import { createContext, useCallback, useContext, useMemo } from 'react'
import { useRecords } from '../hooks/useRecords'
import { useAuth } from './AuthContext'

const OrdersContext = createContext(null)

// الأدمن بيشوف كل الطلبات، والعميل طلباته هو بس (وقواعد Firestore بتفرض ده من السيرفر)
export function OrdersProvider({ children }) {
  const { user, isAdmin } = useAuth()
  const scoped = Boolean(user) && !isAdmin

  const { items, batch } = useRecords('orders', {
    enabled: Boolean(user),
    whereField: scoped ? 'userId' : null,
    whereValue: scoped ? user.id : null,
  })

  const orders = useMemo(
    () => [...items].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
    [items]
  )

  const addOrder = useCallback((order) => batch([{ type: 'set', id: order.id, data: order }]), [batch])

  const updateOrder = useCallback(
    (id, patch) => batch([{ type: 'set', id, data: patch, merge: true }]),
    [batch]
  )

  const deleteOrder = useCallback((id) => batch([{ type: 'del', id }]), [batch])

  const value = useMemo(
    () => ({ orders, addOrder, updateOrder, deleteOrder }),
    [orders, addOrder, updateOrder, deleteOrder]
  )

  return <OrdersContext.Provider value={value}>{children}</OrdersContext.Provider>
}

export const useOrders = () => useContext(OrdersContext)
