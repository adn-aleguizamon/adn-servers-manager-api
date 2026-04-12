export interface SyncProgress {
  syncId: string;
  status: 'running' | 'completed' | 'failed';
  totalServers: number;
  processedServers: number;
  totalDatabases: number;
  createdDatabases: number;
  updatedDatabases: number;
  deactivatedDatabases: number;
  reactivatedDatabases: number;
  errors: string[];
  currentServer?: string;
  startedAt: Date;
  completedAt?: Date;
}
