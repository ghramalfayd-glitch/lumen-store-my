// رسالة مفهومة لأخطاء Firebase الشائعة
export function explainError(e) {
  const code = String(e?.code || '')
  if (code.includes('permission-denied')) {
    return 'مفيش صلاحية للعملية دي. لو انتِ الأدمن: تأكدي إن إيميلك متفعّل (رسالة Firebase) وإن قواعد Firestore من ملف firestore.rules اتنشرت.'
  }
  if (code.includes('unavailable') || code.includes('network')) {
    return 'مفيش اتصال بقاعدة البيانات. تأكدي من الإنترنت وجربي تاني.'
  }
  return `حصلت مشكلة: ${e?.message || code || 'غير معروفة'}`
}

// بيستنى عملية كتابة ويعرض تنبيه لو فشلت. بيرجّع true/false.
export async function safe(promise) {
  try {
    await promise
    return true
  } catch (e) {
    console.error(e)
    window.alert(explainError(e))
    return false
  }
}
