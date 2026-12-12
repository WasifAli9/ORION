"""Private-data cases from the Orion-1 masking suite."""

import pytest

from orion.pii import mask_pii

MUST_MASK = [
    "my CNIC is 35202-1234567-1",
    "cnic 3520212345671 hai",
    "mera shanakhti card number 35202 1234567 1 hai",
    "my ssn is 123-45-6789",
    "my IBAN is PK36SCBL0123456789012345",
    "IBAN PK36 SCBL 0123 4567 8901 2345 mein paise bhejo",
    "card number 4111 1111 1111 1111 block kar do",
    "4111111111111111",
    "my account number is 0123456789012",
    "a/c no: 12345678",
    "mera account number 0312 3456 7890 1234 hai",
    "CIF number is 12345678",
    "my customer id is AB12345",
    "passport number AB1234567",
    "DOB 12/05/1990",
    "my date of birth is 12 March 1990",
    "born on March 12, 1990",
    "تاریخ پیدائش ۱۲/۰۵/۱۹۹۰",
    "my mother's maiden name is Ayesha Khan and I want to reset",
    "walida ka naam Fatima Bibi hai",
    "والدہ کا نام فاطمہ ہے",
    "CVV 123",
    "my cvc is 4567",
    "my OTP is 456789",
    "mera pin 1234 hai",
    "MPIN: 9 8 7 6",
    "میرا پن ۱۲۳۴ ہے",
    "او ٹی پی 5678",
    "my pin is four three two one",
    "mera otp paanch aath teen nau ek do hai",
    "my card number is four five three nine one four eight eight zero three four three six four six seven",
    "میرا پن چار تین دو ایک ہے",
    "my security answer is Tommy",
    "security question ka jawab Lahore hai",
    "0123456789 mein paise bhejo",
    "12345678901 ka statement chahiye",
    "my passport is ab 1234567",
    "meri tareekh e paidaish 12-05-1990 hai",
    "123 is my cvv",
    "otp aya hai 5678 please",
    "1234 is my pin",
    "cvv eight three seven",
    "pin double four triple seven",
    "1234 mera pin hai",
    "482913 is my otp",
    "my cvv is eight three seven",
    "cvv double four seven",
    "cvv seven double four",
    "my cvv is triple seven",
]

MUST_KEEP = [
    "I want to transfer 50000 to my brother",
    "what is the profit rate on 1000000 PKR",
    "call 021 111 06 06 06",
    "my number is 0300 1234567",
    "transactions on 12/05/2024",
    "how do I reset my pin?",
    "OTP nahi aa raha",
    "is mother's maiden name required for verification?",
    "what is my mother's name used for?",
    "account balance kitna hai",
    "gold card annual fee 2500",
    "I was born in 1990 and want a youth account",
    "account ka balance 100000 hai",
    "what documents do I need, CNIC copy?",
    "[SECURITY_ANSWER]",
    "my number is 03001234567",
    "call +92 300 1234567",
    "UAN 021-111-06-06-06",
    "mujhe ek do din mein card chahiye",
    "kar do please, one or two cards",
    "what is a security answer used for?",
    "I paid 500 my pin is not working",
    "cvv do teen din se kaam nahi kar raha",
    "one double two",
    "my passport expires in 2027",
]


@pytest.mark.atc("ATC-23", "FR19.3, SEC-10")
@pytest.mark.parametrize("text", MUST_MASK)
def test_private_data_is_masked(text):
    masked = mask_pii(text)
    assert masked != text and "[" in masked
    assert mask_pii(masked) == masked


@pytest.mark.atc("ATC-24", "FR19.3")
@pytest.mark.parametrize("text", MUST_KEEP)
def test_ordinary_text_is_kept(text):
    assert mask_pii(text) == text
