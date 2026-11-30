import { ADMIN_EMAILS } from './admin'

// إعدادات EmailJS — خدي القيم دي من لوحة تحكم https://dashboard.emailjs.com
// مهم: القيم دي لازم تتكتب هنا في الكود (مش من لوحة التحكم) لأن الرسالة بتتبعت من متصفح العميل
// وقت ما يأكد الطلب. شوفي README لخطوات الإعداد بالتفصيل.
export const EMAILJS = {
  publicKey: 'OgyWenu5P9jvjVwXz',
  serviceId: 'service_q8eyh69',
  customerTemplateId: 'template_1tfmziv', // القالب اللي بيوصل للعميل
  adminTemplateId: 'template_hwnpofc', // القالب اللي بيوصل للأدمن
}

// الإيميل اللي هيستقبل إشعارات الطلبات الجديدة (أول إيميل في قائمة الأدمن)
export const ADMIN_EMAIL = ADMIN_EMAILS[0]
