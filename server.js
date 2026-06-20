require('dotenv').config();
const express = require('express');
const path = require('path');
const { scrapeGoogle } = require('./scraper');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(__dirname));

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'inizio.html'));
});

app.get('/api/mode', (_req, res) => {
  const mode = process.env.SERPER_API_KEY ? 'serper'
    : (process.env.GOOGLE_API_KEY && process.env.GOOGLE_CX) ? 'google-api'
    : 'puppeteer';
  res.json({ mode });
});

app.get('/api/search', async (req, res) => {
  const query = (req.query.q || '').trim();
  if (!query) {
    return res.status(400).json({ error: 'Missing query parameter: q' });
  }

  try {
    const results = await scrapeGoogle(query);
    res.json({ query, count: results.length, results });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to fetch results. Google may have blocked the request.' });
  }
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
