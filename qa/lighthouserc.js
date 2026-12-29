// Reports stay in GitHub Actions artifacts; no public report-upload service.
module.exports = {
  ci: {
    collect: {
      url: ['http://127.0.0.1:4173/jassrunde/'],
      startServerCommand: 'node qa/server.cjs',
      startServerReadyPattern: 'Jassrunde QA listening',
      numberOfRuns: 3,
      settings: {
        ...(process.env.LHCI_DEVICE === 'desktop' ? { preset: 'desktop' } : {}),
        chromeFlags: '--no-sandbox'
      }
    },
    assert: {
      assertions: {
        'categories:performance': ['warn', { minScore: 0.8 }],
        'categories:accessibility': ['error', { minScore: 0.9 }],
        'categories:best-practices': ['warn', { minScore: 0.9 }]
      }
    }
  }
};
