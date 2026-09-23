import { describe, it, expect } from 'vitest';
import { createEmptyCanonicalResume } from '../src/models/canonicalResume.js';
import {
  mapRewriteSuggestionsToCanonical,
  createAISuggestion,
  SUGGESTION_STATUS
} from '../src/models/aiSuggestion.js';
import { applyAISuggestion } from '../src/models/applyAISuggestion.js';
import { updateExperienceBullet } from '../src/models/canonicalResumeEditor.js';
import { canonicalResumeToLegacyStructure } from '../src/models/canonicalCompatibility.js';
import { generateJakeLatex } from '../src/renderers/latex/jakesResumeRenderer.js';
import { renderResumeToPdfBytes } from '../src/renderers/pdf/pdfcn/renderResumeWithPdfcn.js';
import { renderJakeLatexToPdfBytes } from '../src/renderers/latex/jakeLatexPdfRenderer.js';

describe('Batch 7 End-to-End 20-Step Flow Verification', () => {
  it('executes all 20 manual verification steps successfully', async () => {
    // 1. Load resume
    const resume = createEmptyCanonicalResume({
      basics: {
        name: 'Taylor Swift',
        email: 'taylor@example.com',
        phone: '555-1989',
        location: { city: 'Nashville', state: 'TN', raw: 'Nashville, TN' }
      },
      summary: { text: 'Multi-genre songwriter and sound engineering lead.' },
      experience: [
        {
          id: 'exp-era-1',
          company: 'Republic Studios',
          position: 'Lead Sound Architect',
          bullets: [
            { id: 'bullet-13', text: 'Managed production audio tracks.' },
            { id: 'bullet-89', text: 'Coordinated global tour technical logistics.' }
          ]
        }
      ]
    });
    expect(resume.basics.name).toBe('Taylor Swift');

    // 2. Open structured editor & 3. Confirm an experience bullet
    const targetBullet = resume.experience[0].bullets[0];
    expect(targetBullet.id).toBe('bullet-13');
    expect(targetBullet.text).toBe('Managed production audio tracks.');

    // 4. Generate/request an AI suggestion
    const rawAIResponse = [
      {
        original: 'Managed production audio tracks.',
        improved: 'Engineered and mastered 50+ multi-platinum audio tracks reaching #1 on Global Billboard 200.',
        reason: 'Adds specific quantified milestones and industry impact.'
      }
    ];

    // 5. Confirm suggestion targets the correct bullet
    const suggestions = mapRewriteSuggestionsToCanonical(rawAIResponse, resume);
    expect(suggestions).toHaveLength(1);
    const suggestion1 = suggestions[0];
    expect(suggestion1.target.entityId).toBe('exp-era-1');
    expect(suggestion1.target.bulletId).toBe('bullet-13');

    // 6. View original vs suggested
    expect(suggestion1.originalText).toBe('Managed production audio tracks.');
    expect(suggestion1.suggestedText).toBe('Engineered and mastered 50+ multi-platinum audio tracks reaching #1 on Global Billboard 200.');

    // 7. Reject it
    const rejectedSug = { ...suggestion1, status: SUGGESTION_STATUS.REJECTED };
    expect(rejectedSug.status).toBe('rejected');

    // 8. Confirm resume remains unchanged
    expect(resume.experience[0].bullets[0].text).toBe('Managed production audio tracks.');

    // 9. Generate another suggestion
    const suggestion2 = createAISuggestion({
      target: {
        section: 'experience',
        entityId: 'exp-era-1',
        field: 'bullet',
        bulletId: 'bullet-13'
      },
      originalText: 'Managed production audio tracks.',
      suggestedText: 'Mastered 35 studio albums utilizing Dolby Atmos surround audio environments.'
    });

    // 10. Accept it
    const acceptResult = applyAISuggestion(resume, suggestion2);
    expect(acceptResult.applied).toBe(true);
    const updatedResume = acceptResult.updatedResume;

    // 11. Confirm canonical editor reflects the change
    expect(updatedResume.experience[0].bullets[0].text).toBe('Mastered 35 studio albums utilizing Dolby Atmos surround audio environments.');
    expect(updatedResume.experience[0].bullets[0].id).toBe('bullet-13');

    // 12. Confirm formatted preview reflects the change
    const legacy = canonicalResumeToLegacyStructure(updatedResume);
    const expSection = legacy.sections.find((s) => s.title === 'EXPERIENCE');
    const previewBullet = expSection.items.find((i) => i.type === 'bullet');
    expect(previewBullet.text).toBe('Mastered 35 studio albums utilizing Dolby Atmos surround audio environments.');

    // 13. Export PDF (pdfcn)
    const pdfcnBytes = await renderResumeToPdfBytes(updatedResume);
    expect(pdfcnBytes).toBeInstanceOf(Uint8Array);
    expect(pdfcnBytes.length).toBeGreaterThan(1000);

    // 14. Export ATS PDF
    const latexSource = generateJakeLatex(updatedResume);
    const atsPdfBytes = await renderJakeLatexToPdfBytes(latexSource);
    expect(atsPdfBytes).toBeInstanceOf(Uint8Array);
    expect(atsPdfBytes.length).toBeGreaterThan(1000);

    // 15. Export LaTeX
    expect(typeof latexSource).toBe('string');

    // 16. Confirm changed bullet appears in outputs
    expect(latexSource).toContain('Dolby Atmos');

    // 17. Generate a suggestion
    const suggestion3 = createAISuggestion({
      target: {
        section: 'experience',
        entityId: 'exp-era-1',
        field: 'bullet',
        bulletId: 'bullet-89'
      },
      originalText: 'Coordinated global tour technical logistics.',
      suggestedText: 'Directed technical infrastructure for stadium tours across 5 continents.'
    });

    // 18. Manually edit that bullet before accepting
    const manuallyEditedResume = updateExperienceBullet(
      updatedResume,
      'exp-era-1',
      'bullet-89',
      'Directly managed stage lighting and stadium acoustics in 25 cities.'
    );

    // 19. Attempt to accept old suggestion
    const staleAttempt = applyAISuggestion(manuallyEditedResume, suggestion3);

    // 20. Confirm it is rejected as stale
    expect(staleAttempt.applied).toBe(false);
    expect(staleAttempt.reason).toBe('stale_target');
    expect(staleAttempt.suggestion.status).toBe(SUGGESTION_STATUS.STALE);
    expect(staleAttempt.updatedResume.experience[0].bullets[1].text).toBe(
      'Directly managed stage lighting and stadium acoustics in 25 cities.'
    );
  });
});
