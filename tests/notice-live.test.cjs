'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const collector = require(path.join(root, 'assets', 'notices', '_build', 'collector.cjs'));
const crossCheck = require(path.join(root, 'assets', 'notices', '_build', 'cross-check.cjs'));
const sources = require(path.join(root, 'assets', 'notices', '_build', 'source-config.cjs'));

test('live official NCCCu and JMU Chengyi pages confirm shared registration deadlines',
  { skip: process.env.NOTICE_LIVE_TESTS !== '1' },
  async () => {
    const config = sources.loadSourceConfig();
    const jmuSource = config.sources.find((source) => source.id === 'jmu-cyxx-ncccu-2026');
    const [ncccuResponse, jmuResponse] = await Promise.all([
      fetch('https://www.ncccu.org.cn/'),
      fetch(jmuSource.url)
    ]);
    assert.equal(ncccuResponse.ok, true);
    assert.equal(jmuResponse.ok, true);
    const ncccu = collector.parseNcccuHomepage(await ncccuResponse.text(), {
      url: 'https://www.ncccu.org.cn/'
    });
    ncccu.sourceId = 'ncccu-2026';
    const jmu = collector.parseGenericHtml(await jmuResponse.text(), {
      url: jmuSource.url,
      sourceDefinition: jmuSource
    });
    const capture = collector.normalizeCapture([ncccu, jmu], [
      { id: 'ncccu-2026', status: 'ok' },
      { id: 'jmu-cyxx-ncccu-2026', status: 'ok' }
    ], [], config.trackTargets);
    const verified = crossCheck.applyCrossChecks(capture, config);
    const ncccuItem = verified.items.find((item) => item.sourceId === 'ncccu-2026');
    for (const trackId of [
      'computer-challenge-office',
      'computer-challenge-programming',
      'computer-challenge-digital-media'
    ]) {
      const record = ncccuItem.factRecords.find((entry) =>
        entry.trackId === trackId && entry.field === 'registrationEnd');
      assert.equal(record.evidence.verification.status, 'confirmed');
      assert.equal(record.evidence.verification.families.length, 2);
    }
  });
