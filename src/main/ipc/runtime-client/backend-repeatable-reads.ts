import type { BackendCoreIpcInvokeChannel } from '#shared/backend/backend-runtime-contract'
import type { BackendControlCallOptions } from '../../backend-desktop/backend-held-calls'
import {
  FILE_WATCH_CHANNELS,
  FILESYSTEM_WATCHER_CHANNELS,
  LOCAL_LOG_TAIL_CHANNELS
} from '#shared/backend/backend-filesystem-ipc-channels'
import { LOCAL_EXECUTION_HOST_ID } from '#shared/execution-host/execution-host'

const repeatableReads = new Set<BackendCoreIpcInvokeChannel>([
  'ephemeralVm:listRecipes',
  'ephemeralVm:listRecipeCatalog',
  'ephemeralVm:listRuntimes',
  'ephemeralVm:listPendingCheckouts',
  'ephemeralVm:listCredentialEnvNames',
  'app:holdsStructuredAgentSessions',
  'app:getFloatingTerminalCwd',
  'app:getFloatingMarkdownDirectory',
  'settings:get',
  'ui:get',
  'onboarding:get',
  'gh:checkOrcaStarred',
  'gh:getProjectViewTable',
  'gh:listWorkItems',
  'gh:prCheckDetails',
  'gh:prChecks',
  'gh:prComments',
  'gh:prFileContents',
  'gh:projectWorkItemDetailsBySlug',
  'gh:workItemDetails',
  'gitlab:listWorkItems',
  'repos:list',
  'repos:listWslMoved',
  'repos:listHostCatalogSnapshots',
  'projects:list',
  'projectHostSetups:list',
  'projectGroups:list',
  'folderWorkspaces:list',
  'session:list-host-ids',
  'session:list-pure-client-frozen',
  'worktrees:listKnownLocal',
  'worktrees:listKnownForExecutionHost'
])

/** Windows ask for these again by themselves, on return or on focus; a waiting one would run twice or outlive its owner. */
const askedAgainOnReturn = new Set<string>([
  ...FILE_WATCH_CHANNELS,
  ...FILESYSTEM_WATCHER_CHANNELS,
  ...LOCAL_LOG_TAIL_CHANNELS,
  'agentStatus:getSnapshot',
  'app:bunAotRuntime:getStatus',
  'memory:getSnapshot',
  'pty:management:macTccAttribution',
  'pty:management:severedDaemon',
  'pty:management:unkeptTerminals',
  'runtime:getTerminalDrivers',
  'runtime:getTerminalFitOverrides'
])

/** Only what a person did waits. Unset for a paired server, whose own timeouts could pass first. */
export function whenBackendAway(channel: string): BackendControlCallOptions['whenAway'] {
  if (channel.startsWith('runtimeEnvironments:')) {
    return undefined
  }
  return askedAgainOnReturn.has(channel) ? 'fail' : 'wait'
}

export function isRepeatableRead(channel: BackendCoreIpcInvokeChannel, args: unknown[]): boolean {
  if (channel === 'session:get') {
    return args[1] === undefined
  }
  if (channel === 'worktrees:listDetected') {
    const request = args[0]
    return (
      typeof request === 'object' &&
      request !== null &&
      'executionHostId' in request &&
      request.executionHostId === LOCAL_EXECUTION_HOST_ID
    )
  }
  return repeatableReads.has(channel)
}
