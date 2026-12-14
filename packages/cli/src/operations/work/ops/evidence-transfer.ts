import {z} from 'zod';
import {readFileSync,realpathSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {assertManagedPathHasNoSymlinks,PACKAGE_ROOT} from '../../../utils';
import {assertExportDestination} from '../work-queue/queue';
import {findRepoRoot} from '../../shared';
import {resolveProjectIdentity,resolveStoreRoot,withStoreDatabase} from '../../../store';
import {validateInstallationStoreRoot} from '../../../store/installation-state';
import {exportEvidence,importEvidence,readEvidenceFile} from '../../../store/evidence-transfer';
import {canonicalEvidenceJson} from '../../../store/evidence-identity';
import {STORE_READ_PROJECT_READ_ACCESS,STORE_WRITE_PROJECT_READ_ACCESS} from '../../access';
import type {OperationDefinition} from '../../registry';
import {OperationError} from '../../types';
const schema=z.object({file:z.string().min(1),repoRoot:z.string().min(1).optional(),storeRoot:z.string().min(1).optional()}).strict();
const producer=JSON.parse(readFileSync(path.join(PACKAGE_ROOT,'package.json'),'utf8')) as {name:string;version:string};
export const workEvidenceTransferOperations:OperationDefinition[]=(['export','import'] as const).map(action=>({
 id:`work.evidence.${action}`,mcp:{profiles:['workflow'],defaultExposure:'deferred'},summary:action==='export'?'Export complete project evidence as canonical JSON.':'Import a whole evidence file atomically; unproven values remain history only.',mutates:'write',access:action==='export'?{store:'read',project:'write',hostConfig:'none'}:STORE_WRITE_PROJECT_READ_ACCESS,status:'active',inputSchema:schema,
 handler(input:z.infer<typeof schema>,context){
  const base = input.repoRoot ?? context.cwd;
  const filePath = path.resolve(base,input.file);
  const checkout = findRepoRoot(base);
  const root = realpathSync(checkout);
  // Explicit external files are supported. A path inside the checkout may not redirect there.
  for (const spelling of new Set([checkout, root])) {
    const relative = path.relative(spelling,filePath);
    if (relative !== '..' && !relative.startsWith('..'+path.sep) && !path.isAbsolute(relative)) {
      assertManagedPathHasNoSymlinks(root,relative);
    }
  }
  if (action === 'export') assertExportDestination(root,filePath,'--out');
  const data=action==='import'?readEvidenceFile(filePath):null;
  const identity=resolveProjectIdentity(root);if(identity.status!=='resolved')throw new OperationError('Set up Make Docs in this project before transferring evidence.');
  const store=validateInstallationStoreRoot(root,resolveStoreRoot(input.storeRoot?{storeRoot:input.storeRoot}:{}));
  return withStoreDatabase(store,db=>{if(action==='import')return importEvidence(db,identity.projectId,data);const file=exportEvidence(db,identity.projectId,{name:producer.name,version:producer.version});writeFileSync(filePath,canonicalEvidenceJson(file),{encoding:'utf8',flag:'wx'});return {status:'exported',events:file.events.length,file:filePath};});
 }
}));
