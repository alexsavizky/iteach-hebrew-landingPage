"""Build credentials.json for the iTeach teacher landing page.

Input: a CSV with columns  id,passkey,username,password
Output: a JSON file (e.g. logins.json) where every login is encrypted with that teacher's
passkey (PBKDF2-SHA256 -> AES-256-GCM). The file holds no readable IDs,
usernames or passwords: only someone with the right ID + passkey can open one.

Usage: python3 make_credentials.py teachers.csv logins.json
Then paste the JSON after `const LOGINS = ` in index.html.
"""
import csv, hashlib, json, os, sys, base64
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ITERATIONS = 250_000


def norm(s):
    return s.strip().lower()


def lookup_key(teacher_id):
    return hashlib.sha256(("iteach-id:" + norm(teacher_id)).encode()).hexdigest()


def derive(teacher_id, passkey):
    salt = ("iteach-salt:" + norm(teacher_id)).encode()
    return hashlib.pbkdf2_hmac("sha256", passkey.strip().encode(), salt, ITERATIONS, 32)


def encrypt(teacher_id, passkey, username, password):
    key = derive(teacher_id, passkey)
    iv = os.urandom(12)
    data = json.dumps({"username": username, "password": password}).encode()
    ct = AESGCM(key).encrypt(iv, data, None)
    b64 = lambda b: base64.b64encode(b).decode()
    return {"iv": b64(iv), "ct": b64(ct)}


def main(src, dst):
    out = {"v": 1, "iterations": ITERATIONS, "records": {}}
    with open(src, newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            if not row.get("id"):
                continue
            out["records"][lookup_key(row["id"])] = encrypt(
                row["id"], row["passkey"], row["username"], row["password"])
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1)
    print(f"Wrote {len(out['records'])} logins to {dst}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
