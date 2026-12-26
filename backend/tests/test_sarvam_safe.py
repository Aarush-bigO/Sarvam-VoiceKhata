"""Unit tests for Sarvam-Safe TTS, LLM, STT, Scam Shield, and Beta Eval Lab guards.

Runs with stdlib unittest (zero extra deps) and is automatically collected by pytest.
"""

from __future__ import annotations

import asyncio
import sys
import unicodedata
import unittest
from pathlib import Path

from fastapi import HTTPException

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import sarvam_llm  # noqa: E402
import sarvam_tts  # noqa: E402
from routers import agent_handshake, beta_eval, debate_arena, roz_care, scam_shield, whatsapp  # noqa: E402


class TestSarvamSafeGuards(unittest.TestCase):
    def test_odia_and_null_lid_normalization(self) -> None:
        self.assertEqual(sarvam_tts._infer_language_code("Namaskar", "or-IN"), "od-IN")
        self.assertEqual(sarvam_tts._infer_language_code("Namaskar", "od-IN"), "od-IN")
        self.assertEqual(sarvam_tts._infer_language_code("Hi", None), "hi-IN")
        self.assertEqual(sarvam_tts._infer_language_code("Hi", "None"), "hi-IN")
        self.assertEqual(sarvam_tts._infer_language_code("Vanakkam", "ta-IN"), "ta-IN")

    def test_https_only_endpoint_guard(self) -> None:
        self.assertTrue(sarvam_tts._is_safe_https_url("https://api.sarvam.ai/text-to-speech"))
        self.assertFalse(sarvam_tts._is_safe_https_url("http://insecure.example/tts"))

    def test_noise_transcript_guard_saves_credits(self) -> None:
        self.assertEqual(sarvam_tts._clean_text_for_tts("(No speech detected)"), "")
        self.assertEqual(sarvam_tts._clean_text_for_tts("[silence]"), "")
        self.assertEqual(sarvam_tts._clean_text_for_tts("   "), "")
        before = sarvam_tts.get_tts_metrics()["skipped_empty"]
        res = asyncio.run(sarvam_tts.synthesize_sarvam_tts("(No speech detected)"))
        self.assertIsNone(res)
        self.assertEqual(sarvam_tts.get_tts_metrics()["skipped_empty"], before + 1)

    def test_indic_grapheme_and_danda_chunking(self) -> None:
        dev = "किरानादुकानाकिताबकाहिसाबकिस्त"
        sliced = sarvam_tts._safe_grapheme_slice(dev, 8)
        if len(sliced) < len(dev):
            self.assertNotIn(unicodedata.category(dev[len(sliced)]), ("Mn", "Mc", "Cf"))

        danda_txt = "यह पहला वाक्य है। " + ("दूसरा वाक्य भी बिल्कुल सही है। " * 8)
        chunks = sarvam_tts._chunk_by_sentence(danda_txt, max_chars=120)
        self.assertGreaterEqual(len(chunks), 2)
        for ch in chunks:
            self.assertLessEqual(len(ch), 120)

    def test_whatsapp_rejects_silence_tokens(self) -> None:
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(
                whatsapp.process_whatsapp_voice_note(
                    whatsapp.WhatsAppVoiceNoteReq(transcript="(No speech detected)")
                )
            )
        self.assertEqual(ctx.exception.status_code, 422)

    def test_beta_eval_cases_and_entity_preservation(self) -> None:
        cases = beta_eval.list_eval_cases()["cases"]
        self.assertEqual(len(cases), 13)
        for cid in ("inr_lakhs", "alphanum_gstin_ifsc", "odia_code_check", "insane_repetition", "indianisms", "emergency_alert"):
            res = asyncio.run(
                beta_eval.run_eval_case(beta_eval.RunCaseReq(case_id=cid, sample_rate=8000))
            )
            self.assertEqual(res["entity_score_pct"], 100.0)
            self.assertEqual(res["sample_rate"], 8000)

        rep = beta_eval.export_markdown_report(
            beta_eval.ExportReportReq(
                tester_handle="@Aarush-bigO",
                ratings=[
                    beta_eval.RatedCase(
                        case_id="inr_lakhs",
                        category="Indian Numerals & Currency",
                        lang="hi-IN",
                        sample_rate=8000,
                        ttfb_ms=112.4,
                        tag="clean_pass",
                        note="Clean rupees prosody",
                        entity_score_pct=100.0,
                    )
                ],
            )
        )
        self.assertIn("Sarvam's latest TTS model", rep["markdown"])
        self.assertIn("8 kHz", rep["markdown"])

    def test_scam_shield_roi_and_coach_interrupt(self) -> None:
        s1 = scam_shield.start_session(scam_shield.StartSessionReq(scenario_id="upi_collect"))
        leak = asyncio.run(
            scam_shield.handle_turn(
                scam_shield.TurnReq(session_id=s1["session_id"], user_text="Mera OTP 482910 hai")
            )
        )
        self.assertEqual(leak["status"], "coach_interrupt")
        self.assertEqual(leak["protected_inr"], 0)
        self.assertEqual(leak["at_risk_inr"], 4500)

        s2 = scam_shield.start_session(scam_shield.StartSessionReq(scenario_id="digital_arrest"))
        safe = asyncio.run(
            scam_shield.handle_turn(
                scam_shield.TurnReq(
                    session_id=s2["session_id"],
                    user_text="Nahi fake scam hai, main 1930 cyber branch par report karunga",
                )
            )
        )
        self.assertEqual(safe["status"], "passed")
        self.assertEqual(safe["protected_inr"], 50000)

    def test_debate_roz_and_handshake(self) -> None:
        a = debate_arena.start_arena(debate_arena.ArenaStartReq(mode_id="loan_pitch"))
        t = asyncio.run(
            debate_arena.arena_turn(
                debate_arena.ArenaTurnReq(
                    session_id=a["session_id"],
                    user_text="Pehle profit 20% badha hai aur 85% UPI digital trail hai",
                    duration_s=5.0,
                )
            )
        )
        self.assertGreater(t["scorecard"]["wpm"], 0)

        rc = asyncio.run(
            roz_care.generate_care_message(
                roz_care.RozCareReq(preset_id="medicine", elder_name="Papa ji", include_audio=False)
            )
        )
        self.assertIn("Papa ji", rc["text"])

        ah = agent_handshake.simulate_handshake(agent_handshake.HandshakeReq(amount_inr=4850))
        self.assertEqual(ah["reconciled_payload"]["status"], "RECONCILED_ZERO_ERROR")
        self.assertGreater(len(ah["audio_base64"]), 1000)

    def test_llm_v2_affinity_and_role_normalization(self) -> None:
        st = sarvam_llm.get_llm_status()
        self.assertIn("primary", st)
        self.assertIn("configured", st)
        self.assertTrue(sarvam_llm._DEFAULT_SARVAM_CHAT_URL.endswith("/v2/chat/completions"))
        msgs = sarvam_llm._normalize_messages_for_sarvam(
            [{"role": "developer", "content": "rules"}, {"role": "user", "content": "hi"}]
        )
        self.assertEqual(msgs[0]["role"], "system")
        self.assertEqual(msgs[1]["role"], "user")
        hdrs = sarvam_llm._build_sarvam_headers("k", session_id="sess-123")
        self.assertEqual(hdrs["x-session-affinity"], "sess-123")

    def test_audio_tags_stripped_with_pace_controls(self) -> None:
        txt, pace = sarvam_tts._extract_audio_tag_controls("[excited] Aaj bikri badhiya rahi! [pause] Shabaash.")
        self.assertNotIn("[", txt)
        self.assertNotIn("]", txt)
        self.assertIn("...", txt)
        self.assertEqual(pace, 1.08)

        txt2, pace2 = sarvam_tts._extract_audio_tag_controls("[warm] Namaste Mata ji.")
        self.assertEqual(txt2, "Namaste Mata ji.")
        self.assertEqual(pace2, 0.90)

    def test_scam_shield_post_call_evaluation_criteria(self) -> None:
        s1 = scam_shield.start_session(scam_shield.StartSessionReq(scenario_id="upi_collect"))
        leak = asyncio.run(
            scam_shield.handle_turn(
                scam_shield.TurnReq(session_id=s1["session_id"], user_text="Mera OTP 482910 hai")
            )
        )
        crit = leak["evaluation_criteria"]
        self.assertEqual(len(crit), 3)
        self.assertEqual(crit[0]["result"], "failure")

        s2 = scam_shield.start_session(scam_shield.StartSessionReq(scenario_id="digital_arrest"))
        safe = asyncio.run(
            scam_shield.handle_turn(
                scam_shield.TurnReq(
                    session_id=s2["session_id"],
                    user_text="Nahi fake scam hai, main 1930 cyber branch par report karunga",
                )
            )
        )
        crit_safe = safe["evaluation_criteria"]
        self.assertEqual(len(crit_safe), 3)
        self.assertTrue(all(c["result"] == "success" for c in crit_safe))


if __name__ == "__main__":
    unittest.main()
