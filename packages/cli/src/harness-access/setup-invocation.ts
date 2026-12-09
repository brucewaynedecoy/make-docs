import { makeDocsInvocation } from '../self/invocation';
import type { VerifiedExecutableIdentity } from './contract';

/** Use Track A's shared invocation formatter for the Codex refusal handoff. */
export function codexSetupInvocation(executable: Pick<VerifiedExecutableIdentity, 'path' | 'launchPath' | 'packageName' | 'packageVersion'>): string {
  return makeDocsInvocation({ argv1: executable.launchPath ?? executable.path, realpath: value => value }, executable.packageVersion);
}
