const express = require('express');
const router = express.Router();
const { SECTOR_LABELS } = require('../controllers/taxEngine');
const PROJECTS = require('../data/projects');

const CLAUDE_API = 'https://api.anthropic.com/v1/messages';
const MODEL      = 'claude-sonnet-4-20250514';

const SYSTEM_PROMPT = `
You are a helpful civic assistant for Indian citizens.
You answer questions about government spending clearly and honestly.
Use ONLY the budget data provided in the user's message — do not invent figures.
If you don't know something, say so plainly.
Keep answers under 3 sentences.
Respond in the same language the user writes in (Hindi, Telugu, or English).
Do not use jargon; keep language simple enough for any citizen to understand.
`.trim();

// ── Build a brief budget context string ──────────────────────
function buildBudgetContext(taxBreakdown) {
  if (!taxBreakdown) return 'No personal tax breakdown provided.';
  const lines = taxBreakdown.sectorBreakdown
    .map(s => `${s.label}: ₹${s.amount.toLocaleString('en-IN')} (${s.percentage}%)`)
    .join(', ');
  return `User's tax: ₹${taxBreakdown.totalTax.toLocaleString('en-IN')} | Sector split: ${lines}`;
}

// ── Build a brief project context string ─────────────────────
function buildProjectContext(projectId) {
  if (!projectId) return '';
  const p = PROJECTS.find(pr => pr.id === projectId);
  if (!p) return '';
  return `Project: ${p.name} | Budget: ₹${(p.budgetAllocated / 1e7).toFixed(0)} Cr | Spent: ${Math.round((p.spentToDate / p.budgetAllocated) * 100)}% | Completion: ${p.completionPct}% | Status: ${p.status}`;
}

/**
 * POST /api/chat
 * Body: {
 *   question:     string           (user's message)
 *   taxBreakdown: object|null      (result from /calculate)
 *   projectId:    string|null      (optional focus project)
 *   history:      Array<{role, content}>   (previous turns)
 * }
 */
router.post('/', async (req, res) => {
  const { question, taxBreakdown = null, projectId = null, history = [] } = req.body;

  if (!question || typeof question !== 'string') {
    return res.status(400).json({ error: 'question is required' });
  }

  const budgetCtx  = buildBudgetContext(taxBreakdown);
  const projectCtx = buildProjectContext(projectId);

  const userContent = [
    `Budget context: ${budgetCtx}`,
    projectCtx ? `Project context: ${projectCtx}` : '',
    `User question: ${question}`,
  ].filter(Boolean).join('\n\n');

  // Build messages array: prior history + current turn
  const messages = [
    ...history.slice(-6),  // Keep last 3 exchanges (6 messages)
    { role: 'user', content: userContent },
  ];

  try {
    const response = await fetch(CLAUDE_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1000,
        system: SYSTEM_PROMPT,
        messages,
      }),
    });

    if (!response.ok) {
      const err = await response.json();
      console.error('Claude API error:', err);
      return res.status(502).json({ error: 'AI service error', detail: err.error?.message });
    }

    const data = await response.json();
    const answer = data.content?.find(b => b.type === 'text')?.text || '';

    res.json({
      answer,
      // Echo back so the frontend can append to history
      newHistory: [...messages, { role: 'assistant', content: answer }],
    });
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ error: 'Failed to reach AI service', message: err.message });
  }
});

module.exports = router;
