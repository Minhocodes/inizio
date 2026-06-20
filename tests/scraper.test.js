const { parseGoogleResults, parseApiResponse, parseSerperResponse } = require('../scraper');


const SAMPLE_HTML = `
<!DOCTYPE html>
<html>
<body>
  <div id="search">
    <div class="g">
      <div>
        <a href="https://example.com/seo-guide">
          <h3>Complete SEO Guide 2024</h3>
        </a>
        <div class="VwiC3b">A comprehensive guide to SEO best practices for 2024.</div>
      </div>
    </div>
    <div class="g">
      <div>
        <a href="https://moz.com/beginners-guide-to-seo">
          <h3>Beginner's Guide to SEO – Moz</h3>
        </a>
        <div class="VwiC3b">Learn the fundamentals of search engine optimization.</div>
      </div>
    </div>
    <div class="g">
      <div>
        <a href="https://ahrefs.com/blog/seo-basics">
          <h3>SEO Basics: Beginner's Guide to SEO Success</h3>
        </a>
        <div class="VwiC3b">Everything you need to know to get started with SEO.</div>
      </div>
    </div>
  </div>
</body>
</html>
`;

const EMPTY_HTML = '<html><body><div id="search"></div></body></html>';

const NO_SNIPPET_HTML = `
<html><body>
  <div id="search">
    <div class="g">
      <a href="https://nosnippet.com/page"><h3>Title Only Result</h3></a>
    </div>
  </div>
</body></html>
`;

const NESTED_G_HTML = `
<html><body>
  <div id="search">
    <div class="g">
      <div class="g">
        <a href="https://nested.com"><h3>Nested (should be skipped)</h3></a>
      </div>
      <a href="https://outer.com"><h3>Outer Result</h3></a>
      <div class="VwiC3b">Outer snippet.</div>
    </div>
  </div>
</body></html>
`;

describe('parseGoogleResults', () => {
  describe('return type', () => {
    test('always returns an array', () => {
      expect(Array.isArray(parseGoogleResults(SAMPLE_HTML))).toBe(true);
    });

    test('returns empty array when no results present', () => {
      expect(parseGoogleResults(EMPTY_HTML)).toEqual([]);
    });

    test('returns empty array for completely empty input', () => {
      expect(parseGoogleResults('')).toEqual([]);
    });
  });

  describe('result count', () => {
    test('finds all three organic results', () => {
      expect(parseGoogleResults(SAMPLE_HTML)).toHaveLength(3);
    });
  });

  describe('result structure', () => {
    let results;
    beforeAll(() => { results = parseGoogleResults(SAMPLE_HTML); });

    test('each result has a title property', () => {
      results.forEach(r => expect(r).toHaveProperty('title'));
    });

    test('each result has a url property', () => {
      results.forEach(r => expect(r).toHaveProperty('url'));
    });

    test('each result has a snippet property', () => {
      results.forEach(r => expect(r).toHaveProperty('snippet'));
    });
  });

  describe('correct extraction', () => {
    let results;
    beforeAll(() => { results = parseGoogleResults(SAMPLE_HTML); });

    test('extracts title correctly', () => {
      expect(results[0].title).toBe('Complete SEO Guide 2024');
    });

    test('extracts URL correctly', () => {
      expect(results[0].url).toBe('https://example.com/seo-guide');
    });

    test('extracts snippet correctly', () => {
      expect(results[0].snippet).toBe('A comprehensive guide to SEO best practices for 2024.');
    });

    test('all URLs start with http', () => {
      results.forEach(r => expect(r.url).toMatch(/^https?:\/\//));
    });

    test('all titles are non-empty strings', () => {
      results.forEach(r => {
        expect(typeof r.title).toBe('string');
        expect(r.title.length).toBeGreaterThan(0);
      });
    });
  });

  describe('edge cases', () => {
    test('result without snippet returns empty string for snippet', () => {
      const results = parseGoogleResults(NO_SNIPPET_HTML);
      expect(results[0].snippet).toBe('');
    });

    test('skips nested .g elements to avoid duplicate results', () => {
      const results = parseGoogleResults(NESTED_G_HTML);
      const urls = results.map(r => r.url);
      expect(urls).not.toContain('https://nested.com');
    });

    test('does not include results without a URL', () => {
      const html = `
        <div id="search">
          <div class="g"><h3>No Link Here</h3></div>
        </div>`;
      expect(parseGoogleResults(html)).toHaveLength(0);
    });
  });
});


const SAMPLE_API_RESPONSE = {
  kind: 'customsearch#search',
  items: [
    {
      title: 'SEO Guide – Search Engine Land',
      link: 'https://searchengineland.com/guide/seo',
      snippet: 'A complete guide to search engine optimization.',
    },
    {
      title: 'What is SEO? – Moz',
      link: 'https://moz.com/learn/seo',
      snippet: 'SEO stands for Search Engine Optimization.',
    },
    {
      title: 'SEO Basics – Ahrefs Blog',
      link: 'https://ahrefs.com/blog/seo-basics',
      snippet: 'Everything beginners need to know about SEO.',
    },
  ],
};

describe('parseApiResponse', () => {
  test('returns an array', () => {
    expect(Array.isArray(parseApiResponse(SAMPLE_API_RESPONSE))).toBe(true);
  });

  test('returns empty array for null input', () => {
    expect(parseApiResponse(null)).toEqual([]);
  });

  test('returns empty array when items is missing', () => {
    expect(parseApiResponse({ kind: 'customsearch#search' })).toEqual([]);
  });

  test('extracts correct number of results', () => {
    expect(parseApiResponse(SAMPLE_API_RESPONSE)).toHaveLength(3);
  });

  test('each result has title, url, snippet', () => {
    parseApiResponse(SAMPLE_API_RESPONSE).forEach(r => {
      expect(r).toHaveProperty('title');
      expect(r).toHaveProperty('url');
      expect(r).toHaveProperty('snippet');
    });
  });

  test('maps title correctly', () => {
    const results = parseApiResponse(SAMPLE_API_RESPONSE);
    expect(results[0].title).toBe('SEO Guide – Search Engine Land');
  });

  test('maps link to url correctly', () => {
    const results = parseApiResponse(SAMPLE_API_RESPONSE);
    expect(results[0].url).toBe('https://searchengineland.com/guide/seo');
  });

  test('maps snippet correctly', () => {
    const results = parseApiResponse(SAMPLE_API_RESPONSE);
    expect(results[0].snippet).toBe('A complete guide to search engine optimization.');
  });

  test('filters out items without title or url', () => {
    const data = { items: [{ title: '', link: '', snippet: '' }, { title: 'OK', link: 'https://ok.com', snippet: '' }] };
    expect(parseApiResponse(data)).toHaveLength(1);
  });
});


const SAMPLE_SERPER_RESPONSE = {
  organic: [
    { title: 'Banán – Wikipedie', link: 'https://cs.wikipedia.org/wiki/Ban%C3%A1n', snippet: 'Banán je ovoce tropických rostlin rodu Musa.', position: 1 },
    { title: 'Banán: výhody a nevýhody konzumace', link: 'https://zdravi.euro.cz/banan', snippet: 'Banány jsou bohaté na draslík a vitamíny.', position: 2 },
    { title: 'Recepty s banánem', link: 'https://recepty.cz/banan', snippet: 'Nejlepší recepty s banánem.', position: 3 },
  ],
};

describe('parseSerperResponse', () => {
  test('returns an array', () => {
    expect(Array.isArray(parseSerperResponse(SAMPLE_SERPER_RESPONSE))).toBe(true);
  });

  test('returns empty array for null input', () => {
    expect(parseSerperResponse(null)).toEqual([]);
  });

  test('returns empty array when organic is missing', () => {
    expect(parseSerperResponse({})).toEqual([]);
  });

  test('extracts correct number of results', () => {
    expect(parseSerperResponse(SAMPLE_SERPER_RESPONSE)).toHaveLength(3);
  });

  test('each result has title, url, snippet', () => {
    parseSerperResponse(SAMPLE_SERPER_RESPONSE).forEach(r => {
      expect(r).toHaveProperty('title');
      expect(r).toHaveProperty('url');
      expect(r).toHaveProperty('snippet');
    });
  });

  test('maps title correctly', () => {
    expect(parseSerperResponse(SAMPLE_SERPER_RESPONSE)[0].title).toBe('Banán – Wikipedie');
  });

  test('maps link to url correctly', () => {
    expect(parseSerperResponse(SAMPLE_SERPER_RESPONSE)[0].url).toBe('https://cs.wikipedia.org/wiki/Ban%C3%A1n');
  });

  test('maps snippet correctly', () => {
    expect(parseSerperResponse(SAMPLE_SERPER_RESPONSE)[0].snippet).toBe('Banán je ovoce tropických rostlin rodu Musa.');
  });

  test('filters out items without title or url', () => {
    const data = { organic: [{ title: '', link: '', snippet: '' }, { title: 'OK', link: 'https://ok.com', snippet: '' }] };
    expect(parseSerperResponse(data)).toHaveLength(1);
  });
});

