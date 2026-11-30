import { createContext, useCallback, useContext, useMemo } from 'react'
import { useRecords } from '../hooks/useRecords'
import { products as seed } from '../data/products'
import { isCloud } from '../config/firebase'

const ProductsContext = createContext(null)

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0)
const seedOps = () => seed.map((p, i) => ({ type: 'set', id: p.id, data: { ...p, order: i } }))

// المنتجات الافتراضية في data/products.js. أول تعديل من الأدمن بيرفعها كلها مع التعديل
// (محليًا في localStorage، أو على Firestore لو Firebase متضبط).
export function ProductsProvider({ children }) {
  const { items, batch } = useRecords('products')
  const usingSeed = items.length === 0

  const products = useMemo(
    () => (usingSeed ? seed.map((p, i) => ({ ...p, order: i })) : [...items].sort(byOrder)),
    [items, usingSeed]
  )

  const withSeed = useCallback((ops) => (usingSeed ? [...seedOps(), ...ops] : ops), [usingSeed])

  const addProduct = useCallback(
    (p) => batch(withSeed([{ type: 'set', id: p.id, data: { ...p, order: Date.now() } }])),
    [batch, withSeed]
  )

  const updateProduct = useCallback(
    (id, patch) => {
      const prev = products.find((p) => p.id === id)
      return batch(withSeed([{ type: 'set', id, data: { ...prev, ...patch, order: prev?.order ?? Date.now() } }]))
    },
    [batch, withSeed, products]
  )

  const deleteProduct = useCallback((id) => batch(withSeed([{ type: 'del', id }])), [batch, withSeed])

  // استرجاع الأصلية: بيمسح أي منتج مش في الأصل ويرجّع الأصلية
  const resetProducts = useCallback(
    () =>
      batch([
        ...items.filter((i) => !seed.some((s) => s.id === i.id)).map((i) => ({ type: 'del', id: i.id })),
        ...seedOps(),
      ]),
    [batch, items]
  )

  // رفع المنتجات الحالية للسحابة (للمرة الأولى)
  const publishSeed = useCallback(() => batch(seedOps()), [batch])

  const getProduct = useCallback((id) => products.find((p) => p.id === id), [products])

  const value = useMemo(
    () => ({
      products,
      getProduct,
      addProduct,
      updateProduct,
      deleteProduct,
      resetProducts,
      publishSeed,
      needsPublish: isCloud && usingSeed,
    }),
    [products, getProduct, addProduct, updateProduct, deleteProduct, resetProducts, publishSeed, usingSeed]
  )

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>
}

export const useProducts = () => useContext(ProductsContext)
