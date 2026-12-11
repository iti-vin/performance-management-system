import { BadRequestException, NotFoundException, RequestMethod } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard.js';
import { ReportsController } from './reports.controller.js';

const request = { user: { userId: 'account-7' } } as never;
const period = { from: '2026-10-01', to: '2026-12-31', asOf: '2026-12-11' };
const controllerWith = () => {
  const service = { table: vi.fn(async () => 'table'), options: vi.fn(async () => 'options') };
  return { service, controller: new ReportsController(service as never) };
};

describe('ReportsController', () => {
  it('serves GET reports behind the token guard', () => {
    expect(Reflect.getMetadata('__guards__', ReportsController)).toContain(JwtAuthGuard);
    expect(Reflect.getMetadata('path', ReportsController)).toBe('reports');
    expect(Reflect.getMetadata('path', ReportsController.prototype.options)).toBe('options');
    expect(Reflect.getMetadata('path', ReportsController.prototype.table)).toBe(':reportId');
    expect(Reflect.getMetadata('method', ReportsController.prototype.table)).toBe(RequestMethod.GET);
  });

  it('reads the report for the signed-in account with the filters of the query', async () => {
    const { controller, service } = controllerWith();

    await controller.table('evaluation-summary', { ...period, releaseStatus: 'released' }, request);
    await controller.options(request);

    expect(service.table).toHaveBeenCalledWith('account-7', 'evaluation-summary', { ...period, releaseStatus: 'released' });
    expect(service.options).toHaveBeenCalledWith('account-7');
  });

  it('answers 404 to an unknown report and reads nothing', async () => {
    const { controller, service } = controllerWith();

    await expect((async () => controller.table('payroll', period, request))()).rejects.toThrow(NotFoundException);
    expect(service.table).not.toHaveBeenCalled();
  });

  it.each([
    ['a missing date', { from: period.from, to: period.to }],
    ['a reversed period', { ...period, from: '2027-01-01' }],
    ['a company of the caller choice', { ...period, company: 'Other' }],
    ['a filter of another report', { ...period, noticeStatus: 'issued' }],
    ['a repeated key', { ...period, department: ['Design', 'Engineering'] }],
  ])('answers 400 to %s, and reads nothing', async (_name, query) => {
    const { controller, service } = controllerWith();

    await expect((async () => controller.table('evaluation-summary', query, request))()).rejects.toThrow(BadRequestException);
    expect(service.table).not.toHaveBeenCalled();
  });
});
