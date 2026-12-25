import type { GraphData, AnalysisResult } from './types';

export async function analyzeGraphTopology(data: GraphData): Promise<AnalysisResult> {
  // Send the topology and normalized scores only. Wallet IDs stay in the browser.
  const indices = new Map(data.nodes.map((node, i) => [node.id, i]));
  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(35000),
    body: JSON.stringify({
      scores: data.nodes.map(node => node.suspicionScore),
      edges: data.links.map(link => [indices.get(link.source), indices.get(link.target)]),
    }),
  });
  const isJson = response.headers.get('content-type')?.includes('application/json');
  if (response.status === 503 && isJson) {
    throw new Error('Set GEMINI_API_KEY in .env and restart FastAPI to enable scans.');
  }
  if ((response.status === 502 || response.status === 504) && isJson) {
    throw new Error('Gemini could not complete the scan. Check the model, key and quota.');
  }
  if (!response.ok || !isJson) {
    throw new Error('Start the FastAPI backend on port 8000 to enable scans.');
  }
  const result = await response.json();
  if (typeof result?.summary !== 'string' || !result.summary.trim()) {
    throw new Error('The scan returned no summary. Try again.');
  }
  return result;
}
