"""Masks customer PII before text is sent to an LLM."""

import re

_I = re.IGNORECASE

# Speech-to-text sometimes writes digits as words ("four two one zero ..."), in
# English, Roman Urdu or Urdu script. Runs worth four or more digits are turned into
# digits first so every rule below sees them. Shorter runs ("one or two") stay as words.
_SPOKEN_DIGITS = {
    "zero": "0",
    "oh": "0",
    "one": "1",
    "two": "2",
    "three": "3",
    "four": "4",
    "five": "5",
    "six": "6",
    "seven": "7",
    "eight": "8",
    "nine": "9",
    "sifar": "0",
    "ek": "1",
    "do": "2",
    "teen": "3",
    "char": "4",
    "chaar": "4",
    "panch": "5",
    "paanch": "5",
    "chay": "6",
    "chhe": "6",
    "chhay": "6",
    "saat": "7",
    "aath": "8",
    "nau": "9",
    "صفر": "0",
    "ایک": "1",
    "دو": "2",
    "تین": "3",
    "چار": "4",
    "پانچ": "5",
    "چھ": "6",
    "سات": "7",
    "آٹھ": "8",
    "نو": "9",
}
_SPOKEN_WORD = "(?:" + "|".join(sorted(_SPOKEN_DIGITS, key=len, reverse=True)) + ")"
_SPOKEN_TOKEN = rf"(?:(?:double|triple)\s+)?{_SPOKEN_WORD}"
_SPOKEN_RUN = re.compile(rf"(?<!\w){_SPOKEN_TOKEN}(?:[\s,\-]+{_SPOKEN_TOKEN})+(?!\w)", _I)
_SPOKEN_TOKEN_RE = re.compile(rf"(?<!\w)(?:(double|triple)\s+)?({_SPOKEN_WORD})(?!\w)", _I)


def _spoken_to_digits(match: re.Match) -> str:
    digits = []
    for repeat, word in _SPOKEN_TOKEN_RE.findall(match.group(0)):
        count = {"double": 2, "triple": 3}.get(repeat.lower(), 1)
        digits.append(_SPOKEN_DIGITS[word.lower()] * count)
    number = "".join(digits)
    return number if len(number) >= 4 else match.group(0)


# Words a customer puts between the keyword and the value: "my PIN number is 1234",
# "CNIC: 42101-...", "mera pin 1234 hai", "CNIC last 4 digits 4321".
_FILLER = (
    r"(?:\s*(?:is|was|are|hai|hain|number|نمبر|no\.?|num|code|of|my|ending(?:\s+(?:in|with))?|"
    r"(?:last|first)\s+(?:\d|three|four|five|six)(?:\s+digits?)?|#|:|=|-)\s*){0,5}\s*"
)

# Digits optionally grouped by a single space or dash, as STT and typing produce them.
_GROUPED_DIGITS = r"\d(?:[ \-]?\d){{{lo},{hi}}}(?!\d)"

_MONTH = (
    r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|"
    r"aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
)
_DATE = (
    r"(?:\d{1,2}[/\-. ]\d{1,2}[/\-. ]\d{2,4}"
    r"|\d{4}[/\-.]\d{1,2}[/\-.]\d{1,2}"
    rf"|\d{{1,2}}(?:st|nd|rd|th)?(?:\s+of)?\s+{_MONTH}\.?,?\s+\d{{2,4}}"
    rf"|{_MONTH}\.?\s+\d{{1,2}}(?:st|nd|rd|th)?,?\s+\d{{2,4}})"
)

# Up to three words of a name. Stops at punctuation, digits and Roman Urdu "hai".
_NAME = r"[^\W\d_][\w'\-]*(?:\s+(?!(?:hai|he|ha|and|aur|ہے|اور)\b)[^\W\d_][\w'\-]*){0,2}"


_CVV = r"cvv2?|cvc2?|cvn|card verification (?:value|code)|security code"
_SPOKEN_CVV = (
    rf"(?:{_SPOKEN_TOKEN}(?:[\s,\-]+{_SPOKEN_TOKEN}){{2}}|triple\s+{_SPOKEN_WORD}"
    rf"|double\s+{_SPOKEN_WORD}[\s,\-]+{_SPOKEN_WORD}|{_SPOKEN_WORD}[\s,\-]+double\s+{_SPOKEN_WORD})(?!\w)"
)
_OTP = r"otp|one[ \-]time (?:password|pin|code)|verification code|او ٹی پی"
_PIN = r"(?:atm |debit card |credit card |card |login )?(?:m|t)?pin|passcode|پن(?: کوڈ)?"


def _value_first_rule(keyword: str, value: str, label: str):
    """Mask ``value`` when it comes before ``keyword``: "1234 is my pin", "1234 mera pin hai"."""
    return (
        re.compile(rf"(?<!\d){value}(?=\s+(?:is\s+my\s+(?:{keyword})\b|(?:mera|meri)\s+(?:{keyword})\s+hai\b))", _I),
        f"[{label}]",
    )


def _keyword_rule(keyword: str, value: str, label: str):
    """Mask ``value`` when it follows ``keyword``; the keyword itself is kept."""
    return (
        re.compile(rf"(\b(?:{keyword})\b{_FILLER})(?:{value})", _I),
        rf"\g<1>[{label}]",
    )


_KEYWORD_RULES = [
    # A CVV has only three digits, too few for the spoken-digits step above.
    _keyword_rule(_CVV, _SPOKEN_CVV, "CVV"),
    _value_first_rule(_CVV, _GROUPED_DIGITS.format(lo=2, hi=3), "CVV"),
    _value_first_rule(_OTP, _GROUPED_DIGITS.format(lo=3, hi=7), "OTP"),
    _value_first_rule(_PIN, _GROUPED_DIGITS.format(lo=3, hi=7), "PIN"),
    _keyword_rule(
        _CVV,
        _GROUPED_DIGITS.format(lo=2, hi=3),
        "CVV",
    ),
    _keyword_rule(
        rf"(?:{_OTP})(?:\s+(?:aya|aaya|mila))?",
        _GROUPED_DIGITS.format(lo=3, hi=7),
        "OTP",
    ),
    _keyword_rule(
        _PIN,
        _GROUPED_DIGITS.format(lo=3, hi=7),
        "PIN",
    ),
    _keyword_rule(
        r"cnic|nicop|nic|(?:national )?identity card|id card|shanakhti card|شناختی کارڈ",
        _GROUPED_DIGITS.format(lo=3, hi=14),
        "CNIC",
    ),
    _keyword_rule(
        r"ssn|social security",
        _GROUPED_DIGITS.format(lo=3, hi=10),
        "SSN",
    ),
    _keyword_rule(
        r"cif|customer information file|customer id",
        r"[a-z]{0,3}\d(?:[ \-]?[a-z0-9]){3,15}\b",
        "CIF",
    ),
    _keyword_rule(
        r"passport|پاسپورٹ",
        r"(?:[a-z]{1,2}[ \-]?)?\d(?:[ \-]?\d){5,9}\b",
        "PASSPORT_NUMBER",
    ),
    _keyword_rule(
        r"account (?:number|no\.?|num)|acct(?: no\.?)?|a/c(?: no\.?)?|اکاؤنٹ نمبر|اکاونٹ نمبر|کھاتہ نمبر",
        _GROUPED_DIGITS.format(lo=5, hi=23),
        "ACCOUNT_NUMBER",
    ),
    _keyword_rule(
        r"card (?:number|no\.?|num)|card(?=\s+ending\b)|کارڈ نمبر",
        _GROUPED_DIGITS.format(lo=3, hi=18),
        "CARD_NUMBER",
    ),
    _keyword_rule(
        r"date of birth|d\.?o\.?b\.?|birth ?date|birthday|born(?: on)?|tareekh[ \-]e[ \-]p(?:e|ai)daish|تاریخ پیدائش",
        _DATE,
        "DATE_OF_BIRTH",
    ),
    # English names need a connector ("maiden name is X") so "what is my mother's
    # maiden name used for" stays intact; Roman Urdu puts the name before "hai".
    (
        re.compile(
            r"(\b(?:mother'?s?\s+(?:maiden\s+)?name|maiden\s+name)\s*(?:is|was|:|=|-)\s*)" + _NAME,
            _I,
        ),
        r"\g<1>[MAIDEN_NAME]",
    ),
    (
        re.compile(
            r"(\b(?:(?:walida|maa|ammi|amma|mother)\s+ka\s+(?:naam|name)|(?:والدہ|ماں|امی)\s+کا\s+نام)\s*(?:hai\s+|ہے\s+)?)"
            + _NAME,
            _I,
        ),
        r"\g<1>[MAIDEN_NAME]",
    ),
    # Security-question answers are usually the maiden name or similar personal facts.
    (
        re.compile(
            r"(\b(?:security|secret)\s+(?:question\s+)?answer\s*(?:is|was|:|=|-)\s*)" + _NAME,
            _I,
        ),
        r"\g<1>[SECURITY_ANSWER]",
    ),
    (
        re.compile(
            r"(\b(?:security|secret)\s+(?:question|sawal)\s+(?:ka|ki)\s+jawab\s*(?:hai\s+)?)" + _NAME,
            _I,
        ),
        r"\g<1>[SECURITY_ANSWER]",
    ),
]

_FORMAT_RULES = [
    # Pakistani IBAN: PK + 2 check digits + 4-letter bank code + 16 digits.
    (
        re.compile(r"\bPK\d{2}[ \-]?[a-z]{4}(?:[ \-]?\d){16}(?!\d)", _I),
        "[IBAN]",
    ),
    # Other IBANs, only in their compact upper-case form to avoid eating words.
    (re.compile(r"\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b"), "[IBAN]"),
    # Pakistani passport: two letters + seven digits.
    (re.compile(r"\b[a-z]{2}\d{7}\b", _I), "[PASSPORT_NUMBER]"),
    (re.compile(r"(?<!\d)\d{3}-\d{2}-\d{4}(?!\d)"), "[SSN]"),
]

# Ten or more digits, optionally grouped. Shorter runs are amounts, dates or
# limits and stay readable unless a keyword rule above caught them.
_DIGIT_RUN = re.compile(r"(?<![\w])\d(?:[ \-]?\d){9,}(?![\w])")

# Mobile numbers and the business UAN (e.g. 042-111-000-777) are not in scope and the
# model needs the helpline intact to answer questions about it.
_PHONE = re.compile(r"(?:0|92|0092)3\d{9}|0\d{2}111\d{6}")


def _luhn_ok(digits: str) -> bool:
    total = 0
    for i, ch in enumerate(reversed(digits)):
        n = int(ch)
        if i % 2:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


def _classify_digit_run(match: re.Match) -> str:
    raw = match.group(0)
    # int() normalises Urdu/Arabic-Indic digits to ASCII.
    digits = "".join(str(int(ch)) for ch in raw if ch.isdigit())
    if _PHONE.fullmatch(digits):
        return raw
    if len(digits) == 13:
        return "[CNIC]"
    if 13 <= len(digits) <= 19 and _luhn_ok(digits):
        return "[CARD_NUMBER]"
    return "[ACCOUNT_NUMBER]"


def mask_pii(text: str) -> str:
    """Return ``text`` with customer PII replaced by ``[LABEL]`` placeholders."""
    if not text or not isinstance(text, str):
        return text
    text = _SPOKEN_RUN.sub(_spoken_to_digits, text)
    for pattern, replacement in _KEYWORD_RULES:
        text = pattern.sub(replacement, text)
    for pattern, replacement in _FORMAT_RULES:
        text = pattern.sub(replacement, text)
    return _DIGIT_RUN.sub(_classify_digit_run, text)
