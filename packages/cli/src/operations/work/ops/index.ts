import { workEvidenceTransferOperations } from './evidence-transfer';
import { workEvidenceCheckpointOperation } from './evidence-checkpoint';
import type { OperationDefinition } from "../../registry";
import { workEvidenceReadOperation } from "./evidence-read";
import { workEvidenceRecordOperation } from "./evidence-record";
import { workItemResolveOperation } from "./item-resolve";
import {
  workBacklogCacheLookupOperation,
  workBacklogCacheWriteOperation,
} from "../backlog/cache-operation";
import { workBacklogSnapshotOperation } from "../backlog/operation";

/**
 * The retained work-operation slots (R-RUN-1): the tight work-item identity
 * resolver and the work-execution evidence record/read pair keyed to that
 * canonical identity. Everything else the legacy work domain carried is
 * pruned per the migrated-operations inventory disposition.
 */
export const workOperations: OperationDefinition[] = [
  workEvidenceCheckpointOperation,
  ...workEvidenceTransferOperations,
  workItemResolveOperation as OperationDefinition,
  workEvidenceRecordOperation as OperationDefinition,
  workEvidenceReadOperation as OperationDefinition,
  workBacklogSnapshotOperation as OperationDefinition,
  workBacklogCacheLookupOperation as OperationDefinition,
  workBacklogCacheWriteOperation as OperationDefinition,
];

export {
  workBacklogCacheLookupOperation,
  workBacklogCacheWriteOperation,
  workBacklogSnapshotOperation,
  workEvidenceReadOperation,
  workEvidenceRecordOperation,
  workItemResolveOperation,
};
