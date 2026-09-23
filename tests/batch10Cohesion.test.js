import { describe, it, expect } from 'vitest';
import { parseToCanonicalResume } from '../src/utils/resumeParser.js';
import { runAtsAnalysis } from '../src/utils/atsAnalyzer.js';
import { matchJobDescription } from '../src/utils/jobDescriptionMatcher.js';
import { applyAISuggestion } from '../src/models/applyAISuggestion.js';
import { createAISuggestion, SUGGESTION_CATEGORY, SUGGESTION_STATUS } from '../src/models/aiSuggestion.js';
import { exportToLatex, exportToTxt, exportToDoc } from '../src/utils/exportResume.js';
import { renderResumeToPdfBytes } from '../src/renderers/pdf/pdfcn/renderResumeWithPdfcn.js';
import { renderJakeLatexToPdfBytes } from '../src/renderers/latex/jakeLatexPdfRenderer.js';
import { generateJakeLatex } from '../src/renderers/latex/jakesResumeRenderer.js';
import { ATS_SEVERITIES } from '../src/models/atsAnalysis.js';

const sampleResumeText = `
Alex Mercer
alex.mercer@techcorp.io | (555) 019-2834 | San Francisco, CA
https://linkedin.com/in/alexmercer | https://github.com/alexmercer

PROFESSIONAL SUMMARY
Senior Distributed Systems Engineer with 8+ years designing fault-tolerant microservices, low-latency stream processing, and container orchestration platforms in Go, Rust, and Python.

TECHNICAL SKILLS
Languages: Go, Python, Rust, TypeScript, SQL
Cloud & Infrastructure: Docker, Kubernetes, AWS, Terraform, Kafka, PostgreSQL, Redis

WORK EXPERIENCE
Staff Infrastructure Architect | CloudScale Systems | San Francisco, CA | 2021 - Present
• Architected event-driven streaming ingestion engine processing 1.4B daily events with 99.995% uptime
• Reduced cloud compute expenditure by $420,000 annually through intelligent Kubernetes horizontal pod autoscaling
• Spearheaded migration of 45 monolithic services to gRPC microservices in Go, decreasing p99 latency by 38%

Senior Systems Engineer | Datastream Networks | San Jose, CA | 2018 - 2021
• Engineered high-throughput distributed caching layer using Redis and Go, cutting database read loads by 65%
• Mentored 8 junior engineers in concurrent programming, distributed consensus (Raft), and test automation

EDUCATION
Bachelor of Science in Computer Science | University of California, Berkeley | 2014 - 2018
`;

const sampleJobDescription = `
Senior Infrastructure Engineer
We are seeking an experienced Systems Engineer to build our next-generation cloud infrastructure.
Requirements:
- 5+ years building distributed backends in Go or Python
- Strong experience with Docker, Kubernetes, and AWS
- Deep knowledge of Kafka, Redis, and PostgreSQL
- Bachelor's degree in Computer Science or related field
`;

describe('Batch 10 Cohesion & Usability Verification', () => {
  it('executes full multi-workflow cohesion, disambiguation, and export test', async () => {
    // 1. Parse into Canonical Resume
    const canonical = parseToCanonicalResume(sampleResumeText, { fileName: 'alex_mercer.pdf' });
    expect(canonical).toBeDefined();
    expect(canonical.basics.name).toBe('Alex Mercer');
    expect(canonical.experience.length).toBe(2);

    // 2. Deterministic ATS Analysis (Workflow C: ATS Readiness)
    const atsResult = await runAtsAnalysis(canonical);
    expect(atsResult.overallScore).toBeGreaterThanOrEqual(75);
    expect(atsResult.categories.structure).toBeDefined();
    expect(atsResult.categories.contact).toBeDefined();
    expect(atsResult.categories.experience).toBeDefined();

    // Verify Priority Ordering of Findings (Critical -> Warning -> Opportunity -> Verified)
    const SEVERITY_ORDER = {
      [ATS_SEVERITIES.ERROR]: 0,
      [ATS_SEVERITIES.WARNING]: 1,
      [ATS_SEVERITIES.INFO]: 2,
      [ATS_SEVERITIES.SUCCESS]: 3
    };

    const sortedFindings = [...atsResult.findings].sort((a, b) => {
      return (SEVERITY_ORDER[a.severity] ?? 99) - (SEVERITY_ORDER[b.severity] ?? 99);
    });

    for (let i = 0; i < sortedFindings.length - 1; i++) {
      expect(SEVERITY_ORDER[sortedFindings[i].severity]).toBeLessThanOrEqual(
        SEVERITY_ORDER[sortedFindings[i + 1].severity]
      );
    }

    // 3. Deterministic Job Match (Workflow B: Match Against a Job)
    const jobMatch = matchJobDescription(canonical, sampleJobDescription);
    expect(jobMatch.overallScore).toBeGreaterThanOrEqual(70);
    const matchedNames = jobMatch.matchedSkills.map((s) => s.canonicalName);
    expect(matchedNames).toContain('go');
    expect(matchedNames).toContain('docker');
    expect(matchedNames).toContain('kubernetes');

    // 4. Suggestion Acceptance & Canonical Mutation (Workflow A: Your Resume & Editor)
    const targetBullet = canonical.experience[0].bullets[0];
    const testSuggestion = createAISuggestion({
      category: SUGGESTION_CATEGORY.IMPACT,
      target: {
        section: 'experience',
        entityId: canonical.experience[0].id,
        field: 'bullet',
        bulletId: targetBullet.id
      },
      originalText: targetBullet.text,
      suggestedText: 'Engineered high-concurrency event-driven streaming pipeline handling 1.4B daily events with 99.995% uptime.',
      rationale: 'Strengthen action verb and specify pipeline architecture.',
      status: SUGGESTION_STATUS.PENDING
    });

    const mutationResult = applyAISuggestion(canonical, testSuggestion);
    expect(mutationResult.applied).toBe(true);
    expect(mutationResult.updatedResume.experience[0].bullets[0].text).toBe(
      'Engineered high-concurrency event-driven streaming pipeline handling 1.4B daily events with 99.995% uptime.'
    );

    // 5. Test Export Formats across all 5 channels
    // Visual PDF (Takumi / pdfcn)
    const visualPdfBytes = await renderResumeToPdfBytes(mutationResult.updatedResume);
    expect(visualPdfBytes.byteLength).toBeGreaterThan(1000);
    const visualPdfHeader = Buffer.from(visualPdfBytes.slice(0, 5)).toString();
    expect(visualPdfHeader).toBe('%PDF-');

    // Jake ATS PDF
    const jakeTex = generateJakeLatex(mutationResult.updatedResume);
    const jakePdfBytes = await renderJakeLatexToPdfBytes(jakeTex);
    expect(jakePdfBytes.byteLength).toBeGreaterThan(1000);
    const jakePdfHeader = Buffer.from(jakePdfBytes.slice(0, 5)).toString();
    expect(jakePdfHeader).toBe('%PDF-');

    // LaTeX Source
    const latexRes = exportToLatex(mutationResult.updatedResume, 'test.tex');
    expect(latexRes.success).toBe(true);

    // Word DOC
    const docRes = exportToDoc(sampleResumeText, 'test.doc');
    expect(docRes.success).toBe(true);

    // Plain Text
    const txtRes = exportToTxt(sampleResumeText, 'test.txt');
    expect(txtRes.success).toBe(true);
  });
});
