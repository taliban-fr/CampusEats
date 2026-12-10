import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const inside = (a, lat, lng) => lat >= a.south && lat <= a.north && lng >= a.west && lng <= a.east;

const residenceIcon = (selected) =>
  L.divIcon({
    className: "map-pin-wrap",
    html: `<span class="map-pin map-pin--residence${selected ? " is-selected" : ""}"></span>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });

const dropIcon = L.divIcon({
  className: "map-pin-wrap",
  html: '<span class="map-pin map-pin--drop"><i class="bi bi-geo-alt-fill"></i></span>',
  iconSize: [34, 34],
  iconAnchor: [17, 34],
});

export default function DeliveryMap({
  area, residences, mode, selectedResidenceId, onSelectResidence, pin, onPinChange, onOutside,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const residenceLayerRef = useRef(null);
  const pinMarkerRef = useRef(null);
  const latest = useRef({});

  // Map event handlers are created once, so they read the newest props from here
  useEffect(() => {
    latest.current = { area, mode, onSelectResidence, onPinChange, onOutside };
  });

  // Create the map
  useEffect(() => {
    const bounds = L.latLngBounds([area.south, area.west], [area.north, area.east]);
    const map = L.map(containerRef.current, {
      maxBounds: bounds.pad(0.25),
      maxBoundsViscosity: 0.8,
      minZoom: 13,
    });
    map.fitBounds(bounds);

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    // The approved delivery area
    L.rectangle(bounds, { color: "#e4b100", weight: 2, fill: false, dashArray: "6 6" }).addTo(map);
    residenceLayerRef.current = L.layerGroup().addTo(map);

    map.on("click", (e) => {
      const { mode: m, area: a, onPinChange: change, onOutside: outside } = latest.current;
      if (m !== "pin") return;
      const { lat, lng } = e.latlng;
      if (inside(a, lat, lng)) change({ latitude: lat, longitude: lng });
      else outside();
    });

    mapRef.current = map;
    requestAnimationFrame(() => map.invalidateSize());

    return () => {
      map.remove();
      mapRef.current = null;
      residenceLayerRef.current = null;
      pinMarkerRef.current = null;
    };
  }, [area]);

  // Residence markers
  useEffect(() => {
    const layer = residenceLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    residences.forEach((r) => {
      if (r.latitude == null || r.longitude == null) return;
      const marker = L.marker([Number(r.latitude), Number(r.longitude)], {
        icon: residenceIcon(String(r.id) === String(selectedResidenceId)),
        title: r.name,
        opacity: mode === "pin" ? 0.5 : 1,
      });
      marker.bindTooltip(r.name, { direction: "top", offset: [0, -10] });
      marker.on("click", () => {
        if (latest.current.mode === "residence") latest.current.onSelectResidence(String(r.id));
      });
      marker.addTo(layer);
    });
  }, [area, residences, selectedResidenceId, mode]);

  // Move to the chosen residence
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode !== "residence" || !selectedResidenceId) return;
    const r = residences.find((x) => String(x.id) === String(selectedResidenceId));
    if (r && r.latitude != null) map.panTo([Number(r.latitude), Number(r.longitude)]);
  }, [area, residences, selectedResidenceId, mode]);

  // The dropped pin (draggable)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (pinMarkerRef.current) {
      pinMarkerRef.current.remove();
      pinMarkerRef.current = null;
    }
    if (!pin) return;
    const marker = L.marker([pin.latitude, pin.longitude], {
      icon: dropIcon, draggable: true, title: "Delivery pin",
    }).addTo(map);
    marker.on("dragend", () => {
      const { lat, lng } = marker.getLatLng();
      const { area: a, onPinChange: change, onOutside: outside } = latest.current;
      if (inside(a, lat, lng)) {
        change({ latitude: lat, longitude: lng });
      } else {
        marker.setLatLng([pin.latitude, pin.longitude]);   // snap back
        outside();
      }
    });
    pinMarkerRef.current = marker;
  }, [area, pin]);

  return (
    <div
      ref={containerRef}
      className={`delivery-map ${mode === "pin" ? "is-pin-mode" : ""}`}
      role="region"
      aria-label="Map of the delivery area"
    />
  );
}