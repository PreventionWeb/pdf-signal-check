import { describe, expect, it } from 'vitest';
import { pickPrivacyCloseTarget } from '../src/app/PrivacyNotice.jsx';

const element = (id, { connected = true, hidden = false } = {}) => ({
  id,
  isConnected: connected,
  closest: selector => (selector === '[hidden]' && hidden ? { id: 'hidden-main' } : null),
});

const fakeDoc = (elements, hash = '') => {
  const byId = new Map(elements.map(el => [el.id, el]));
  return {
    body: element('body'),
    location: { hash },
    getElementById: id => byId.get(id) || null,
  };
};

describe('pickPrivacyCloseTarget', () => {
  it('focuses the story video heading on first visit to #about-video instead of hidden #flow-title', () => {
    const videoTitle = element('about-video-title');
    const aboutTitle = element('about-title');
    const hiddenFlowTitle = element('flow-title', { hidden: true });
    const doc = fakeDoc([videoTitle, aboutTitle, hiddenFlowTitle], '#about-video');

    expect(pickPrivacyCloseTarget(doc.body, null, doc)).toBe(videoTitle);
  });

  it('focuses the About heading on first visit to #about instead of hidden #flow-title', () => {
    const aboutTitle = element('about-title');
    const hiddenFlowTitle = element('flow-title', { hidden: true });
    const doc = fakeDoc([aboutTitle, hiddenFlowTitle], '#about');

    expect(pickPrivacyCloseTarget(doc.body, null, doc)).toBe(aboutTitle);
  });

  it('focuses #flow-title on first visit to intake when About is not mounted', () => {
    const flowTitle = element('flow-title');
    const doc = fakeDoc([flowTitle], '');

    expect(pickPrivacyCloseTarget(doc.body, null, doc)).toBe(flowTitle);
  });

  it('restores focus to a visible opener control and skips hidden or disconnected controls', () => {
    const trigger = element('footer-privacy-button');
    const hiddenTrigger = element('hidden-button', { hidden: true });
    const flowTitle = element('flow-title');
    const doc = fakeDoc([trigger, hiddenTrigger, flowTitle], '');

    expect(pickPrivacyCloseTarget(trigger, null, doc)).toBe(trigger);
    expect(pickPrivacyCloseTarget(hiddenTrigger, null, doc)).toBe(flowTitle);
  });
});
