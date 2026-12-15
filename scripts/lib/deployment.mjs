const PENDING = new Set(['PENDING', 'PROVISIONING', 'RUNNING', 'CANCELLING']);
const FAILED = new Set(['FAILED', 'CANCELLED']);
/**
 * Decides the state of a deployment. `jobs` are Amplify job summaries, newest first.
 * With a commit ID, success requires a job for exactly that commit with status SUCCEED.
 * Without one, the newest job decides.
 */
export function evaluateJobs(jobs, commitId) {
  const list = Array.isArray(jobs) ? jobs : [];
  const candidates = commitId ? list.filter((j) => j?.commitId === commitId) : list.slice(0, 1);
  if (candidates.length === 0) return { state: 'pending', reason: commitId ? 'No job found for this commit yet.' : 'No jobs found.', job: undefined };
  const succeeded = candidates.find((j) => j.status === 'SUCCEED');
  if (succeeded) return { state: 'success', job: succeeded };
  const job = candidates[0];
  if (FAILED.has(job.status)) return { state: 'failed', reason: `Job ${job.jobId} finished with status ${job.status}.`, job };
  if (PENDING.has(job.status)) return { state: 'pending', reason: `Job ${job.jobId} is ${job.status}.`, job };
  return { state: 'failed', reason: `Job ${job.jobId} has unexpected status ${job.status}.`, job };
}
/** Polls until the job finishes or the timeout elapses. `list` returns job summaries newest first. */
export async function waitForDeployment({ list, commitId, timeoutMs, intervalMs, sleep, now }) {
  const started = now();
  for (;;) {
    const result = evaluateJobs(await list(), commitId);
    if (result.state !== 'pending') return result;
    if (now() - started + intervalMs > timeoutMs) return { ...result, state: 'timeout', reason: `Timed out after ${Math.round(timeoutMs / 1000)}s. ${result.reason ?? ''}`.trim() };
    await sleep(intervalMs);
  }
}
