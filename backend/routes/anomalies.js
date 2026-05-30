const express = require('express');
const router = express.Router();
const nodePath = require('path');
const fs = require('fs');
const PROJECTS = require('../data/projectsData');

// ── Load ML scores if Python pipeline has run ─────────────────
function loadMlScores() {
  const mlPath = nodePath.join(__dirname, '../data/anomaly_scores.json');
  if (fs.existsSync(mlPath)) {
    try { return JSON.parse(fs.readFileSync(mlPath, 'utf8')); } catch { /* fall through */ }
  }
  return null;
}

// ── Rule-based fallback scorer ────────────────────────────────
const OVERSPEND_THRESHOLD = 0.90;
const STALLED_MONTHS      = 12;

function daysBetween(d1, d2) {
  return Math.round((new Date(d2) - new Date(d1)) / (1000 * 60 * 60 * 24));
}

function scoreProjectRules(project) {
  const flags = [];
  let score = 0;
  const now = new Date();

  const spendRatio  = project.spentToDate / project.budgetAllocated;
  const completion  = project.completionPct / 100;

  if (spendRatio >= OVERSPEND_THRESHOLD && completion < 0.70) {
    score += 0.4;
    flags.push({ type: 'overspend', message: `${Math.round(spendRatio * 100)}% of budget used, only ${project.completionPct}% complete` });
  }

  const monthsSinceUpdate = daysBetween(project.lastUpdated, now) / 30;
  if (project.status === 'ongoing' && monthsSinceUpdate > STALLED_MONTHS) {
    score += 0.35;
    flags.push({ type: 'stalled', message: `No update for ${Math.round(monthsSinceUpdate)} months` });
  }

  if (project.status !== 'completed') {
    const plannedDays = daysBetween(project.startDate, project.expectedEnd);
    const elapsedDays = daysBetween(project.startDate, now);
    const overduePct  = (elapsedDays - plannedDays) / plannedDays;
    if (overduePct > 0.25) {
      score += 0.25;
      flags.push({ type: 'delayed', message: `${Math.round(overduePct * 100)}% past original deadline` });
    }
  }

  score = Math.min(1, parseFloat(score.toFixed(2)));
  const level = score < 0.4 ? 'normal' : score < 0.65 ? 'watch' : 'flagged';
  return { projectId: project.id, projectName: project.name, score, level, flags, source: 'rules' };
}

// ── Build unified anomaly list ────────────────────────────────
function getAnomalies() {
  const mlScores = loadMlScores();

  return PROJECTS.map(project => {
    if (mlScores) {
      const ml = mlScores.find(s => s.projectId === project.id);
      if (ml) return { ...ml, source: 'ml' };
    }
    return scoreProjectRules(project);
  }).sort((a, b) => b.score - a.score);
}

/**
 * GET /api/anomalies
 * Query: ?level=flagged|watch|normal
 */
router.get('/', (req, res) => {
  let results = getAnomalies();
  if (req.query.level) results = results.filter(r => r.level === req.query.level);
  res.json({ total: results.length, source: results[0]?.source || 'rules', anomalies: results });
});

/**
 * GET /api/anomalies/:projectId
 */
router.get('/:projectId', (req, res) => {
  const project = PROJECTS.find(p => p.id === req.params.projectId);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const mlScores = loadMlScores();
  if (mlScores) {
    const ml = mlScores.find(s => s.projectId === project.id);
    if (ml) return res.json({ ...ml, source: 'ml' });
  }
  res.json(scoreProjectRules(project));
});

module.exports = router;
