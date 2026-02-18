import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  NotFoundException,
} from '@nestjs/common';
import { SnapshotExecutionService } from './snapshot-execution.service';
import { ExecutionQueryDto } from './dto/execution-query.dto';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';

@Controller('snapshot-executions')
@UseGuards(SsoAuthGuard)
export class SnapshotExecutionController {
  constructor(
    private readonly snapshotExecutionService: SnapshotExecutionService,
  ) {}

  @Get()
  async listExecutions(@Query() query: ExecutionQueryDto) {
    return this.snapshotExecutionService.findAll(query);
  }

  @Get('active')
  async listActiveExecutions() {
    return this.snapshotExecutionService.findActive();
  }

  @Get(':id')
  async getExecutionDetail(@Param('id') id: string) {
    const execution = await this.snapshotExecutionService.findOne(id);

    if (!execution) {
      throw new NotFoundException(`Ejecución con ID ${id} no encontrada`);
    }

    return execution;
  }
}
