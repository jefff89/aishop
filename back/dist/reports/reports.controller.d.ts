import { CreateReportDto } from './dtos/create-report-dto';
import { ReportsService } from './reports.service';
import { ApprovedReportDto } from './dtos/approve-report.dto';
import { GetEstimateDto } from './dtos/get-estimate.dto';
import type { AuthenticatedUser } from "../users/auth/strategies/jwt.strategy";
export declare class ReportsController {
    private reportsService;
    constructor(reportsService: ReportsService);
    getEstimate(query: GetEstimateDto): Promise<any>;
    createReport(body: CreateReportDto, user: AuthenticatedUser): Promise<import("./report.entity").Report>;
    approvedReport(id: string, body: ApprovedReportDto): Promise<import("./report.entity").Report>;
}
