import { FuelLog, MaintenanceLog, PartSchedule } from '../types';

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportFuelFlowCsv(
  fuelLogs: FuelLog[],
  maintenanceLogs: MaintenanceLog[],
  partSchedules: PartSchedule[]
): void {
  const lines: string[] = [];

  lines.push('=== FUEL FILL-UP LOGS ===');
  lines.push('Date,Distance (KM),Liters,Price/L (BDT),Total Cost (BDT),Efficiency (KM/L),Fuel Grade,Odometer (KM),Notes');
  for (const log of fuelLogs) {
    lines.push(
      [
        log.date,
        log.travelKm,
        log.liters.toFixed(2),
        log.perLiterCost,
        log.totalCost,
        log.efficiency.toFixed(2),
        log.fuelGrade,
        log.odometerKm ?? '',
        log.notes ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  lines.push('');
  lines.push('=== MAINTENANCE & SERVICE LOGS ===');
  lines.push('Date,Service Title,Category,Odometer (KM),Total Cost (BDT),Notes');
  for (const log of maintenanceLogs) {
    lines.push(
      [
        log.date,
        log.serviceTitle,
        log.category ?? '',
        log.odometerKm,
        log.totalCost,
        log.notes ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  lines.push('');
  lines.push('=== PART CHANGE SCHEDULES ===');
  lines.push('Part Name,Category,Interval (KM),Interval (Months),Last Changed (KM),Last Changed Date,Recommended Brand,Notes');
  for (const part of partSchedules) {
    lines.push(
      [
        part.partName,
        part.category,
        part.intervalKm,
        part.intervalMonths ?? '',
        part.lastChangedKm,
        part.lastChangedDate,
        part.recommendedBrand ?? '',
        part.notes ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  const csvContent = '\uFEFF' + lines.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().split('T')[0];
  link.href = url;
  link.download = `fuelflow-backup-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
