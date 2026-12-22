import { addDays, formatDay } from "./format";
import { formatSaudiPhone } from "./phone";

export type Language = "english" | "arabic";

const nameFor = (language: Language, name: string, nameAr: string | null) =>
  language === "arabic" && nameAr ? nameAr : name;

export function invoiceMessage(p: {
  language: Language;
  name: string;
  nameAr: string | null;
  invoiceDate: string;
  invoiceTime: string;
  invoiceNumber: string;
  amount: number;
  totalDue: number;
  imageUrl: string | null;
}): string {
  const who = nameFor(p.language, p.name, p.nameAr);
  const date = formatDay(p.invoiceDate);
  const deadline = formatDay(addDays(p.invoiceDate, 7));
  if (p.language === "arabic") {
    return `السلام عليكم ${who} 👋

نود إعلامكم بتفاصيل الفاتورة الجديدة:

📅 تاريخ الفاتورة: ${date}${p.invoiceTime ? `\n🕐 وقت الفاتورة: ${p.invoiceTime}` : ""}
🧾 رقم الفاتورة: ${p.invoiceNumber}
💵 مبلغ الفاتورة الحالية: ${p.amount.toFixed(2)} ريال
📊 إجمالي الرصيد المستحق: ${p.totalDue.toFixed(2)} ريال
${p.imageUrl ? `\n🔗 لمشاهدة الفاتورة:\n${p.imageUrl}\n` : ""}
⚠️ ملاحظة مهمة: في حال وجود أي اعتراض على الفاتورة، يرجى إبلاغنا خلال 7 أيام من تاريخ الفاتورة (قبل ${deadline})

شكراً لتعاملكم معنا 🙏
سوق نجوم`;
  }
  return `Hello ${who} 👋

We would like to inform you about your new invoice:

📅 Invoice Date: ${date}${p.invoiceTime ? `\n🕐 Invoice Time: ${p.invoiceTime}` : ""}
🧾 Invoice Number: ${p.invoiceNumber}
💵 Current Invoice Amount: ${p.amount.toFixed(2)} SAR
📊 Total Outstanding Balance: ${p.totalDue.toFixed(2)} SAR
${p.imageUrl ? `\n🔗 View Invoice:\n${p.imageUrl}\n` : ""}
⚠️ Important Notice: If you have any objections regarding this invoice, please notify us within 7 days from the invoice date (before ${deadline})

Thank you for your business 🙏
Najoom Market`;
}

export function paymentMessage(p: {
  language: Language;
  name: string;
  nameAr: string | null;
  amount: number;
  paymentDate: string;
  remainingDue: number;
}): string {
  const who = nameFor(p.language, p.name, p.nameAr);
  const date = formatDay(p.paymentDate);
  if (p.language === "arabic") {
    return `السلام عليكم ${who} 👋

شكراً لكم على الدفع ✅

📅 تاريخ الدفع: ${date}
💵 المبلغ المستلم: ${p.amount.toFixed(2)} ريال
📊 الرصيد المتبقي: ${p.remainingDue.toFixed(2)} ريال

${p.remainingDue > 0 ? "⚠️ يرجى ملاحظة أنه لا يزال هناك رصيد مستحق." : "🎉 تم تسديد جميع المستحقات. شكراً لكم!"}

سوق نجوم 🙏`;
  }
  return `Hello ${who} 👋

Thank you for your payment ✅

📅 Payment Date: ${date}
💵 Amount Received: ${p.amount.toFixed(2)} SAR
📊 Remaining Balance: ${p.remainingDue.toFixed(2)} SAR

${p.remainingDue > 0 ? "⚠️ Please note there is still an outstanding balance." : "🎉 Your account is now fully paid. Thank you!"}

Najoom Market 🙏`;
}

export function reminderMessage(p: {
  language: Language;
  name: string;
  nameAr: string | null;
  totalDue: number;
  unpaidCount: number;
  oldestUnpaidDate: string | null;
}): string {
  const who = nameFor(p.language, p.name, p.nameAr);
  const oldest = p.oldestUnpaidDate ? formatDay(p.oldestUnpaidDate) : "";
  if (p.language === "arabic") {
    return `السلام عليكم ${who} 👋

نود تذكيركم بالمستحقات المتأخرة:

📊 إجمالي الرصيد المستحق: ${p.totalDue.toFixed(2)} ريال
🧾 عدد الفواتير غير المسددة: ${p.unpaidCount}
${oldest ? `📅 أقدم فاتورة: ${oldest}` : ""}

نرجو منكم التكرم بتسوية المبالغ المستحقة في أقرب وقت ممكن.

شكراً لتعاونكم 🙏
سوق نجوم`;
  }
  return `Hello ${who} 👋

This is a friendly reminder about your outstanding balance:

📊 Total Outstanding Balance: ${p.totalDue.toFixed(2)} SAR
🧾 Number of Unpaid Invoices: ${p.unpaidCount}
${oldest ? `📅 Oldest Invoice: ${oldest}` : ""}

We kindly request you to settle the outstanding amount at your earliest convenience.

Thank you for your cooperation 🙏
Najoom Market`;
}

export function whatsappUrl(phone: string, message: string): string {
  return `https://wa.me/${formatSaudiPhone(phone)}?text=${encodeURIComponent(message)}`;
}
