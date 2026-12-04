#!/usr/bin/env python3
"""
Botkasse – hold styr på bøter i vennegjengen, laget, kollektivet eller klassen.

Alt lagres i en lokal SQLite-database (én fil), så du trenger ingenting
annet enn Python 3.

Eksempler:
    python botkasse.py init --regler regler.eksempel.json
    python botkasse.py medlem legg-til Ola
    python botkasse.py bot gi Ola "For sent"
    python botkasse.py betal Ola 50
    python botkasse.py status
"""

import argparse
import json
import os
import sqlite3
import sys
from datetime import datetime

STANDARD_DB = os.environ.get("BOTKASSE_DB", "botkasse.db")


# ---------------------------------------------------------------------------
# Database
# ---------------------------------------------------------------------------

SCHEMA = """
CREATE TABLE IF NOT EXISTS members (
    id    INTEGER PRIMARY KEY,
    name  TEXT NOT NULL UNIQUE COLLATE NOCASE
);

CREATE TABLE IF NOT EXISTS rules (
    id      INTEGER PRIMARY KEY,
    name    TEXT NOT NULL UNIQUE COLLATE NOCASE,
    amount  INTEGER NOT NULL CHECK (amount > 0)
);

CREATE TABLE IF NOT EXISTS fines (
    id         INTEGER PRIMARY KEY,
    member_id  INTEGER NOT NULL REFERENCES members(id),
    rule_id    INTEGER NOT NULL REFERENCES rules(id),
    amount     INTEGER NOT NULL,          -- lagres her i tilfelle regelen endres senere
    comment    TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payments (
    id         INTEGER PRIMARY KEY,
    member_id  INTEGER NOT NULL REFERENCES members(id),
    amount     INTEGER NOT NULL CHECK (amount > 0),
    created_at TEXT NOT NULL
);
"""


class BotkasseFeil(Exception):
    """Feil som skal vises pent til brukeren (ikke som en lang traceback)."""


def connect(path=STANDARD_DB):
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row          # gjør at vi kan bruke rad["name"]
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(SCHEMA)
    return conn


def now():
    return datetime.now().isoformat(timespec="minutes")


# ---------------------------------------------------------------------------
# Logikk (alle funksjonene tar en databasetilkobling, så de er lette å teste)
# ---------------------------------------------------------------------------

def add_member(conn, name):
    try:
        with conn:
            conn.execute("INSERT INTO members (name) VALUES (?)", (name.strip(),))
    except sqlite3.IntegrityError:
        raise BotkasseFeil(f"{name} er allerede medlem.")


def add_rule(conn, name, amount):
    if amount <= 0:
        raise BotkasseFeil("Beløpet må være større enn 0.")
    try:
        with conn:
            conn.execute("INSERT INTO rules (name, amount) VALUES (?, ?)",
                         (name.strip(), amount))
    except sqlite3.IntegrityError:
        raise BotkasseFeil(f"Regelen «{name}» finnes allerede.")


def load_rules(conn, path):
    """Leser regler fra en JSON-fil: [{"navn": "...", "beløp": 20}, ...]"""
    with open(path, encoding="utf-8") as f:
        rules = json.load(f)
    added = 0
    for rule in rules:
        try:
            add_rule(conn, rule["navn"], int(rule["beløp"]))
            added += 1
        except BotkasseFeil:
            pass  # hopper over regler som finnes fra før
    return added


def _get_id(conn, table, name, label):
    row = conn.execute(f"SELECT id FROM {table} WHERE name = ?", (name,)).fetchone()
    if row is None:
        raise BotkasseFeil(f"Fant ikke {label} «{name}».")
    return row["id"]


def give_fine(conn, member, rule, comment=None):
    member_id = _get_id(conn, "members", member, "medlem")
    rule_row = conn.execute("SELECT id, amount FROM rules WHERE name = ?",
                            (rule,)).fetchone()
    if rule_row is None:
        raise BotkasseFeil(f"Fant ikke regel «{rule}». Se alle med: regel liste")
    with conn:
        conn.execute(
            "INSERT INTO fines (member_id, rule_id, amount, comment, created_at) "
            "VALUES (?, ?, ?, ?, ?)",
            (member_id, rule_row["id"], rule_row["amount"], comment, now()))
    return rule_row["amount"]


def pay(conn, member, amount):
    if amount <= 0:
        raise BotkasseFeil("Beløpet må være større enn 0.")
    member_id = _get_id(conn, "members", member, "medlem")
    with conn:
        conn.execute("INSERT INTO payments (member_id, amount, created_at) "
                     "VALUES (?, ?, ?)", (member_id, amount, now()))


def balances(conn):
    """Returnerer én rad per medlem: navn, antall bøter, sum bøter, betalt, skylder."""
    return conn.execute("""
        SELECT m.name,
               (SELECT COUNT(*)              FROM fines    WHERE member_id = m.id) AS antall,
               (SELECT COALESCE(SUM(amount),0) FROM fines    WHERE member_id = m.id) AS bøter,
               (SELECT COALESCE(SUM(amount),0) FROM payments WHERE member_id = m.id) AS betalt
        FROM members m
    """).fetchall()


def history(conn, limit=10):
    return conn.execute("""
        SELECT f.created_at, m.name AS medlem, r.name AS regel, f.amount, f.comment
        FROM fines f
        JOIN members m ON m.id = f.member_id
        JOIN rules   r ON r.id = f.rule_id
        ORDER BY f.id DESC
        LIMIT ?
    """, (limit,)).fetchall()


# ---------------------------------------------------------------------------
# Utskrift
# ---------------------------------------------------------------------------

def kr(amount):
    return f"{amount:,} kr".replace(",", " ")


def print_status(conn):
    rows = [dict(r) | {"skylder": r["bøter"] - r["betalt"]} for r in balances(conn)]
    if not rows:
        print("Ingen medlemmer ennå. Legg til med: medlem legg-til <navn>")
        return
    rows.sort(key=lambda r: r["skylder"], reverse=True)

    print(f"\n{'#':<3}{'Navn':<16}{'Bøter':>7}{'Sum':>10}{'Betalt':>10}{'Skylder':>10}")
    print("-" * 56)
    for i, r in enumerate(rows, start=1):
        crown = " 👑" if i == 1 and r["skylder"] > 0 else ""
        print(f"{i:<3}{r['name']:<16}{r['antall']:>7}{kr(r['bøter']):>10}"
              f"{kr(r['betalt']):>10}{kr(r['skylder']):>10}{crown}")
    print("-" * 56)
    total_paid = sum(r["betalt"] for r in rows)
    total_owed = sum(r["skylder"] for r in rows)
    print(f"I kassa: {kr(total_paid)}   Utestående: {kr(total_owed)}\n")


def print_rules(conn):
    rules = conn.execute("SELECT name, amount FROM rules ORDER BY amount, name").fetchall()
    if not rules:
        print("Ingen regler ennå. Legg til med: regel legg-til \"<navn>\" <beløp>")
    for r in rules:
        print(f"  {kr(r['amount']):>8}  {r['name']}")


def print_history(conn, limit):
    rows = history(conn, limit)
    if not rows:
        print("Ingen bøter gitt ennå.")
    for r in rows:
        comment = f" – {r['comment']}" if r["comment"] else ""
        print(f"  {r['created_at'].replace('T', ' ')}  {r['medlem']:<12} "
              f"{kr(r['amount']):>7}  {r['regel']}{comment}")


# ---------------------------------------------------------------------------
# Kommandolinje
# ---------------------------------------------------------------------------

def build_parser():
    p = argparse.ArgumentParser(prog="botkasse", description="Botkasse for gjengen 💸")
    p.add_argument("--db", default=STANDARD_DB, help="databasefil (standard: botkasse.db)")
    sub = p.add_subparsers(dest="kommando", required=True)

    init = sub.add_parser("init", help="opprett databasen")
    init.add_argument("--regler", help="JSON-fil med regler å starte med")

    medlem = sub.add_parser("medlem", help="administrer medlemmer")
    msub = medlem.add_subparsers(dest="handling", required=True)
    msub.add_parser("legg-til").add_argument("navn")
    msub.add_parser("liste")

    regel = sub.add_parser("regel", help="administrer regler")
    rsub = regel.add_subparsers(dest="handling", required=True)
    r_add = rsub.add_parser("legg-til")
    r_add.add_argument("navn")
    r_add.add_argument("beløp", type=int)
    rsub.add_parser("liste")

    bot = sub.add_parser("bot", help="gi en bot")
    bsub = bot.add_subparsers(dest="handling", required=True)
    b_give = bsub.add_parser("gi")
    b_give.add_argument("medlem")
    b_give.add_argument("regel")
    b_give.add_argument("-k", "--kommentar")

    betal = sub.add_parser("betal", help="registrer en betaling")
    betal.add_argument("medlem")
    betal.add_argument("beløp", type=int)

    sub.add_parser("status", help="vis hvem som skylder mest")

    hist = sub.add_parser("historikk", help="vis siste bøter")
    hist.add_argument("-n", type=int, default=10, help="antall (standard 10)")
    return p


def main(argv=None):
    args = build_parser().parse_args(argv)
    conn = connect(args.db)
    try:
        if args.kommando == "init":
            print(f"Database klar: {args.db}")
            if args.regler:
                print(f"La til {load_rules(conn, args.regler)} regler fra {args.regler}")
        elif args.kommando == "medlem" and args.handling == "legg-til":
            add_member(conn, args.navn)
            print(f"✔ {args.navn} er lagt til.")
        elif args.kommando == "medlem":
            for r in conn.execute("SELECT name FROM members ORDER BY name"):
                print(f"  {r['name']}")
        elif args.kommando == "regel" and args.handling == "legg-til":
            add_rule(conn, args.navn, args.beløp)
            print(f"✔ Regel lagt til: {args.navn} ({kr(args.beløp)})")
        elif args.kommando == "regel":
            print_rules(conn)
        elif args.kommando == "bot":
            amount = give_fine(conn, args.medlem, args.regel, args.kommentar)
            print(f"💸 {args.medlem} fikk bot: {args.regel} ({kr(amount)})")
        elif args.kommando == "betal":
            pay(conn, args.medlem, args.beløp)
            print(f"✔ {args.medlem} betalte {kr(args.beløp)}")
        elif args.kommando == "status":
            print_status(conn)
        elif args.kommando == "historikk":
            print_history(conn, args.n)
    except BotkasseFeil as e:
        print(f"Feil: {e}", file=sys.stderr)
        return 1
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
