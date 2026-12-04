import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import botkasse as bk


class TestBotkasse(unittest.TestCase):
    def setUp(self):
        # ":memory:" lager en midlertidig database som forsvinner etter testen
        self.conn = bk.connect(":memory:")
        bk.add_member(self.conn, "Ola")
        bk.add_member(self.conn, "Kari")
        bk.add_rule(self.conn, "For sent", 20)

    def tearDown(self):
        self.conn.close()

    def saldo(self, navn):
        for r in bk.balances(self.conn):
            if r["name"] == navn:
                return r["bøter"] - r["betalt"]

    def test_bot_og_betaling(self):
        bk.give_fine(self.conn, "Ola", "For sent")
        bk.give_fine(self.conn, "Ola", "For sent", "45 min!")
        self.assertEqual(self.saldo("Ola"), 40)
        bk.pay(self.conn, "Ola", 25)
        self.assertEqual(self.saldo("Ola"), 15)
        self.assertEqual(self.saldo("Kari"), 0)

    def test_navn_er_ikke_storebokstavsensitive(self):
        bk.give_fine(self.conn, "ola", "for sent")
        self.assertEqual(self.saldo("Ola"), 20)

    def test_ukjent_medlem_gir_feil(self):
        with self.assertRaises(bk.BotkasseFeil):
            bk.give_fine(self.conn, "Per", "For sent")

    def test_duplikat_medlem_gir_feil(self):
        with self.assertRaises(bk.BotkasseFeil):
            bk.add_member(self.conn, "Ola")

    def test_negativt_beløp_gir_feil(self):
        with self.assertRaises(bk.BotkasseFeil):
            bk.pay(self.conn, "Ola", -10)

    def test_endret_regel_påvirker_ikke_gamle_bøter(self):
        bk.give_fine(self.conn, "Kari", "For sent")
        self.conn.execute("UPDATE rules SET amount = 100 WHERE name = 'For sent'")
        self.assertEqual(self.saldo("Kari"), 20)


if __name__ == "__main__":
    unittest.main()
