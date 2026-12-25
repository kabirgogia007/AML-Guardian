"""Regression tests run against the app in memory, without a live Gemini key."""

import json
import os
from unittest import IsolatedAsyncioTestCase
from unittest.mock import patch

import httpx

from main import app

GRAPH = {"scores": [95, 30, 10], "edges": [[0, 1], [0, 2]]}


class ApiTests(IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.enterContext(patch.dict(os.environ, GEMINI_API_KEY="test-only", GEMINI_MODEL="demo"))
        self.client = await self.enterAsyncContext(httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1:8000"
        ))
        # The app uses post(), while the in-memory client uses request().
        self.upstream = self.enterContext(patch("analysis.httpx.AsyncClient.post"))

    async def scan(self, graph=GRAPH, **kwargs):
        return await self.client.request("POST", "/api/analyze", json=graph, **kwargs)

    async def test_wallet_endpoints(self):
        self.assertEqual((await self.client.get("/health")).json()["status"], "ok")
        wallets = (await self.client.get("/wallets")).json()
        self.assertEqual(len(wallets), 100)
        self.assertEqual((await self.client.get("/summary")).json()["total_wallets"], len(wallets))
        top = (await self.client.get("/wallets/top?n=3")).json()
        self.assertEqual([w["wallet_score"] for w in top],
                         sorted((w["wallet_score"] for w in wallets), reverse=True)[:3])
        for suffix in ("", "/behavior", "/explain"):
            response = await self.client.get("/wallet/WALLET_015" + suffix)
            self.assertEqual(response.json()["wallet_id"], "WALLET_015")
        self.assertEqual((await self.client.get("/wallet/missing")).status_code, 404)

    async def test_disabled_without_key(self):
        os.environ.pop("GEMINI_API_KEY")
        self.assertEqual((await self.scan()).status_code, 503)
        self.upstream.assert_not_called()

    async def test_rejects_bad_graph(self):
        for graph in [
            {**GRAPH, "edges": [[0, 3]]}, {**GRAPH, "scores": [101, 22, 0]},
            {**GRAPH, "prompt": "arbitrary text"}, {**GRAPH, "edges": [[0, 1]] * 501},
        ]:
            self.assertEqual((await self.scan(graph)).status_code, 422)
        self.upstream.assert_not_called()

    async def test_foreign_origin_blocked(self):
        response = await self.scan(headers={"Origin": "https://example.org"})
        self.assertEqual(response.status_code, 403)
        self.upstream.assert_not_called()

    async def test_structured_scan(self):
        result = {"summary": "Possible fan-out", "topologyDetected": ["Fan-out"],
                  "riskAssessment": "Medium", "reasoning": "Two outgoing links."}
        parts = [{"text": json.dumps(result)}]
        self.upstream.return_value = httpx.Response(200, request=httpx.Request("POST", "https://example.org"),
                                                    json={"candidates": [{"content": {"parts": parts}}]})
        response = await self.scan(headers={"Origin": "http://127.0.0.1:5173"})
        self.assertEqual(response.json(), result)
        args, kwargs = self.upstream.call_args
        self.assertTrue(args[0].endswith("/demo:generateContent"))
        self.assertEqual(kwargs["headers"]["x-goog-api-key"], "test-only")
        self.assertNotIn("test-only", args[0] + json.dumps(kwargs["json"]) + response.text)

    async def test_upstream_failures_are_sanitized(self):
        for status in (200, 403, 429):
            self.upstream.return_value = httpx.Response(status, text="test-only",
                                                        request=httpx.Request("POST", "https://example.org"))
            response = await self.scan()
            self.assertEqual(response.status_code, 502)
            self.assertNotIn("test-only", response.text)
        self.upstream.side_effect = httpx.ReadTimeout("test-only")
        self.assertEqual((await self.scan()).status_code, 504)
