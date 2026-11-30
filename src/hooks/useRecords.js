import { useCallback, useEffect, useMemo, useState } from 'react'
import { collection, doc, onSnapshot, query, where, writeBatch } from 'firebase/firestore'
import useLocalStorage from './useLocalStorage'
import { db } from '../services/firebase'
import { isCloud } from '../config/firebase'

/*
  طبقة بيانات واحدة بتشتغل بطريقتين بنفس الشكل:
    - سحابي (Firestore) لو Firebase متضبط: قراءة لحظية onSnapshot وكتابة بـ writeBatch.
    - محلي (localStorage) لو لأ.
  كل عملية كتابة (op) بالشكل ده:
    { type: 'set', id, data, merge?, mergeFields? }   أو   { type: 'del', id }
*/

// بيطبّق العمليات على مصفوفة (للوضع المحلي). دالة نقية علشان تتختبر.
export function applyOps(prev, ops) {
  const arr = Array.isArray(prev) ? [...prev] : []
  ops.forEach((op) => {
    const i = arr.findIndex((x) => x.id === op.id)
    if (op.type === 'del') {
      if (i >= 0) arr.splice(i, 1)
      return
    }
    let data = { ...op.data }
    if (op.mergeFields) {
      data = Object.fromEntries(op.mergeFields.filter((f) => f in data).map((f) => [f, data[f]]))
    }
    const merged = i >= 0 && (op.merge || op.mergeFields)
    const next = merged ? { ...arr[i], ...data, id: op.id } : { ...data, id: op.id }
    if (i >= 0) arr[i] = next
    else arr.push(next)
  })
  return arr
}

function useCloudRecords(name, { enabled = true, whereField = null, whereValue = null } = {}) {
  const [items, setItems] = useState([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!enabled) {
      setItems([])
      setReady(true)
      return undefined
    }
    setReady(false)
    const base = collection(db, name)
    const q = whereField ? query(base, where(whereField, '==', whereValue)) : base
    return onSnapshot(
      q,
      (snap) => {
        setItems(snap.docs.map((d) => ({ ...d.data(), id: d.id })))
        setReady(true)
      },
      (err) => {
        console.error(`Firestore (${name}):`, err)
        setItems([])
        setReady(true)
      }
    )
  }, [name, enabled, whereField, whereValue])

  const batch = useCallback(
    async (ops) => {
      const b = writeBatch(db)
      ops.forEach((op) => {
        const ref = doc(db, name, op.id)
        if (op.type === 'del') b.delete(ref)
        else if (op.mergeFields) b.set(ref, op.data, { mergeFields: op.mergeFields })
        else if (op.merge) b.set(ref, op.data, { merge: true })
        else b.set(ref, op.data)
      })
      await b.commit()
    },
    [name]
  )

  return { items, ready, batch }
}

function useLocalRecords(name, { enabled = true, whereField = null, whereValue = null } = {}) {
  const [stored, setStored] = useLocalStorage(`lumen-${name}`, [])
  const all = Array.isArray(stored) ? stored : []

  const items = useMemo(() => {
    if (!enabled) return []
    return whereField ? all.filter((x) => x[whereField] === whereValue) : all
  }, [all, enabled, whereField, whereValue])

  const batch = useCallback(
    async (ops) => {
      setStored((prev) => applyOps(prev, ops))
    },
    [setStored]
  )

  return { items, ready: true, batch }
}

export const useRecords = isCloud ? useCloudRecords : useLocalRecords
