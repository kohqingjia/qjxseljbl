"""Local unit tests for the Buddy List's capability and mutual-consent rules.

Run from the repository root after installing server/requirements.txt:
    python -m unittest server.test_buddies
No cloud credentials or production writes are required.
"""
import unittest

from fastapi import HTTPException

from .buddies import (
    DAILY_REQUEST_LIMIT, LIMIT, _public_profile, clean_code, identity,
    now_iso, relationship,
)


class BuddyRules(unittest.TestCase):
    def setUp(self):
        self.a = identity("Bearer " + "1" * 64)
        self.b = identity("Bearer " + "2" * 64)
        self.own = {"links": {}}
        self.other = {"links": {}}

    def request(self):
        a, b, counters = relationship(self.own, self.other, self.a, self.b, "request")
        self.own.update(links=a, **counters)
        self.other.update(links=b)
        return a, b

    def test_friend_code_is_not_a_credential(self):
        self.assertNotEqual(self.a, self.b)
        self.assertEqual(len(self.a), 32)
        with self.assertRaises(HTTPException) as caught:
            identity("Bearer " + self.a)
        self.assertEqual(caught.exception.status_code, 401)
        self.assertEqual(clean_code(self.a[:8].upper() + "-" + self.a[8:]), self.a)

    def test_mutual_consent_and_removal(self):
        a, b = self.request()
        self.assertEqual(a[self.b], "outgoing")
        self.assertEqual(b[self.a], "incoming")
        with self.assertRaises(HTTPException):
            relationship(self.own, self.other, self.a, self.b, "accept")
        b, a, _ = relationship(self.other, self.own, self.b, self.a, "accept")
        self.assertEqual(a[self.b], "friend")
        self.assertEqual(b[self.a], "friend")
        a, b, _ = relationship({"links": a}, {"links": b}, self.a, self.b, "remove")
        self.assertEqual(a, {})
        self.assertEqual(b, {})

    def test_no_accept_without_invitation(self):
        with self.assertRaises(HTTPException) as caught:
            relationship(self.own, self.other, self.a, self.b, "accept")
        self.assertEqual(caught.exception.status_code, 409)

    def test_retry_does_not_duplicate_request(self):
        self.request()
        a, b, counters = relationship(self.own, self.other, self.a, self.b, "request")
        self.assertEqual(a, self.own["links"])
        self.assertEqual(b, self.other["links"])
        self.assertEqual(counters, {})

    def test_recipient_can_decline(self):
        self.request()
        b, a, _ = relationship(self.other, self.own, self.b, self.a, "decline")
        self.assertEqual(a, {})
        self.assertEqual(b, {})

    def test_daily_invitation_limit(self):
        self.own.update(requestDay=now_iso()[:10], requestCount=DAILY_REQUEST_LIMIT)
        with self.assertRaises(HTTPException) as caught:
            relationship(self.own, self.other, self.a, self.b, "request")
        self.assertEqual(caught.exception.status_code, 429)

    def test_relationship_limit(self):
        self.own["links"] = {f"{i:032x}": "friend" for i in range(LIMIT)}
        with self.assertRaises(HTTPException) as caught:
            relationship(self.own, self.other, self.a, self.b, "request")
        self.assertEqual(caught.exception.status_code, 409)

    def test_pending_cards_hide_progress_and_status(self):
        doc = {"name": "Demo", "level": 4, "status": "studying", "sharedAt": "2026-12-05",
               "email": "private@example.invalid", "links": {}, "playerId": "private"}
        self.assertEqual(_public_profile(doc, self.a, False), {"name": "Demo", "code": self.a})
        card = _public_profile(doc, self.a, True)
        self.assertEqual(card["level"], 4)
        self.assertEqual(card["status"], "studying")
        self.assertNotIn("email", card)
        self.assertNotIn("playerId", card)
        self.assertNotIn("links", card)


if __name__ == "__main__":
    unittest.main()
