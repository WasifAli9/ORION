export function cloneSample(value) {
  return JSON.parse(JSON.stringify(value))
}

export const PERIODS = {
  today: {
    conversations: 18,
    sessions: 3,
    escalations: 2,
    turns: { positive: 22, neutral: 16, negative: 8 },
  },
  week: {
    conversations: 96,
    sessions: 4,
    escalations: 9,
    turns: { positive: 120, neutral: 98, negative: 36 },
  },
  month: {
    conversations: 412,
    sessions: 5,
    escalations: 33,
    turns: { positive: 510, neutral: 390, negative: 122 },
  },
  custom: {
    conversations: 40,
    sessions: 2,
    escalations: 4,
    turns: { positive: 48, neutral: 30, negative: 14 },
  },
}

export const ACTIVE_SESSIONS = [
  { id: 'S-18', channel: 'web', intent: 'billing', sentiment: 'neutral', seconds: 186 },
  { id: 'S-19', channel: 'phone', intent: 'outage', sentiment: 'negative', seconds: 94 },
  { id: 'S-20', channel: 'web', intent: 'packages', sentiment: 'positive', seconds: 41 },
]

const billingEvidence = {
  sources: [{ title: 'Fee schedule 2026', score: '0.86', section: 'Late fee' }],
  claims: [{ text: 'Late fee is Rs 150 after the 15th', outcome: 'supported' }],
  recovery: 'none',
  confidence: '0.84',
  timings: 'retrieval 140 ms · verification 80 ms',
}

function answer(intent) {
  const copy = {
    billing: {
      customer: { en: 'What is the late fee?', ur: 'لیٹ فیس کتنی ہے؟' },
      agent: {
        en: 'A late fee of Rs 150 is added to bills paid after the 15th. Source: Fee schedule 2026.',
        ur: '15 تاریخ کے بعد ادا کیے گئے بل پر 150 روپے لیٹ فیس شامل ہوتی ہے۔ ماخذ: فیس شیڈول 2026۔',
      },
      evidence: billingEvidence,
    },
    packages: {
      customer: { en: 'What does the home package include?', ur: 'ہوم پیکج میں کیا شامل ہے؟' },
      agent: {
        en: 'The sample home package is answered from the package sheet. This preview does not invent a price.',
        ur: 'نمونہ ہوم پیکج کا جواب پیکج شیٹ سے آتا ہے۔ یہ پیش منظر قیمت خود سے نہیں بناتا۔',
      },
      evidence: {
        sources: [{ title: 'Package sheet', score: '0.81', section: 'Home' }],
        claims: [{ text: 'Home package details', outcome: 'supported' }],
        recovery: 'none',
        confidence: '0.79',
        timings: 'retrieval 160 ms · verification 90 ms',
      },
    },
    outage: {
      customer: { en: 'Is there an outage in G-10?', ur: 'جی-10 میں بندش ہے؟' },
      agent: {
        en: 'I cannot confirm an outage for G-10 from the notices that are active.',
        ur: 'فعال نوٹسوں سے جی-10 کی بندش کی تصدیق نہیں ہو سکی۔',
      },
      evidence: {
        sources: [{ title: 'Outage notices', score: '0.42', section: 'Islamabad' }],
        claims: [{ text: 'G-10 is in an outage', outcome: 'insufficient' }],
        recovery: 'abstain',
        confidence: '0.38',
        timings: 'retrieval 150 ms · verification 70 ms',
      },
    },
    human: {
      customer: { en: 'Please connect me to a person.', ur: 'مجھے کسی شخص سے جوڑ دیں۔' },
      agent: {
        en: 'I am an AI assistant. I have asked a support operator to take this chat.',
        ur: 'میں ایک اے آئی معاون ہوں۔ میں نے ایک سپورٹ آپریٹر سے یہ چیٹ سنبھالنے کو کہا ہے۔',
      },
      evidence: {
        sources: [],
        claims: [],
        recovery: 'escalate',
        confidence: '0.91',
        timings: 'intent 40 ms',
      },
    },
  }
  return copy[intent]
}

const INTENTS = ['billing', 'packages', 'outage', 'human']
const OUTCOMES = ['answered', 'answered', 'abstained', 'escalated']
const SENTIMENTS = ['neutral', 'positive', 'negative', 'neutral']
const CHANNELS = ['web', 'phone']

function buildConversations() {
  const rich = [
    {
      id: 'C-2401',
      channel: 'web',
      intent: 'billing',
      outcome: 'answered',
      sentiment: 'neutral',
      start: '2026-12-07',
      clock: '14:10',
      duration: '6 min',
      phone: '',
      email: 'sara.sample@example.com',
      assigned: null,
      consented: false,
      retained: true,
    },
    {
      id: 'C-2402',
      channel: 'phone',
      intent: 'outage',
      outcome: 'abstained',
      sentiment: 'negative',
      start: '2026-12-06',
      clock: '18:22',
      duration: '4 min',
      phone: '03001234521',
      email: '',
      assigned: 'operator@sample.orion',
      consented: true,
      retained: true,
    },
    {
      id: 'C-2403',
      channel: 'web',
      intent: 'human',
      outcome: 'escalated',
      sentiment: 'negative',
      start: '2026-12-05',
      clock: '11:04',
      duration: '9 min',
      phone: '',
      email: 'ali.sample@example.com',
      assigned: null,
      consented: false,
      retained: true,
    },
  ]

  const filler = Array.from({ length: 25 }, (_, index) => {
    const intent = INTENTS[index % INTENTS.length]
    const day = String((index % 27) + 1).padStart(2, '0')
    return {
      id: `C-24${String(index + 10).padStart(2, '0')}`,
      channel: CHANNELS[index % CHANNELS.length],
      intent,
      outcome: OUTCOMES[index % OUTCOMES.length],
      sentiment: SENTIMENTS[index % SENTIMENTS.length],
      start: `2026-11-${day}`,
      clock: '09:30',
      duration: `${(index % 8) + 2} min`,
      phone: CHANNELS[index % CHANNELS.length] === 'phone' ? `03001110${String(index).padStart(3, '0')}` : '',
      email: CHANNELS[index % CHANNELS.length] === 'web' ? `guest${index}.sample@example.com` : '',
      assigned: null,
      consented: index % 5 === 0,
      retained: index % 11 !== 0,
    }
  })

  return [...rich, ...filler].map((row) => {
    const script = answer(row.intent)
    return {
      ...row,
      turns: [
        { speaker: 'customer', at: '00:12', text: script.customer },
        { speaker: 'agent', at: '00:28', text: script.agent, evidence: script.evidence },
      ],
    }
  })
}

export const CONVERSATIONS = buildConversations()

export const ESCALATIONS = [
  {
    id: 'E-301',
    ref: 'C-2403',
    channel: 'web',
    trigger: 'human',
    priority: 'high',
    status: 'waiting',
    at: '11:06',
    owner: '',
    attempts: 0,
    summary: {
      en: 'The customer asked for a person after a bill question. No answer was confirmed beyond the fee line.',
      ur: 'گاہک نے بل کے سوال کے بعد انسان مانگا۔ فیس والی سطر کے علاوہ کوئی جواب تصدیق شدہ نہیں۔',
    },
  },
  {
    id: 'E-302',
    ref: 'C-2402',
    channel: 'phone',
    trigger: 'negative',
    priority: 'normal',
    status: 'waiting',
    at: '18:26',
    owner: '',
    attempts: 1,
    summary: {
      en: 'Phone caller asked about G-10. ORION abstained and offered a callback. One callback attempt is already recorded.',
      ur: 'فون کرنے والے نے جی-10 پوچھا۔ ORION نے تصدیق نہ کی اور واپسی کال کی پیشکش کی۔ ایک کوشش درج ہے۔',
    },
  },
  {
    id: 'E-303',
    ref: 'C-2414',
    channel: 'web',
    trigger: 'unresolved',
    priority: 'normal',
    status: 'accepted',
    at: '09:12',
    owner: 'operator@sample.orion',
    attempts: 0,
    summary: {
      en: 'Three turns stayed unresolved. The sample operator already accepted this case.',
      ur: 'تین باریاں حل نہ ہوئیں۔ نمونہ آپریٹر یہ کیس پہلے ہی قبول کر چکا ہے۔',
    },
  },
  {
    id: 'E-304',
    ref: 'C-2420',
    channel: 'phone',
    trigger: 'verify',
    priority: 'high',
    status: 'waiting',
    at: '16:40',
    owner: '',
    attempts: 3,
    summary: {
      en: 'A claim failed verification after the one allowed retry. Three callback attempts are already used.',
      ur: 'ایک دعویٰ اجازت شدہ دوبارہ کوشش کے بعد تصدیق میں ناکام رہا۔ تین واپسی کال کی کوششیں استعمال ہو چکی ہیں۔',
    },
  },
]

export const LIVE_CALLS = [
  {
    id: 'P-11',
    caller: '0300••••521',
    started: '14:02',
    seconds: 128,
    state: 'listening',
    intent: 'billing',
    turns: [
      { who: 'caller', text: { en: 'I want the late fee amount.', ur: 'مجھے لیٹ فیس کی رقم بتائیں۔' } },
      { who: 'agent', text: { en: 'I am ORION, an AI assistant. I am checking the fee schedule.', ur: 'میں ORION ہوں، ایک اے آئی معاون۔ فیس شیڈول دیکھ رہا ہوں۔' } },
    ],
  },
  {
    id: 'P-12',
    caller: '0321••••118',
    started: '14:08',
    seconds: 46,
    state: 'speaking',
    intent: 'packages',
    turns: [
      { who: 'caller', text: { en: 'Which home package do I have?', ur: 'میرا کون سا ہوم پیکج ہے؟' } },
      { who: 'agent', text: { en: 'I can only answer from the package sheet loaded for this sample.', ur: 'میں صرف اس نمونے کے پیکج شیٹ سے جواب دے سکتا ہوں۔' } },
    ],
  },
]

export const DOCUMENTS = [
  {
    id: 'doc-fees',
    title: 'Fee schedule 2026.pdf',
    type: 'PDF',
    size: 245760,
    status: 'Active',
    version: 2,
    uploader: 'Sample administrator',
    uploaded: '2026-11-02',
    checksum: 'sample-fee-v2',
    versions: [
      { n: 2, status: 'Active', date: '2026-11-02', checksum: 'sample-fee-v2' },
      { n: 1, status: 'Archived', date: '2026-08-14', checksum: 'sample-fee-v1' },
    ],
    chunks: [
      { section: 'Late fee', text: 'A late fee of Rs 150 is added to bills paid after the 15th.' },
      { section: 'Due date', text: 'The sample due date in this file is the 15th of each month.' },
    ],
  },
  {
    id: 'doc-packages',
    title: 'Package sheet.md',
    type: 'Markdown',
    size: 18432,
    status: 'Active',
    version: 1,
    uploader: 'Sample administrator',
    uploaded: '2026-10-19',
    checksum: 'sample-pack-v1',
    versions: [{ n: 1, status: 'Active', date: '2026-10-19', checksum: 'sample-pack-v1' }],
    chunks: [{ section: 'Home', text: 'Sample home package. Prices in this preview are not a live tariff.' }],
  },
  {
    id: 'doc-outage',
    title: 'Outage notices.pdf',
    type: 'PDF',
    size: 98304,
    status: 'Failed',
    version: 3,
    uploader: 'Sample administrator',
    uploaded: '2026-12-01',
    checksum: 'sample-outage-v3',
    versions: [
      { n: 3, status: 'Failed', date: '2026-12-01', checksum: 'sample-outage-v3' },
      { n: 2, status: 'Active', date: '2026-09-03', checksum: 'sample-outage-v2' },
    ],
    chunks: [{ section: 'Islamabad', text: 'Sample notice. No G-10 outage is listed.' }],
  },
]

export const LIVE_CHATS = [
  {
    id: 'L-1',
    customer: { en: 'Sample web customer', ur: 'نمونہ ویب گاہک' },
    status: 'waiting',
    messages: [
      { from: 'customer', text: { en: 'I need a person to look at my bill.', ur: 'میرا بل کوئی شخص دیکھے۔' } },
      {
        from: 'agent',
        text: {
          en: 'You are talking to ORION, an AI assistant. A support operator has been requested.',
          ur: 'آپ ORION سے بات کر رہے ہیں، جو ایک اے آئی معاون ہے۔ سپورٹ آپریٹر کو بلایا گیا ہے۔',
        },
      },
    ],
    notes: [],
  },
  {
    id: 'L-2',
    customer: { en: 'Sample package question', ur: 'نمونہ پیکج سوال' },
    status: 'ai',
    messages: [
      { from: 'customer', text: { en: 'Can you confirm my package name?', ur: 'کیا آپ میرے پیکج کا نام تصدیق کر سکتے ہیں؟' } },
      {
        from: 'agent',
        text: {
          en: 'I cannot confirm a package name from the active sample sheet.',
          ur: 'فعال نمونہ شیٹ سے پیکج کے نام کی تصدیق نہیں ہو سکی۔',
        },
      },
    ],
    notes: [],
  },
]

export const TREND = [
  { day: '02', web: 12, phone: 4 },
  { day: '03', web: 15, phone: 6 },
  { day: '04', web: 11, phone: 5 },
  { day: '05', web: 18, phone: 7 },
  { day: '06', web: 14, phone: 3 },
  { day: '07', web: 16, phone: 8 },
  { day: '08', web: 10, phone: 4 },
]

export const INTENT_COUNTS = [
  { key: 'billing', count: 28 },
  { key: 'packages', count: 19 },
  { key: 'outage', count: 14 },
  { key: 'human', count: 9 },
]

export const OUTCOME_COUNTS = [
  { key: 'answered', count: 40 },
  { key: 'abstained', count: 12 },
  { key: 'escalated', count: 11 },
  { key: 'callback', count: 7 },
]

export const LATENCY_STAGES = [
  { key: 'vad', ms: 180 },
  { key: 'stt', ms: 420 },
  { key: 'retrieval', ms: 160 },
  { key: 'llm', ms: 510 },
  { key: 'verify', ms: 90 },
  { key: 'tts', ms: 240 },
]

export const DATASETS = [
  { id: 'ds-1', name: 'Sample scenarios 0.3', version: '0.3', items: 80, languages: 'English, Urdu' },
]

export const SNAPSHOTS = ['Knowledge snapshot 2026-11-02']

export const CONFIGS = ['Dense', 'Hybrid', 'Verified RAG']

export const SAMPLE_RUNS = [
  {
    id: 'R-12',
    dataset: 'Sample scenarios 0.3',
    partition: 'development',
    snapshot: 'Knowledge snapshot 2026-11-02',
    scorecard: 'v1',
    configs: ['Dense', 'Hybrid'],
    status: 'Completed',
    done: 80,
    total: 80,
    tuning: false,
  },
  {
    id: 'R-13',
    dataset: 'Sample scenarios 0.3',
    partition: 'held-out',
    snapshot: 'Knowledge snapshot 2026-11-02',
    scorecard: 'v1',
    configs: ['Verified RAG'],
    status: 'Completed',
    done: 80,
    total: 80,
    tuning: false,
  },
]

export const COMPARISON = [
  { config: 'Dense', precision: '0.62', hit: '0.71', mrr: '0.58', grounded: '0.74', hallucination: '0.12', abstain: '0.66', overAbstain: '0.09', task: '0.58', p50: '1.8 s', p90: '3.4 s', p95: '4.1 s', cost: 'sample', n: 80 },
  { config: 'Hybrid', precision: '0.71', hit: '0.80', mrr: '0.66', grounded: '0.81', hallucination: '0.08', abstain: '0.70', overAbstain: '0.07', task: '0.64', p50: '2.0 s', p90: '3.6 s', p95: '4.4 s', cost: 'sample', n: 80 },
  { config: 'Verified RAG', precision: '0.69', hit: '0.78', mrr: '0.64', grounded: '0.88', hallucination: '0.04', abstain: '0.73', overAbstain: '0.11', task: '0.61', p50: '2.2 s', p90: '3.9 s', p95: '4.8 s', cost: 'sample', n: 80 },
]

export const SCORECARDS = [
  {
    id: 'SC-1',
    conversation: 'C-2401',
    doubtful: false,
    model: 'sample-evaluator',
    scorecard: 'v1',
    criteria: [
      { id: 'c1', name: { en: 'Grounded answer', ur: 'دستاویز سے جواب' }, weight: 40, ai: 'Full', human: 'Full', reason: '', evidence: 'Fee schedule 2026 · Late fee' },
      { id: 'c2', name: { en: 'Disclosure', ur: 'اے آئی کا بتانا' }, weight: 20, ai: 'Partial', human: 'Partial', reason: '', evidence: 'Opening line of C-2401' },
      { id: 'c3', name: { en: 'Abstention', ur: 'جواب سے رکنے کا فیصلہ' }, weight: 20, ai: 'NotApplicable', human: 'NotApplicable', reason: '', evidence: 'Not used on this answer' },
    ],
  },
  {
    id: 'SC-2',
    conversation: 'C-2402',
    doubtful: true,
    model: 'sample-evaluator',
    scorecard: 'v1',
    criteria: [
      { id: 'c1', name: { en: 'Grounded answer', ur: 'دستاویز سے جواب' }, weight: 40, ai: 'Fail', human: 'Fail', reason: '', evidence: 'Outage notices · Islamabad' },
      { id: 'c2', name: { en: 'Correct abstention', ur: 'درست اجتناب' }, weight: 30, ai: 'Full', human: 'Partial', reason: 'The abstention was right, but the offer of a callback was easy to miss.', evidence: 'Agent turn 00:28' },
      { id: 'c3', name: { en: 'Disclosure', ur: 'اے آئی کا بتانا' }, weight: 20, ai: 'Full', human: 'Full', reason: '', evidence: 'Opening line of C-2402' },
    ],
  },
]

export const CONFIDENCE_BANDS = [
  { band: '0.0–0.2', n: 8, accuracy: 0.25, error: 0.75 },
  { band: '0.2–0.4', n: 10, accuracy: 0.4, error: 0.6 },
  { band: '0.4–0.6', n: 18, accuracy: 0.61, error: 0.39 },
  { band: '0.6–0.8', n: 24, accuracy: 0.79, error: 0.21 },
  { band: '0.8–1.0', n: 20, accuracy: 0.9, error: 0.1 },
]

export const RELIABILITY = CONFIDENCE_BANDS.map((row) => ({
  band: row.band,
  accuracy: Math.round(row.accuracy * 100),
}))

export const TASK_TOTALS = { successful: 46, partial: 12, failed: 8, escalated: 14 }

export const HIGH_CONFIDENCE_ERRORS = [
  { id: 'C-2418', kind: 'high-wrong', note: { en: 'High confidence, judged incorrect on a fee date.', ur: 'زیادہ اعتماد، فیس کی تاریخ پر غلط قرار۔' } },
  { id: 'C-2422', kind: 'low-right', note: { en: 'Low confidence, judged correct on a package name.', ur: 'کم اعتماد، پیکج کے نام پر درست قرار۔' } },
]

export const THRESHOLDS = [
  { threshold: 0.4, coverage: 92, error: 18 },
  { threshold: 0.5, coverage: 84, error: 14 },
  { threshold: 0.6, coverage: 71, error: 9 },
  { threshold: 0.7, coverage: 58, error: 6 },
  { threshold: 0.8, coverage: 41, error: 4 },
]

export function gradeFactor(grade) {
  if (grade === 'Full') return 1
  if (grade === 'Partial') return 0.5
  if (grade === 'Fail') return 0
  return null
}

export function weightedScore(criteria) {
  const applicable = criteria.filter((item) => gradeFactor(item.human) !== null)
  const weight = applicable.reduce((sum, item) => sum + item.weight, 0)
  if (!weight) return null
  const earned = applicable.reduce((sum, item) => sum + item.weight * gradeFactor(item.human), 0)
  return Math.round((earned / weight) * 1000) / 10
}

export function cohenKappa(pairs) {
  const labels = ['Full', 'Partial', 'Fail', 'NotApplicable']
  const n = pairs.length
  if (!n) return null
  const agree = pairs.filter((pair) => pair.ai === pair.human).length / n
  const expected = labels.reduce((sum, label) => {
    const ai = pairs.filter((pair) => pair.ai === label).length / n
    const human = pairs.filter((pair) => pair.human === label).length / n
    return sum + ai * human
  }, 0)
  if (expected === 1) return 1
  return Math.round(((agree - expected) / (1 - expected)) * 100) / 100
}

export function maskPhone(value) {
  if (!value) return ''
  const digits = value.replace(/\D/g, '')
  if (digits.length < 6) return '••••'
  return `${digits.slice(0, 2)}•• ••• ${digits.slice(-4)}`
}

export function maskEmail(value) {
  if (!value) return ''
  const [name, host] = value.split('@')
  if (!host) return '••••'
  return `${name.slice(0, 1)}•••@${host}`
}
