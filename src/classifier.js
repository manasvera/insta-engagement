// Genuine-intent classifier for @aisha.insurance comments and DMs.
// Drops emoji/praise noise; queues insurance intent as urgent/hot/question.

const URGENT = [
  /claim\s*(reject|rejected|nahi|nhi|stuck|problem)/i,
  /accident/i,
  /chori\s*ho\s*gayi/i,
  /complaint/i,
];

const HOT = [
  /insurance\s*(karwa|karvana|karwana|karna|karana|chahiye)/i,
  /karwa\s*do/i,
  /(renew(al)?|renu)\s*(karna|karwana|karvana|karana|chahiye)?/i,
  /premium\s*(kitna|batao|price)/i,
  /price\s*(kitna|batao)?/i,
  /number\s*(bhejo|do|batao)/i,
  /whatsapp/i,
  /first\s*party/i,
  /third\s*party/i,
  /\b(bike|car)\b.*\b(insurance|policy)\b/i,
];

const QUESTION = [
  /insurance/i,
  /policy/i,
  /claim/i,
  /idv/i,
  /ncb/i,
  /kaise/i,
  /kitna/i,
  /guidance|guide|help/i,
];

const NOISE_ONLY = /^[\s\p{Extended_Pictographic}\p{Emoji_Presentation}❤️🔥👏😍🥰😘🫶🌹🤍!?.]+$/u;
const PRAISE = /^(super|beautiful|nice|great|awesome|wow|ok|okay|thank\s*you|thanks)[\s!.]*$/i;
const SPAM_LINK = /https?:\/\/|www\./i;
const PHONE = /(?:\+?91[\s-]?)?[6-9]\d{9}\b/;
const VEHICLE_PLATE = /\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{3,4}\b/i;

function classify(text) {
  const t = String(text || '').trim();
  if (!t || NOISE_ONLY.test(t) || PRAISE.test(t)) return null;
  if (SPAM_LINK.test(t) && !/insurance|policy|claim/i.test(t)) return null;

  const flags = [];
  if (PHONE.test(t)) flags.push('contains_phone_number');
  if (VEHICLE_PLATE.test(t)) flags.push('contains_vehicle_plate');

  let category = null;
  if (URGENT.some((r) => r.test(t))) category = 'urgent';
  else if (HOT.some((r) => r.test(t)) || flags.length) category = 'hot';
  else if (QUESTION.some((r) => r.test(t))) category = 'question';
  if (!category) return null;

  return { category, flags };
}

const TEMPLATES = {
  hot: 'Bilkul ho jayega 🙏 WhatsApp pe bike number bhej dijiye, main sahi plan aur price bata deti hoon — link bio mein hai.',
  question: 'Bilkul, main guide kar deti hoon 🙏 Thoda detail WhatsApp pe bhej dijiye, main sahi plan samjha deti hoon — link bio mein hai.',
  urgent: 'Samajh gayi, tension mat lijiye 🙏 WhatsApp pe policy aur claim ki detail bhej dijiye, main turant check karke batati hoon — link bio mein hai.',
};

module.exports = { classify, TEMPLATES };
