import io
import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Response, Query
from fastapi.responses import StreamingResponse
from typing import Optional
from app.database.mongodb import get_mongodb
from app.schemas.schemas import ApiResponse, ReportSummaryResponse, MonthlyRiskReportResponse
from app.security.dependencies import get_current_user, CurrentUser, require_roles, log_audit_event
from app.services.report_service import report_service

router = APIRouter(tags=["Patient Reports & Clinical Analytics"])


@router.get("/patients/{patient_id}/report", response_model=ApiResponse[ReportSummaryResponse])
def get_patient_report_data(
    patient_id: int,
    db=Depends(get_mongodb),
    current_user: CurrentUser = Depends(get_current_user)
):
    """Retrieve full aggregated clinical report dataset for a patient."""
    patient = db["patients"].find_one({"id": patient_id})
    if not patient:
        from app.services.dataset_service import dataset_service
        patient = dataset_service.get_patient_by_id(patient_id)
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient record with ID {patient_id} not found."
        )

    log_audit_event(
        db=db,
        user=current_user,
        action="PATIENT_REPORT_VIEWED",
        resource="reports",
        patient_id=patient_id
    )

    try:
        report_data = report_service.get_full_report_data(patient_id, db)
        return ApiResponse(
            success=True,
            data=report_data,
            message="Patient clinical report aggregated successfully"
        )
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error generating patient report: {str(e)}"
        )


@router.get("/patients/{patient_id}/report/pdf")
def export_patient_report_pdf(
    patient_id: int,
    report_type: str = "discharge",
    db=Depends(get_mongodb),
    current_user: CurrentUser = Depends(get_current_user)
):
    """Generate and stream high-quality clinical summary PDF report."""
    patient = db["patients"].find_one({"id": patient_id})
    if not patient:
        from app.services.dataset_service import dataset_service
        patient = dataset_service.get_patient_by_id(patient_id)
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient record with ID {patient_id} not found."
        )

    log_audit_event(
        db=db,
        user=current_user,
        action="PATIENT_REPORT_PDF_DOWNLOADED",
        resource="reports_pdf",
        patient_id=patient_id
    )

    try:
        pdf_bytes = report_service.generate_pdf(patient_id, db, report_type=report_type)
        prefix = "Discharge_Summary" if report_type == "discharge" else "Clinical_Report"
        mrn_clean = str(patient.get('mrn', f'P{patient_id}')).replace(" ", "_")
        filename = f"{prefix}_{mrn_clean}.pdf"
        
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
                "Content-Type": "application/pdf",
                "Access-Control-Expose-Headers": "Content-Disposition"
            }
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error compiling PDF report: {str(e)}"
        )


@router.get("/reports/monthly-risk", response_model=ApiResponse[MonthlyRiskReportResponse])
def get_monthly_risk_report(
    month: Optional[str] = Query(None, description="Month in YYYY-MM format, e.g. 2026-08"),
    db=Depends(get_mongodb),
    current_user: CurrentUser = Depends(require_roles(["physician", "care_coordinator", "administrator"]))
):
    """
    Retrieves monthly risk rollup aggregation including patient risk tier distribution,
    high/critical intervention completion tracking, and longitudinal trends.
    """
    target_month = month or datetime.datetime.utcnow().strftime("%Y-%m")
    
    log_audit_event(
        db=db,
        user=current_user,
        action="MONTHLY_RISK_REPORT_VIEWED",
        resource="reports",
        details={"month": target_month}
    )

    try:
        report = report_service.get_monthly_risk_report(target_month, db)
        return ApiResponse(
            success=True,
            data=MonthlyRiskReportResponse(**report),
            message=f"Monthly risk rollup for {target_month} aggregated successfully"
        )
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error compiling monthly risk report: {str(e)}"
        )


@router.get("/reports/monthly-risk/export")
def export_monthly_risk_report(
    month: Optional[str] = Query(None, description="Month in YYYY-MM format, e.g. 2026-08"),
    format: str = Query("csv", description="Export format: csv or pdf"),
    db=Depends(get_mongodb),
    current_user: CurrentUser = Depends(require_roles(["physician", "care_coordinator", "administrator"]))
):
    """Generates and streams a downloadable monthly risk report in CSV format."""
    target_month = month or datetime.datetime.utcnow().strftime("%Y-%m")

    log_audit_event(
        db=db,
        user=current_user,
        action="MONTHLY_RISK_REPORT_EXPORTED",
        resource="reports",
        details={"month": target_month, "format": format}
    )

    try:
        csv_content = report_service.generate_monthly_risk_csv(target_month, db)
        filename = f"MedInsight_Monthly_Risk_Report_{target_month}.csv"
        
        return Response(
            content=csv_content.encode("utf-8"),
            media_type="text/csv",
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
                "Content-Type": "text/csv; charset=utf-8",
                "Access-Control-Expose-Headers": "Content-Disposition"
            }
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error exporting monthly risk report: {str(e)}"
        )
