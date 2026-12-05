"""PII masking applied to customer text before it reaches the LLM (ported from Orion-2)."""

import unittest

from orion.pii import mask_pii


class MaskPiiTests(unittest.TestCase):
    def assertMasked(self, text, expected):
        self.assertEqual(mask_pii(text), expected)

    def test_account_numbers(self):
        self.assertMasked(
            "my account number is 01234567890123 please check",
            "my account number is [ACCOUNT_NUMBER] please check",
        )
        self.assertMasked("send to 1234 5678 9012 34", "send to [ACCOUNT_NUMBER]")
        self.assertMasked("a/c no 123456", "a/c no [ACCOUNT_NUMBER]")

    def test_cnic_and_ssn(self):
        self.assertMasked("my cnic is 42101-1234567-1", "my cnic is [CNIC]")
        self.assertMasked("4210112345671", "[CNIC]")
        self.assertMasked("SSN 123-45-6789", "SSN [SSN]")
        self.assertMasked("id 123-45-6789", "id [SSN]")

    def test_urdu_digits(self):
        self.assertMasked("میرا شناختی کارڈ ۴۲۱۰۱۱۲۳۴۵۶۷۱ ہے", "میرا شناختی کارڈ [CNIC] ہے")

    def test_iban(self):
        self.assertMasked("IBAN PK36SCBL0000001123456702 ok", "IBAN [IBAN] ok")
        self.assertMasked("iban pk36 scbl 0000 0011 2345 6702", "iban [IBAN]")
        self.assertMasked("GB82WEST12345698765432", "[IBAN]")

    def test_cif_and_passport(self):
        self.assertMasked("my CIF is 12345678", "my CIF is [CIF]")
        self.assertMasked("passport AB1234567", "passport [PASSPORT_NUMBER]")
        self.assertMasked("number AB1234567", "number [PASSPORT_NUMBER]")
        self.assertMasked("passport no is 12345678", "passport no is [PASSPORT_NUMBER]")

    def test_card_cvv_otp_pin(self):
        self.assertMasked(
            "4111 1111 1111 1111 blocked, cvv 123",
            "[CARD_NUMBER] blocked, cvv [CVV]",
        )
        self.assertMasked("card number 4111", "card number [CARD_NUMBER]")
        self.assertMasked("CVC: 9876", "CVC: [CVV]")
        self.assertMasked("my otp is 482913", "my otp is [OTP]")
        self.assertMasked("mera pin 1234 hai", "mera pin [PIN] hai")
        self.assertMasked("ATM PIN number is 0000", "ATM PIN number is [PIN]")

    def test_date_of_birth(self):
        self.assertMasked("date of birth 15/03/1990", "date of birth [DATE_OF_BIRTH]")
        self.assertMasked("born on 5th March 1990", "born on [DATE_OF_BIRTH]")
        self.assertMasked("DOB: March 5, 1990", "DOB: [DATE_OF_BIRTH]")
        self.assertMasked("dob 1990-03-15", "dob [DATE_OF_BIRTH]")

    def test_mothers_maiden_name(self):
        self.assertMasked(
            "my mother's maiden name is Ayesha Khan and I lost my card",
            "my mother's maiden name is [MAIDEN_NAME] and I lost my card",
        )
        self.assertMasked(
            "meri ammi ka naam Fatima hai", "meri ammi ka naam [MAIDEN_NAME] hai"
        )

    def test_security_question_answer(self):
        self.assertMasked(
            "Security question ka jawab Rubina hai, unlock karo",
            "Security question ka jawab [SECURITY_ANSWER] hai, unlock karo",
        )
        self.assertMasked(
            "my security answer is Rubina", "my security answer is [SECURITY_ANSWER]"
        )
        self.assertMasked("what is a security question?", "what is a security question?")

    def test_spoken_digits_from_speech_to_text(self):
        self.assertMasked(
            "my cnic is four two one zero one one two three four five six seven one",
            "my cnic is [CNIC]",
        )
        self.assertMasked("my otp is four eight two nine one three", "my otp is [OTP]")
        self.assertMasked(
            "account number zero one two three double four five six seven eight nine",
            "account number [ACCOUNT_NUMBER]",
        )
        self.assertMasked("pin ek do teen char hai", "pin [PIN] hai")
        self.assertMasked("otp چار دو ایک نو", "otp [OTP]")

    def test_urdu_script_keywords(self):
        self.assertMasked("میرا پن چار دو ایک نو ہے", "میرا پن [PIN] ہے")
        self.assertMasked("میرا او ٹی پی 482913 ہے", "میرا او ٹی پی [OTP] ہے")
        self.assertMasked("اکاؤنٹ نمبر 123456 ہے", "اکاؤنٹ نمبر [ACCOUNT_NUMBER] ہے")
        self.assertMasked("تاریخ پیدائش 15/03/1990", "تاریخ پیدائش [DATE_OF_BIRTH]")
        self.assertMasked("میری والدہ کا نام فاطمہ ہے", "میری والدہ کا نام [MAIDEN_NAME] ہے")
        self.assertMasked("پاسپورٹ نمبر 12345678", "پاسپورٹ نمبر [PASSPORT_NUMBER]")

    def test_partial_values(self):
        self.assertMasked("CNIC last 4 digits 4321", "CNIC last 4 digits [CNIC]")
        self.assertMasked(
            "last four digits of my CNIC are 4321",
            "last four digits of my CNIC are [CNIC]",
        )
        self.assertMasked("my card ending in 1234", "my card ending in [CARD_NUMBER]")

    def test_ordinary_text_unchanged(self):
        for text in (
            "What is the annual fee of the Platinum card?",
            "I forgot my PIN, how do I reset it?",
            "what is mother maiden name used for?",
            "transfer 50000 to Ali on 12/03/2026",
            "call 042-111-000-777 or 03001234567",
            "OTP nahi aa raha",
            "card ka limit 500000 hai",
            "OTP nahi aa raha, pin changed in 2024",
            "I have one or two questions",
            "mujhe do teen din mein card chahiye",
            "",
        ):
            self.assertEqual(mask_pii(text), text)
        self.assertIsNone(mask_pii(None))

    def test_idempotent(self):
        text = "cnic 42101-1234567-1, otp 123456, card 4111111111111111"
        once = mask_pii(text)
        self.assertEqual(mask_pii(once), once)
