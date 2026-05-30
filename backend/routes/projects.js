const express = require('express');
const router = express.Router();
const PROJECTS = require('../data/projectsData');

/**
 * GET /api/projects
 * Query params: sector, status, state, city
 */
router.get('/', (req, res) => {
  let results = [...PROJECTS];

  const { sector, status, state, city } = req.query;

  if (sector) results = results.filter(p => p.sector === sector);
  if (status) results = results.filter(p => p.status === status);
  if (state)  results = results.filter(p => p.state.toLowerCase() === state.toLowerCase());
  if (city)   results = results.filter(p => p.city.toLowerCase() === city.toLowerCase());

  res.json({ total: results.length, projects: results });
});

/**
 * GET /api/projects/:id
 */
router.get('/:id', (req, res) => {
  const project = PROJECTS.find(p => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json(project);
});

module.exports = router;
