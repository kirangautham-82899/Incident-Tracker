import jsPDF from 'jspdf';

const MARGIN = 20;

const startDocument = (title) => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFontSize(22);
    doc.setTextColor(41, 128, 185); // Blue
    doc.text(title, MARGIN, 20);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, MARGIN, 28);

    doc.setDrawColor(200);
    doc.line(MARGIN, 32, pageWidth - MARGIN, 32);
    return { doc, pageWidth };
};

const saveDocument = (doc, footer, fileName) => {
    const { width, height } = doc.internal.pageSize;
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(footer, width / 2, height - 20, { align: 'center' });
    doc.save(fileName);
};

export const generateIncidentPDF = (incident) => {
    const { doc, pageWidth } = startDocument('Incident Report');

    // Incident Details
    let yPos = 45;

    const addField = (label, value) => {
        doc.setFontSize(10);
        doc.setTextColor(100);
        doc.text(label.toUpperCase(), MARGIN, yPos);

        doc.setFontSize(12);
        doc.setTextColor(0);

        // Handle long text wrapping
        const splitText = doc.splitTextToSize(value || 'N/A', pageWidth - (MARGIN * 2));
        doc.text(splitText, MARGIN, yPos + 6);

        yPos += (splitText.length * 6) + 12;
    };

    // Basic Info
    addField("Incident ID", incident._id);
    addField("Title", incident.title);
    addField("Type", incident.type.toUpperCase());

    addField("Status", incident.status.toUpperCase());
    addField("Severity", (incident.severity || '').toUpperCase());
    addField("Reported", `${new Date(incident.createdAt).toLocaleString()} by ${incident.reporter?.name || 'Anonymous'}`);
    addField("Assigned Responder", incident.assignedTo?.name || 'Not assigned');
    addField("Confirmations", String(incident.verificationCount || 0));

    // Location
    const coords = incident.location?.coordinates;
    const coordText = coords?.length === 2 ? ` (${coords[1].toFixed(5)}, ${coords[0].toFixed(5)})` : '';
    addField("Location", `${incident.location?.address || 'Pinned on map'}${coordText}`);

    // Description
    addField("Description", incident.description);

    saveDocument(doc, 'Confidential - For Official Use Only', `incident-report-${incident._id.slice(-6)}.pdf`);
};

export const generateDashboardPDF = (stats, recentIncidents) => {
    const { doc } = startDocument('Command Center Status Report');

    // Stats Grid
    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text("System Metrics", MARGIN, 45);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Total Incidents: ${stats.total}`, MARGIN, 55);
    doc.text(`Open Incidents: ${stats.active}`, MARGIN, 60);
    doc.text(`High/Critical Open: ${stats.critical}`, MARGIN, 65);
    doc.text(`Resolved: ${stats.resolved}`, MARGIN, 70);

    // Recent Activity
    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text("Open Incidents (highest priority first)", MARGIN, 85);

    let yPos = 95;
    recentIncidents.slice(0, 14).forEach((incident, index) => {
        doc.setFontSize(10);
        doc.setTextColor(0);
        doc.text(`${index + 1}. ${incident.title} (${incident.type.toUpperCase()})`, MARGIN, yPos);

        doc.setFontSize(8);
        doc.setTextColor(100);
        doc.text(`   Status: ${incident.status.toUpperCase()} | Severity: ${(incident.severity || "").toUpperCase()} | Reporter: ${incident.reporter?.name || 'Anon'}`, MARGIN, yPos + 5);

        yPos += 12;
    });

    saveDocument(doc, 'Official System Generation - Confidential', `system-status-${new Date().toISOString().slice(0, 10)}.pdf`);
};
