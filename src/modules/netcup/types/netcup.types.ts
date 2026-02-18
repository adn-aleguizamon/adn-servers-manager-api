export interface NetcupServer {
  id: number;
  name: string;
  nickname: string;
  hostname: string;
  disabled: boolean;
  template?: {
    name: string;
    type: string;
  };
  serverLiveInfo?: NetcupServerLiveInfo;
}

export interface NetcupServerLiveInfo {
  state: string;
  cpuCount: number;
  currentServerMemoryInMiB: number;
  disks: NetcupDisk[];
  interfaces: NetcupInterface[];
}

export interface NetcupDisk {
  dev: string;
  capacityInMiB: number;
  allocationInMiB: number;
}

export interface NetcupInterface {
  mac: string;
  ipv4Addresses: string[];
  ipv6Addresses: string[];
}

export interface NetcupSnapshot {
  name: string;
  description?: string;
  size: number;
  state: string;
  createdAt: string;
}

export interface NetcupTask {
  id: number;
  uuid: string;
  serverId: number;
  name: string;
  state: string;
  progress: number;
  message?: string;
  startedAt: string;
  finishedAt?: string;
}

export interface DryRunResult {
  canCreate: boolean;
  errors: string[];
}

export interface CreateSnapshotResult {
  name: string;
  state: string;
  task: {
    uuid: string;
    state: string;
  };
}
