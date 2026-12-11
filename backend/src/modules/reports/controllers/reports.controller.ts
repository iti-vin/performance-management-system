import { Controller, Get, NotFoundException, Param, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiForbiddenResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiParam, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { REPORT_IDS, reportIdSchema, reportQuerySchema, type ReportOptionsDto, type ReportTableDto } from '@pms/shared-types';
import { ApiErrorResponseDto } from '../../../common/dtos/api-response.dto.js';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard.js';
import type { AuthedUser } from '../../employees/types/authed-user.types.js';
import { parsed } from '../../review-cycles/controllers/parsed-input.js';
import { ReportsService } from '../services/reports.service.js';

/** HR and managers read reports. Who sees which row is decided in the service, from the account. */
@ApiTags('Reports')
@Controller('reports')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Unauthorized', type: ApiErrorResponseDto })
@ApiForbiddenResponse({ description: 'only HR and managers read reports', type: ApiErrorResponseDto })
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  // Before `:reportId`, so that "options" is never read as a report.
  @Get('options')
  @ApiOperation({ summary: 'the choices of the filter dialogs, limited to what you may read' })
  @ApiOkResponse({ description: 'employees, departments, positions, cycles, and competencies' })
  async options(@Req() req: { user: AuthedUser }): Promise<ReportOptionsDto> {
    return this.service.options(req.user.userId);
  }

  @Get(':reportId')
  @ApiOperation({ summary: 'one report as a table: from, to, asOf, and the filters of that report' })
  @ApiParam({ name: 'reportId', enum: [...REPORT_IDS] })
  @ApiOkResponse({ description: 'the columns, rows, summary, and applied filters' })
  @ApiBadRequestResponse({ description: 'a bad or unknown query key', type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ description: 'no such report', type: ApiErrorResponseDto })
  async table(
    @Param('reportId') reportId: string,
    @Query() query: Record<string, unknown>,
    @Req() req: { user: AuthedUser },
  ): Promise<ReportTableDto> {
    const id = reportIdSchema.safeParse(reportId);
    if (!id.success) throw new NotFoundException('Report not found.');
    return this.service.table(req.user.userId, id.data, parsed(reportQuerySchema(id.data), query, 'query'));
  }
}
