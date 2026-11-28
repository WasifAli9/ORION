function wait(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

function hasUrduScript(text) {
  return /[\u0600-\u06FF]/.test(text)
}

function isRomanUrdu(text) {
  return /\b(kitna|kitni|mahina|mahine|hai|chahiye|batao|aur)\b/i.test(text)
}

export function classifyTurn(text) {
  const value = text.toLowerCase()
  let intent = 'general'
  if (/late|fee|bill|due|ادائیگی|بل|فیس/.test(value)) intent = 'billing'
  else if (/package|mbps|speed|پیکج/.test(value)) intent = 'packages'
  else if (/student|discount|رعایت|طالب/.test(value)) intent = 'discount'
  else if (/human|person|agent|operator|انسان|شخص|آپریٹر/.test(value)) intent = 'human_request'
  else if (/outage|down|بندش|لوڈ/.test(value)) intent = 'outage'

  let sentiment = 'neutral'
  if (/angry|worst|terrible|refund|complaint|غصہ|برا|شکایت/.test(value)) sentiment = 'negative'
  else if (/thanks|thank you|great|شکریہ|اچھا/.test(value)) sentiment = 'positive'

  return { intent, sentiment }
}

export function wantsHuman(text) {
  return classifyTurn(text).intent === 'human_request'
}

function languageOf(text, locale) {
  if (hasUrduScript(text)) return 'ur'
  if (isRomanUrdu(text)) return 'roman'
  return locale === 'ur' ? 'ur' : 'en'
}

function answerFor(text, locale) {
  const lang = languageOf(text, locale)
  const kind = classifyTurn(text).intent

  if (kind === 'billing') {
    if (lang === 'ur') {
      return {
        text: 'جی ہاں۔ مقررہ تاریخ کے بعد ادائیگی پر 150 روپے لیٹ فیس ہر مہینے کے بل میں شامل ہوتی ہے۔',
        sources: [{ title: 'فیس شیڈول 2026', section: 'دفعہ 3.2' }],
        claimsChecked: 2,
      }
    }
    return {
      text: 'Yes. A late fee of Rs 150 is added to bills paid after the due date on the 15th of each month.',
      sources: [{ title: 'Fee Schedule 2026', section: '§3.2 Late payment' }],
      claimsChecked: 2,
    }
  }

  if (kind === 'packages') {
    if (lang === 'ur') {
      return {
        text: '20 Mbps ہوم پیکج کا ماہانہ چارج 3,999 روپے ہے، ٹیکس شامل ہے۔',
        sources: [{ title: 'ہوم پیکجز', section: '20 Mbps' }],
        claimsChecked: 2,
      }
    }
    if (lang === 'roman') {
      return {
        text: '20 Mbps Home ka monthly charge Rs 3,999 hai, tax shamil hai.',
        sources: [{ title: 'Home Packages', section: '20 Mbps' }],
        claimsChecked: 2,
      }
    }
    return {
      text: 'The 20 Mbps Home package is Rs 3,999 per month, tax included.',
      sources: [{ title: 'Home Packages', section: '20 Mbps' }],
      claimsChecked: 2,
    }
  }

  if (kind === 'discount') {
    if (lang === 'ur') {
      return {
        text: 'موجودہ پالیسیوں میں طالب علم کی رعایت نہیں ملی، اس لیے میں اندازہ نہیں لگاؤں گا۔ کیا میں سپورٹ ایجنٹ سے پوچھوا دوں؟',
        offerEscalation: true,
      }
    }
    return {
      text: 'I could not find a student discount in the current policies, so I will not guess. Shall I ask a support agent to check?',
      offerEscalation: true,
    }
  }

  if (kind === 'outage') {
    if (lang === 'ur') {
      return {
        text: 'شیڈول بندش کسٹمر نوٹس میں ہوتی ہے۔ براہ کرم اپنا علاقہ بتا دیں تاکہ میں وہی نوٹس دیکھ سکوں۔',
      }
    }
    return {
      text: 'Scheduled outages are listed in the customer notice. Tell me your area so I can look for that notice instead of guessing.',
    }
  }

  if (lang === 'ur') {
    return {
      text: 'میں اس کا جواب موجودہ دستاویزات میں نہیں دیکھ پا رہا۔ کیا آپ بل، پیکج، یا بندش کے بارے میں پوچھ رہے ہیں؟',
    }
  }
  return {
    text: 'I cannot see an answer to that in the current documents. Are you asking about a bill, a package, or an outage?',
  }
}

export function declineFollowUp(locale) {
  if (locale === 'ur') {
    return 'ٹھیک ہے۔ میں بل، پیکج یا بندش کے بارے میں دستاویزات سے جواب دے سکتا ہوں۔'
  }
  return 'All right. I can answer from the documents about a bill, a package, or an outage.'
}

export function operatorGreeting(locale) {
  if (locale === 'ur') {
    return 'السلام علیکم۔ میں نے آپ کی گفتگو کا خلاصہ دیکھ لیا ہے۔ بتائیں، میں کیسے مدد کروں؟'
  }
  return 'Hello. I have the summary of this chat. Tell me how I can help.'
}

export function operatorAck(locale) {
  if (locale === 'ur') {
    return 'میں یہ پیغام دیکھ رہا ہوں اور یہی گفتگو آگے بڑھاؤں گا۔'
  }
  return 'I can see that message. I will take it from here.'
}

export async function previewReply(text, locale) {
  await wait(780)
  return answerFor(text, locale)
}
