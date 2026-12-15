import { readFile } from 'node:fs/promises';
import { DescribeStacksCommand, ListStacksCommand } from '@aws-sdk/client-cloudformation';
import { GetAppCommand, ListAppsCommand } from '@aws-sdk/client-amplify';
const LIVE = ['CREATE_COMPLETE', 'UPDATE_COMPLETE', 'UPDATE_ROLLBACK_COMPLETE'];
/** Reads table names written by the Amplify backend (`custom.tables`), if the outputs file exists. */
export async function readAmplifyOutputs(path = 'amplify_outputs.json', read = readFile) {
  try {
    const json = JSON.parse(await read(path, 'utf8'));
    return json?.custom ?? undefined;
  } catch {
    return undefined;
  }
}
/**
 * Finds a CloudFormation output whose key ends with `outputKey` across the BookSpace table stacks.
 * `stackFilter` narrows by substring of the stack name (for example the Amplify app ID or branch).
 */
export async function findStackOutput(cfn, outputKey, stackFilter) {
  const matches = [];
  let token;
  do {
    const page = await cfn.send(new ListStacksCommand({ StackStatusFilter: LIVE, NextToken: token }));
    for (const s of page.StackSummaries ?? []) {
      if (!s.StackName.includes('BookSpaceTables')) continue;
      if (stackFilter && !s.StackName.includes(stackFilter)) continue;
      const { Stacks } = await cfn.send(new DescribeStacksCommand({ StackName: s.StackId ?? s.StackName }));
      for (const stack of Stacks ?? []) {
        const out = (stack.Outputs ?? []).find((o) => o.OutputKey?.endsWith(outputKey));
        if (out?.OutputValue) matches.push({ value: out.OutputValue, at: new Date(stack.LastUpdatedTime ?? stack.CreationTime ?? 0).getTime(), stack: stack.StackName });
      }
    }
    token = page.NextToken;
  } while (token);
  matches.sort((a, b) => b.at - a.at);
  return { value: matches[0]?.value, candidates: matches.length };
}
/** Resolves the physical table name: explicit value, then amplify_outputs.json, then CloudFormation. */
export async function resolveTable({ explicit, outputsKey, cfnKey, outputs, cfn, stackFilter }) {
  if (explicit) return { name: explicit, source: 'argument-or-env' };
  const fromOutputs = outputs?.tables?.[outputsKey];
  if (fromOutputs) return { name: fromOutputs, source: 'amplify_outputs.json' };
  if (cfn) {
    const { value, candidates } = await findStackOutput(cfn, cfnKey, stackFilter);
    if (value) return { name: value, source: 'cloudformation', candidates };
  }
  return { name: undefined, source: undefined };
}
/** Resolves the Amplify app URL from the app's default domain. */
export async function resolveAppUrl(amplify, { appId, branch, appName }) {
  let app;
  if (appId) {
    app = (await amplify.send(new GetAppCommand({ appId }))).app;
  } else if (appName) {
    const { apps } = await amplify.send(new ListAppsCommand({}));
    app = (apps ?? []).find((a) => a.name === appName);
  }
  if (!app?.defaultDomain) return undefined;
  return `https://${branch || 'main'}.${app.defaultDomain}`;
}
