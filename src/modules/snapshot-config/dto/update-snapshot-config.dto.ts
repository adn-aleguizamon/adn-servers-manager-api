import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateSnapshotConfigDto } from './create-snapshot-config.dto';

export class UpdateSnapshotConfigDto extends PartialType(
  OmitType(CreateSnapshotConfigDto, ['netcupServerId'] as const),
) {}
