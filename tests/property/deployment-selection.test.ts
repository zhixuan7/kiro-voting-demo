import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { evaluateJobs } from '../../scripts/lib/deployment.mjs';
// Feature: bookspace, Property 20: Deployment job selection
// Validates: Requirements 20.2, 20.4
const statuses = ['PENDING', 'PROVISIONING', 'RUNNING', 'FAILED', 'SUCCEED', 'CANCELLING', 'CANCELLED'] as const;
const commitArb = fc.constantFrom('aaa111', 'bbb222', 'ccc333', 'ddd444');
const jobsArb = fc.array(
  fc.record({ jobId: fc.nat(1000).map(String), commitId: commitArb, status: fc.constantFrom(...statuses) }),
  { maxLength: 12 },
);
describe('Property 20: Deployment job selection', () => {
  it('succeeds iff a job for the target commit has SUCCEED', () => {
    fc.assert(
      fc.property(jobsArb, commitArb, (jobs, target) => {
        const expected = jobs.some((j) => j.commitId === target && j.status === 'SUCCEED');
        const result = evaluateJobs(jobs, target);
        expect(result.state === 'success').toBe(expected);
        if (result.state === 'success') expect(result.job.commitId).toBe(target);
      }),
      { numRuns: 300 },
    );
  });
  it('never reports success from older successful jobs of other commits', () => {
    fc.assert(
      fc.property(jobsArb, (jobs) => {
        const others = jobs.filter((j) => j.commitId !== 'aaa111');
        expect(evaluateJobs(others, 'aaa111').state).not.toBe('success');
      }),
      { numRuns: 100 },
    );
  });
  it('reports a failed terminal job as failed, not pending', () => {
    expect(evaluateJobs([{ jobId: '1', commitId: 'aaa111', status: 'FAILED' }], 'aaa111').state).toBe('failed');
    expect(evaluateJobs([{ jobId: '1', commitId: 'aaa111', status: 'RUNNING' }], 'aaa111').state).toBe('pending');
  });
});
