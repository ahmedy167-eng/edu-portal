import jsPDF from 'jspdf';
import 'jspdf-autotable';

interface LogEntry {
  user: string;
  email: string;
  action: string;
  ip_address: string;
  device: string;
  browser: string;
  os: string;
  timestamp: string;
  status: string;
}

interface PDFTableData {
  ip: string;
  count: number;
  lastAccess: string;
  users: string;
}

interface DeviceTableData {
  device: string;
  browser: string;
  count: number;
  lastAccess: string;
  users: string;
}

export function exportLogsToPDF(
  activityData: any[],
  ipData: any[],
  deviceData: any[],
  filename: string = 'audit_logs_report.pdf'
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let yPosition = 15;

  // Header
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('AUDIT LOGS REPORT', pageWidth / 2, yPosition, { align: 'center' });

  // Date
  yPosition += 10;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generated on: ${new Date().toLocaleString()}`, pageWidth / 2, yPosition, { align: 'center' });
  doc.text(`Total Records: ${activityData.length}`, pageWidth / 2, yPosition + 6, { align: 'center' });

  // Line separator
  yPosition += 16;
  doc.setDrawColor(0);
  doc.line(10, yPosition, pageWidth - 10, yPosition);

  // Activity Timeline Section
  yPosition += 8;
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('ACTIVITY TIMELINE', 12, yPosition);
  yPosition += 2;

  // Activity Table
  const activityTableData = activityData.map((log: any) => [
    log.email || 'Unknown',
    log.action || 'Unknown',
    log.ip_address || 'Unknown',
    `${log.browser || 'Unknown'} / ${log.os || 'Unknown'}`,
    formatTimeCompact(log.timestamp),
    log.status || 'Unknown'
  ]);

  (doc as any).autoTable({
    startY: yPosition,
    head: [['User Email', 'Action', 'IP Address', 'Browser / OS', 'Time', 'Status']],
    body: activityTableData,
    theme: 'grid',
    fontSize: 9,
    columnStyles: {
      0: { cellWidth: 28 },
      1: { cellWidth: 22 },
      2: { cellWidth: 28 },
      3: { cellWidth: 30 },
      4: { cellWidth: 25 },
      5: { cellWidth: 15 }
    },
    headerStyles: {
      fillColor: [41, 128, 185],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 10,
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: [240, 245, 250]
    },
    margin: { left: 10, right: 10 },
    didDrawPage: (data: any) => {
      // Footer
      const pageCount = (doc as any).internal.getPages().length;
      doc.setFontSize(9);
      doc.setFont('helvetica', 'italic');
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        pageWidth / 2,
        pageHeight - 10,
        { align: 'center' }
      );
    }
  });

  // Get final Y position after activity table
  yPosition = (doc as any).lastAutoTable.finalY + 15;

  // Check if we need a new page
  if (yPosition > pageHeight - 50) {
    doc.addPage();
    yPosition = 15;
  }

  // IP Tracking Section
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('IP TRACKING ANALYSIS', 12, yPosition);
  yPosition += 2;

  const ipTableData = ipData.map((ip: any) => [
    ip.ip || 'Unknown',
    ip.count.toString(),
    ip.lastAccess ? formatTimeCompact(ip.lastAccess) : 'Unknown',
    ip.users.join(', ') || 'Unknown'
  ]);

  (doc as any).autoTable({
    startY: yPosition,
    head: [['IP Address', 'Access Count', 'Last Access', 'Associated Users']],
    body: ipTableData,
    theme: 'grid',
    fontSize: 9,
    columnStyles: {
      0: { cellWidth: 35 },
      1: { cellWidth: 25 },
      2: { cellWidth: 25 },
      3: { cellWidth: 65 }
    },
    headerStyles: {
      fillColor: [46, 164, 79],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 10,
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: [240, 250, 245]
    },
    margin: { left: 10, right: 10 },
    didDrawPage: (data: any) => {
      const pageCount = (doc as any).internal.getPages().length;
      doc.setFontSize(9);
      doc.setFont('helvetica', 'italic');
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        pageWidth / 2,
        pageHeight - 10,
        { align: 'center' }
      );
    }
  });

  yPosition = (doc as any).lastAutoTable.finalY + 15;

  // Check if we need a new page
  if (yPosition > pageHeight - 50) {
    doc.addPage();
    yPosition = 15;
  }

  // Device Signature Section
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('DEVICE SIGNATURE ANALYSIS', 12, yPosition);
  yPosition += 2;

  const deviceTableData = deviceData.map((device: any) => [
    device.device || 'Unknown',
    device.browser || 'Unknown',
    device.count.toString(),
    device.lastAccess ? formatTimeCompact(device.lastAccess) : 'Unknown',
    device.users.join(', ') || 'Unknown'
  ]);

  (doc as any).autoTable({
    startY: yPosition,
    head: [['Device', 'Browser', 'Count', 'Last Access', 'Users']],
    body: deviceTableData,
    theme: 'grid',
    fontSize: 9,
    columnStyles: {
      0: { cellWidth: 25 },
      1: { cellWidth: 35 },
      2: { cellWidth: 20 },
      3: { cellWidth: 25 },
      4: { cellWidth: 45 }
    },
    headerStyles: {
      fillColor: [155, 89, 182],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 10,
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: [248, 243, 250]
    },
    margin: { left: 10, right: 10 },
    didDrawPage: (data: any) => {
      const pageCount = (doc as any).internal.getPages().length;
      doc.setFontSize(9);
      doc.setFont('helvetica', 'italic');
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        pageWidth / 2,
        pageHeight - 10,
        { align: 'center' }
      );
    }
  });

  // Summary Page
  doc.addPage();
  yPosition = 15;

  // Summary Header
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('SUMMARY STATISTICS', 12, yPosition);
  yPosition += 12;

  // Summary statistics
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');

  const stats = [
    [`Total Access Events:`, activityData.length.toString()],
    [`Unique IP Addresses:`, ipData.length.toString()],
    [`Unique Devices:`, deviceData.length.toString()],
    [`Report Generated:`, new Date().toLocaleString()],
    [`Document Version:`, '1.0']
  ];

  stats.forEach((stat, index) => {
    doc.setFont('helvetica', 'bold');
    doc.text(stat[0], 20, yPosition + index * 8);
    doc.setFont('helvetica', 'normal');
    doc.text(stat[1], 80, yPosition + index * 8);
  });

  // Save PDF
  doc.save(filename);
}

function formatTimeCompact(date: Date | string): string {
  if (typeof date === 'string') {
    date = new Date(date);
  }
  return date.toLocaleString('en-US', {
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
}
