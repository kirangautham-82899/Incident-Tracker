import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import 'leaflet.markercluster';
import 'leaflet.heat';
import { TYPE_COLORS, STATUS_LABELS, SEVERITY_LABELS } from '../../utils/constants';
import { escapeHtml } from '../../utils/helpers';

// Severity-sized dot with a white ring; critical open incidents pulse
const markerIcon = (type, severity, status) => {
    const color = TYPE_COLORS[type] || '#52627D';
    const size = { critical: 22, high: 18, medium: 15, low: 13 }[severity] || 15;
    const closed = status === 'resolved' || status === 'false';
    const pulse = severity === 'critical' && !closed
        ? `<span class="animate-pulse-dot" style="position:absolute;inset:0;border-radius:999px;background:${color}"></span>`
        : '';
    return L.divIcon({
        html: `<span style="position:relative;display:block;width:${size}px;height:${size}px">${pulse}<span style="position:absolute;inset:0;border-radius:999px;background:${color};opacity:${closed ? 0.35 : 1};box-shadow:0 0 0 3px #fff,0 4px 12px rgba(11,27,54,.5)"></span></span>`,
        className: '',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -size / 2 - 4]
    });
};

const clusterIcon = (cluster) => {
    const count = cluster.getChildCount();
    const size = count > 20 ? 46 : count > 5 ? 40 : 34;
    return L.divIcon({
        html: `<div style="width:${size}px;height:${size}px;background:#10306E;color:#fff;border-radius:999px;display:flex;align-items:center;justify-content:center;font:700 16px Barlow,system-ui;box-shadow:0 0 0 4px rgba(255,214,31,.9),0 4px 14px rgba(11,27,54,.45)">${count}</div>`,
        className: '',
        iconSize: L.point(size, size)
    });
};

const validCoords = (inc) => {
    const c = inc.location?.coordinates;
    return Array.isArray(c) && c.length === 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]);
};

// [left, top] space to keep clear of pins
const DEFAULT_PADDING = [40, 40];

const IncidentMap = ({ incidents = [], center = [20.5937, 78.9629], zoom = 5, fitToIncidents = true, fitPadding = DEFAULT_PADDING, showHeatMap = false, onSelect }) => {
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const clusterRef = useRef(null);
    const heatRef = useRef(null);
    const fittedRef = useRef(false);
    const onSelectRef = useRef(onSelect);
    useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);

    // Create the map once
    useEffect(() => {
        if (mapRef.current || !containerRef.current) return undefined;

        const map = L.map(containerRef.current, { zoomControl: false, scrollWheelZoom: true }).setView(center, zoom);
        L.control.zoom({ position: 'topright' }).addTo(map);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            maxZoom: 19
        }).addTo(map);

        clusterRef.current = L.markerClusterGroup({
            chunkedLoading: true,
            spiderfyOnMaxZoom: true,
            showCoverageOnHover: false,
            iconCreateFunction: clusterIcon
        });
        map.addLayer(clusterRef.current);

        // "View details" buttons inside popups
        map.on('popupopen', (e) => {
            const btn = e.popup.getElement()?.querySelector('[data-incident-id]');
            if (btn) btn.onclick = () => onSelectRef.current?.(btn.getAttribute('data-incident-id'));
        });

        mapRef.current = map;
        return () => {
            // Leaflet ends a running zoom on a timer, which fails once the map is gone
            map._animatingZoom = false;
            map.remove();
            mapRef.current = null;
            clusterRef.current = null;
            heatRef.current = null;
            fittedRef.current = false;
        };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Markers
    useEffect(() => {
        const map = mapRef.current;
        const cluster = clusterRef.current;
        if (!map || !cluster) return;

        cluster.clearLayers();
        const valid = incidents.filter(validCoords);

        valid.forEach((incident) => {
            const [lng, lat] = incident.location.coordinates;
            const marker = L.marker([lat, lng], { icon: markerIcon(incident.type, incident.severity, incident.status) });
            marker.bindPopup(`
                <div class="min-w-[210px]">
                    <div class="font-display text-lg font-bold leading-snug">${escapeHtml(incident.title)}</div>
                    <div class="mt-1 text-[15px] text-ink-muted">
                        ${escapeHtml(SEVERITY_LABELS[incident.severity])} severity, ${escapeHtml((STATUS_LABELS[incident.status] || incident.status).toLowerCase())}
                        ${incident.location?.address ? `<div>${escapeHtml(incident.location.address)}</div>` : ''}
                    </div>
                    <button type="button" data-incident-id="${escapeHtml(incident._id)}" class="mt-3 w-full rounded-lg bg-beacon px-4 py-2 text-[15px] font-semibold text-white hover:bg-beacon-deep">View details</button>
                </div>
            `);
            cluster.addLayer(marker);
        });

        // Zoom to the incidents the first time they arrive
        if (fitToIncidents && !fittedRef.current && valid.length > 0) {
            const bounds = L.latLngBounds(valid.map(i => [i.location.coordinates[1], i.location.coordinates[0]]));
            map.fitBounds(bounds, { paddingTopLeft: fitPadding, paddingBottomRight: [40, 40], maxZoom: 14 });
            fittedRef.current = true;
        }
    }, [incidents, fitToIncidents, fitPadding]);

    // Heat map layer
    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;
        if (heatRef.current) {
            map.removeLayer(heatRef.current);
            heatRef.current = null;
        }
        if (!showHeatMap) return;

        const points = incidents.filter(validCoords).map((inc) => {
            const [lng, lat] = inc.location.coordinates;
            const intensity = { critical: 1, high: 0.7, medium: 0.4, low: 0.2 }[inc.severity] || 0.3;
            return [lat, lng, intensity];
        });
        heatRef.current = L.heatLayer(points, {
            radius: 25,
            blur: 15,
            maxZoom: 17,
            gradient: { 0.2: '#1F5AF6', 0.5: '#FFD61F', 0.8: '#F27A1A', 1.0: '#D3212F' }
        }).addTo(map);
    }, [incidents, showHeatMap]);

    return <div ref={containerRef} className="relative z-0 h-full w-full" />;
};

export default IncidentMap;
