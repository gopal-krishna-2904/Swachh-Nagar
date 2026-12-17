import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Complaint, ComplaintStatus } from '../types/civic';

interface LeafletMapProps {
  center: [number, number];
  zoom?: number;
  complaints?: Complaint[];
  selectedPin?: [number, number] | null;
  interactivePicker?: boolean;
  onPickLocation?: (lat: number, lng: number) => void;
  onSelectComplaint?: (complaint: Complaint) => void;
  heightClass?: string;
}

function createPinIcon(color: string, isUrgent?: boolean) {
  const ring = isUrgent
    ? `<circle cx="16" cy="14" r="13" fill="${color}" fill-opacity="0.2"/>`
    : '';
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="38" viewBox="0 0 32 38" fill="none">
      ${ring}
      <path d="M16 3C9.925 3 5 7.925 5 14c0 8.25 11 21 11 21s11-12.75 11-21c0-6.075-4.925-11-11-11Z" fill="${color}" stroke="#FFFFFF" stroke-width="2"/>
      <circle cx="16" cy="14" r="4" fill="#FFFFFF"/>
    </svg>
  `;
  return L.divIcon({
    className: 'custom-civic-pin',
    html: svg,
    iconSize: [32, 38],
    iconAnchor: [16, 36],
    popupAnchor: [0, -34],
  });
}

function statusToHex(status: ComplaintStatus): string {
  switch (status) {
    case ComplaintStatus.RESOLVED:
      return '#10B981';
    case ComplaintStatus.IN_PROGRESS:
      return '#F59E0B';
    case ComplaintStatus.VERIFIED:
      return '#6366F1';
    case ComplaintStatus.REJECTED:
      return '#64748B';
    default:
      return '#F43F5E';
  }
}

export function LeafletMap({
  center,
  zoom = 12,
  complaints = [],
  selectedPin = null,
  interactivePicker = false,
  onPickLocation,
  onSelectComplaint,
  heightClass = 'h-80',
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layer;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView(center, zoom, { animate: true });
  }, [center[0], center[1], zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !interactivePicker || !onPickLocation) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      onPickLocation(
        Number(e.latlng.lat.toFixed(5)),
        Number(e.latlng.lng.toFixed(5))
      );
    };
    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [interactivePicker, onPickLocation]);

  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (selectedPin) {
      const marker = L.marker(selectedPin, {
        icon: createPinIcon('#6366F1', true),
        draggable: interactivePicker,
      });
      if (interactivePicker && onPickLocation) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onPickLocation(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
        });
      }
      marker.addTo(layer);
    }

    for (const item of complaints) {
      const marker = L.marker([item.latitude, item.longitude], {
        icon: createPinIcon(statusToHex(item.status), item.isUrgent),
      });
      marker.bindTooltip(`${item.id} · ${item.title}`, {
        direction: 'top',
        offset: [0, -28],
      });
      if (onSelectComplaint) {
        marker.on('click', () => onSelectComplaint(item));
      }
      marker.addTo(layer);
    }
  }, [complaints, selectedPin, interactivePicker, onPickLocation, onSelectComplaint]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10 bg-[#F1F3F9] dark:bg-[#111520] ${heightClass}`}
    >
      <div
        ref={containerRef}
        className="w-full h-full"
        aria-label={
          interactivePicker
            ? 'Interactive municipal map for picking exact civic issue coordinates'
            : 'Interactive map of civic complaints'
        }
      />
    </div>
  );
}
