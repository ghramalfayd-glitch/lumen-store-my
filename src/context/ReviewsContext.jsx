import { createContext, useCallback, useContext, useMemo } from 'react'
import { useRecords } from '../hooks/useRecords'

const ReviewsContext = createContext(null)

export function ReviewsProvider({ children }) {
  const { items, batch } = useRecords('reviews')

  const reviews = useMemo(
    () => [...items].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
    [items]
  )

  // تقييم واحد لكل عميل على كل منتج: لو قيّم قبل كده بيتحدّث
  // bought = العميل اشترى المنتج وقت التقييم (بنخزنها علشان تظهر الشارة لكل الزوار)
  const saveReview = useCallback(
    ({ productId, userId, userName, rating, comment, bought }) => {
      const existing = items.find((r) => r.productId === productId && r.userId === userId)
      const id = existing?.id || `${productId}__${userId}`
      return batch([
        {
          type: 'set',
          id,
          data: {
            productId,
            userId,
            userName,
            rating,
            comment: comment.trim(),
            bought: Boolean(bought),
            createdAt: new Date().toISOString(),
          },
        },
      ])
    },
    [items, batch]
  )

  const deleteReview = useCallback((id) => batch([{ type: 'del', id }]), [batch])

  const forProduct = useCallback((productId) => reviews.filter((r) => r.productId === productId), [reviews])

  // التقييم المعروض: متوسط تقييمات العملاء لو فيه، وإلا التقييم الأساسي اللي الأدمن كتبه للمنتج
  const ratingOf = useCallback(
    (product) => {
      const list = reviews.filter((r) => r.productId === product.id)
      if (!list.length) return { value: Number(product.rating), count: 0 }
      return { value: list.reduce((s, r) => s + r.rating, 0) / list.length, count: list.length }
    },
    [reviews]
  )

  const value = useMemo(
    () => ({ reviews, saveReview, deleteReview, forProduct, ratingOf }),
    [reviews, saveReview, deleteReview, forProduct, ratingOf]
  )

  return <ReviewsContext.Provider value={value}>{children}</ReviewsContext.Provider>
}

export const useReviews = () => useContext(ReviewsContext)
