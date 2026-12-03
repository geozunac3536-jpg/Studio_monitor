/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  Globe,
  RefreshCw,
  ShieldCheck,
  Waves,
  Sun,
  Moon,
  X,
  TrendingUp,
  Bell,
  FileDown,
  Navigation,
  Clock,
  Filter,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  BarChart3,
  Table2,
  Radar,
  Plus,
  Minus,
  RotateCcw,
  Gauge
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

/**
 * CONFIGURACIÓN GLOBAL - Feeds GeoJSON en vivo del USGS (Servicio Geológico de EE. UU.)
 */
const USGS_DAY_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";
const USGS_WEEK_25_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson";

// --- Tipos y Estructuras ---

interface EventoHistorico {
  id?: string;
  timestamp: string;
  magnitud: number;
  profundidad: number;
  titulo?: string;
  url?: string;
}

interface Region {
  id?: string;
  nombre: string;
  estado: 'Normal' | 'En Observación' | 'Crítico';
  score_tcds: number; // 1-10
  mag_max: number;
  profundidad_media_km: number;
  n_eventos: number;
  lat?: number;
  lng?: number;
  historial?: EventoHistorico[];
}

interface TectonicData {
  estado_global: string;
  timestamp_utc: string;
  fuente?: string;
  metricas: {
    vft: number; // 0-1
    b_value: number; // Health metric
  };
  mapa_global: Region[];
}

// --- Componentes de Apoyo ---

const StatusBadge = ({ status }: { status: string }) => {
  let colorVar = '--accent-green';
  let pulseClass = 'pulse-green';

  if (status === 'En Observación' || status === 'Watch' || status === 'EN OBSERVACIÓN') {
    colorVar = '--accent-yellow';
    pulseClass = 'pulse-yellow';
  } else if (status === 'Crítico' || status === 'Nucleación' || status === 'CRÍTICO') {
    colorVar = '--accent-red';
    pulseClass = 'pulse-red';
  }

  return (
    <div
      className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md text-xs font-semibold tracking-wide whitespace-nowrap shrink-0"
      style={{
        background: `color-mix(in srgb, var(${colorVar}) 12%, transparent)`,
        color: `var(${colorVar})`,
        border: `1px solid color-mix(in srgb, var(${colorVar}) 40%, transparent)`
      }}
    >
      <div className={pulseClass} />
      <span>{status}</span>
    </div>
  );
};

// --- Componente: Sismograma Visual Sintético ---
const SeismicWaveform = ({ zone }: { zone: Region }) => {
  const color =
    zone.estado === 'Crítico'
      ? 'var(--accent-red)'
      : zone.estado === 'En Observación'
      ? 'var(--accent-yellow)'
      : 'var(--accent-green)';

  const pathData = useMemo(() => {
    const points = 300;
    const height = 40;
    const midY = height / 2;
    let d = `M 0 ${midY}`;

    const shockPoints: { center: number; mag: number }[] = [];
    if (zone.historial && zone.historial.length > 0) {
      const slice = zone.historial.slice(0, 12);
      const count = slice.length;
      slice.forEach((ev, i) => {
        const xProg = count === 1 ? 0.5 : 0.85 - 0.7 * (i / (count - 1));
        shockPoints.push({ center: xProg, mag: Math.max(0.5, Number(ev.magnitud) || 0) });
      });
    } else {
      shockPoints.push({ center: 0.5, mag: Math.max(0.5, Number(zone.mag_max) || 0) });
    }

    for (let i = 1; i <= points; i++) {
      const x = (i / points) * 300;
      const progress = i / points;

      let amplitude = 0.5 + Math.random() * 1.5;

      shockPoints.forEach((sp) => {
        const dist = progress - sp.center;

        if (dist >= -0.05 && dist < 0) {
          amplitude += 1 + sp.mag * 0.8 * Math.random();
        } else if (dist >= 0 && dist < 0.1) {
          const peak = 1 - dist / 0.1;
          amplitude += peak * sp.mag * 3.5 * Math.random();
        } else if (dist >= 0.1 && dist < 0.25) {
          const decay = Math.max(0, 1 - (dist - 0.1) / 0.15);
          amplitude += sp.mag * 1.8 * decay * Math.random();
        }
      });

      const y = midY + (Math.random() > 0.5 ? 1 : -1) * Math.min(midY, amplitude);
      d += ` L ${x} ${y}`;
    }
    return d;
  }, [zone]);

  return (
    <div className="w-full h-[54px] bg-[var(--bg)] border border-[var(--border)] rounded-lg overflow-hidden relative flex flex-col justify-end">
      <svg viewBox="0 0 300 40" preserveAspectRatio="none" className="w-full h-full absolute inset-0 opacity-85">
        <path d={pathData} fill="none" stroke={color} strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
      <div className="absolute top-1 left-2 text-[10px] font-mono text-[var(--text-dim)]">
        Visualización Sísmica
      </div>
      <motion.div
        animate={{ left: ['0%', '100%'] }}
        transition={{ duration: 2.5, repeat: Infinity, ease: 'linear' }}
        className="absolute top-0 bottom-0 w-[1px] bg-[var(--text-main)]/60 shadow-[0_0_8px_rgba(255,255,255,0.6)] z-10"
      />
    </div>
  );
};

// --- Transformador de GeoJSON USGS a esquema GeoSigma ---
const extractRegionName = (place: string | null | undefined): string => {
  if (!place) return 'Zona Oceánica Remota';
  const parts = place.split(/\s+of\s+/i);
  const rawName = parts.length > 1 ? parts[parts.length - 1] : place;
  return rawName.trim() || place.trim();
};

const transformUsgsToTectonicData = (features: any[], generatedAtMs?: number): TectonicData => {
  const byRegion = new Map<
    string,
    {
      nombre: string;
      eventos: EventoHistorico[];
      lat: number;
      lng: number;
      magMax: number;
      depthSum: number;
      maxSig: number;
      hasTsunami: boolean;
      alertLevel: string | null;
      latestTime: number;
    }
  >();

  const m25PlusMags: number[] = [];
  let totalEnergy = 0;

  features.forEach((f) => {
    const props = f?.properties || {};
    const coords = f?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) return;

    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    const depth = Math.max(0, Number(coords[2] ?? 10));
    const mag = Number(props.mag ?? 0);
    const timeMs = Number(props.time ?? Date.now());

    if (Number.isNaN(lat) || Number.isNaN(lng) || Number.isNaN(mag)) return;

    if (mag >= 2.5) {
      m25PlusMags.push(mag);
    }
    totalEnergy += Math.pow(10, 1.5 * Math.max(0, mag));

    const regionName = extractRegionName(props.place);
    const evento: EventoHistorico = {
      id: f.id,
      timestamp: new Date(timeMs).toISOString(),
      magnitud: Number(mag.toFixed(1)),
      profundidad: Number(depth.toFixed(1)),
      titulo: props.title,
      url: props.url
    };

    const existing = byRegion.get(regionName);
    if (!existing) {
      byRegion.set(regionName, {
        nombre: regionName,
        eventos: [evento],
        lat,
        lng,
        magMax: mag,
        depthSum: depth,
        maxSig: Number(props.sig ?? 0),
        hasTsunami: Number(props.tsunami ?? 0) === 1,
        alertLevel: props.alert || null,
        latestTime: timeMs
      });
    } else {
      existing.eventos.push(evento);
      existing.depthSum += depth;
      existing.maxSig = Math.max(existing.maxSig, Number(props.sig ?? 0));
      existing.hasTsunami = existing.hasTsunami || Number(props.tsunami ?? 0) === 1;
      if (props.alert === 'red' || (props.alert === 'orange' && existing.alertLevel !== 'red')) {
        existing.alertLevel = props.alert;
      } else if (!existing.alertLevel && props.alert) {
        existing.alertLevel = props.alert;
      }
      // Ubicar marcador en el sismo de mayor magnitud de la región
      if (mag > existing.magMax || (mag === existing.magMax && timeMs > existing.latestTime)) {
        existing.magMax = mag;
        existing.lat = lat;
        existing.lng = lng;
        existing.latestTime = timeMs;
      }
    }
  });

  const regions: Region[] = Array.from(byRegion.values()).map((r) => {
    const nEventos = r.eventos.length;
    const avgDepth = Number((r.depthSum / nEventos).toFixed(1));
    const sortedHist = r.eventos
      .slice()
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // Cálculo de score TCDS (1 - 10) basado en magnitud, profundidad superficial, frecuencia y alerta PAGER
    const shallowBonus = avgDepth < 15 && r.magMax >= 4.5 ? 1.2 : avgDepth < 35 ? 0.5 : 0;
    const swarmBonus = Math.min(1.5, Math.log10(nEventos + 1) * 0.9);
    const tsunamiBonus = r.hasTsunami ? 1.5 : 0;
    const rawScore = r.magMax * 1.15 + shallowBonus + swarmBonus + tsunamiBonus;
    const scoreTcds = Number(Math.min(10, Math.max(1, rawScore)).toFixed(1));

    let estado: 'Normal' | 'En Observación' | 'Crítico' = 'Normal';
    if (
      r.magMax >= 6.0 ||
      scoreTcds >= 8.0 ||
      r.alertLevel === 'red' ||
      r.alertLevel === 'orange' ||
      r.hasTsunami ||
      (r.magMax >= 5.0 && avgDepth < 10)
    ) {
      estado = 'Crítico';
    } else if (r.magMax >= 4.5 || scoreTcds >= 5.5 || r.alertLevel === 'yellow' || nEventos >= 10) {
      estado = 'En Observación';
    }

    return {
      nombre: r.nombre,
      estado,
      score_tcds: scoreTcds,
      mag_max: Number(r.magMax.toFixed(1)),
      profundidad_media_km: avgDepth,
      n_eventos: nEventos,
      lat: r.lat,
      lng: r.lng,
      historial: sortedHist
    };
  });

  // Ordenar por score para que los más relevantes aparezcan arriba en tablas y feed
  regions.sort((a, b) => a.score_tcds - b.score_tcds);

  // b-value de Gutenberg-Richter (Aki-Utsu MLE) sobre eventos M >= 2.5
  let bValue = 1.0;
  if (m25PlusMags.length >= 5) {
    const mc = 2.5;
    const meanMag = m25PlusMags.reduce((acc, m) => acc + m, 0) / m25PlusMags.length;
    const denom = Math.max(0.25, meanMag - (mc - 0.05));
    bValue = Number(Math.min(1.6, Math.max(0.45, Math.LOG10E / denom)).toFixed(2));
  }

  // Tensión Tectónica Global (vft 0 - 1) derivada de energía liberada y proporción de zonas activas
  const criticalCount = regions.filter((z) => z.estado === 'Crítico').length;
  const watchCount = regions.filter((z) => z.estado === 'En Observación').length;
  const logEnergy = totalEnergy > 0 ? Math.log10(totalEnergy) : 5;
  const energyFactor = Math.min(0.65, Math.max(0.1, (logEnergy - 5) / 10));
  const stressFactor = Math.min(0.35, criticalCount * 0.08 + watchCount * 0.02);
  const vft = Number(Math.min(0.99, Math.max(0.08, energyFactor + stressFactor)).toFixed(2));

  const estadoGlobal =
    criticalCount > 0 ? 'CRÍTICO' : watchCount > 0 ? 'EN OBSERVACIÓN' : 'OPERACIONAL';

  return {
    estado_global: estadoGlobal,
    timestamp_utc: new Date(generatedAtMs || Date.now()).toISOString(),
    fuente: 'USGS Live (earthquake.usgs.gov)',
    metricas: {
      vft,
      b_value: bValue
    },
    mapa_global: regions
  };
};

// --- Aplicación Principal ---

export default function App() {
  const [data, setData] = useState<TectonicData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(false); // Modo claro predeterminado
  const [selectedZone, setSelectedZone] = useState<Region | null>(null);
  const [isPlayingAlarm, setIsPlayingAlarm] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [userLoc, setUserLoc] = useState<[number, number] | null>(null);
  const [reportMeta, setReportMeta] = useState<{ type: 'critical' | 'info'; visible: boolean } | null>(null);

  // --- Estado de Pestañas / Pantallas Desplegables (Map-First) ---
  const [isRadarOpen, setIsRadarOpen] = useState(true);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isMetricsOpen, setIsMetricsOpen] = useState(false);
  const [isTableOpen, setIsTableOpen] = useState(false);
  const [isProspectiveOpen, setIsProspectiveOpen] = useState(true);
  const [prospectiveTab, setProspectiveTab] = useState<'critical' | 'all' | 'log'>('critical');

  // --- Registro Matemático Prospectivo (Observacional, NO interviene en alarmas) ---
  interface ZoneSnapshot {
    n_eventos: number;
    mag_max: number;
    score_tcds: number;
  }
  interface ProspectiveLogEntry {
    id: string;
    timestamp: string;
    nombre: string;
    riskLevel: string;
    tier: 1 | 2 | 3 | 4;
    mag_max: number;
    score_tcds: number;
    ventana: string;
    deltaEventos: number;
    deltaMag: number;
    motivo: string;
  }
  const prevSnapshotsRef = useRef<Map<string, ZoneSnapshot>>(new Map());
  const [zoneDeltas, setZoneDeltas] = useState<Record<string, { deltaEventos: number; deltaMag: number; deltaTcds: number }>>({});
  const [prospectiveLog, setProspectiveLog] = useState<ProspectiveLogEntry[]>([]);

  // --- Filtros de Mapa ---
  const [filterMagMin, setFilterMagMin] = useState<number>(0);
  const [filterMagMax, setFilterMagMax] = useState<number>(10);
  const [filterDepth, setFilterDepth] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterTime, setFilterTime] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filterMagMin > 0 || filterMagMax < 10) count++;
    if (filterDepth !== 'all') count++;
    if (filterStatus !== 'all') count++;
    if (filterTime !== 'all') count++;
    if (searchTerm.trim() !== '') count++;
    return count;
  }, [filterMagMin, filterMagMax, filterDepth, filterStatus, filterTime, searchTerm]);

  const resetFilters = () => {
    setFilterMagMin(0);
    setFilterMagMax(10);
    setFilterDepth('all');
    setFilterStatus('all');
    setFilterTime('all');
    setSearchTerm('');
  };

  const filteredData = useMemo(() => {
    if (!data) return [];
    const now = new Date();

    return data.mapa_global.filter((zone) => {
      if (searchTerm.trim() !== '') {
        const keyword = searchTerm.toLowerCase();
        if (!zone.nombre.toLowerCase().includes(keyword)) return false;
      }

      if (zone.mag_max < filterMagMin || zone.mag_max > filterMagMax) return false;
      if (filterStatus !== 'all' && zone.estado !== filterStatus) return false;
      if (filterDepth === 'shallow' && zone.profundidad_media_km >= 70) return false;
      if (filterDepth === 'deep' && zone.profundidad_media_km < 70) return false;

      if (filterTime !== 'all') {
        if (!zone.historial || zone.historial.length === 0) return false;

        const hasRecentEvents = zone.historial.some((ev) => {
          const evDate = new Date(ev.timestamp);
          const diffMs = now.getTime() - evDate.getTime();
          const diffHours = diffMs / (1000 * 60 * 60);

          if (filterTime === '24h') return diffHours <= 24;
          if (filterTime === '7d') return diffHours <= 24 * 7;
          return true;
        });

        if (!hasRecentEvents) return false;
      }

      return true;
    });
  }, [data, filterMagMin, filterMagMax, filterDepth, filterStatus, filterTime, searchTerm]);

  const alertedZonesRef = useRef<Set<string>>(new Set());
  const dashboardRef = useRef<HTMLDivElement>(null);

  const getETAString = (score: number) => {
    if (score >= 9.5) return 'INMINENTE (< 5 min)';
    if (score >= 8.5) return `T- ${Math.max(1, Math.floor((10 - score) * 30))} min`;
    if (score >= 7.0) return `T- ${Math.max(1, Math.floor((10 - score) * 2.5))} hrs`;
    if (score >= 5.0) return `T- ${Math.max(1, Math.floor((10 - score) * 1.5))} días`;
    return 'Estable';
  };

  const evaluateProspectiveRisk = (zone: Region) => {
    const isMag6Plus = zone.mag_max >= 6.0;
    const isCriticalThreshold =
      zone.score_tcds >= 8.0 ||
      zone.estado === 'Crítico' ||
      (zone.mag_max >= 5.0 && zone.profundidad_media_km < 10);
    const isWatchThreshold =
      zone.estado === 'En Observación' || zone.mag_max >= 4.5 || zone.score_tcds >= 5.5;

    let tier: 1 | 2 | 3 | 4 = 1;
    let riskLevel = 'Nivel I · Basal';
    if (isMag6Plus) {
      tier = 4;
      riskLevel = 'Nivel IV · Crítico Mayor (≥ 6.0 Mw)';
    } else if (isCriticalThreshold) {
      tier = 3;
      riskLevel = 'Nivel III · Umbral Crítico';
    } else if (isWatchThreshold) {
      tier = 2;
      riskLevel = 'Nivel II · Observación Activa';
    }

    // Energía sísmica acumulada aproximada en Joules: log10(E) = 4.8 + 1.5 * M
    const events = zone.historial && zone.historial.length > 0 ? zone.historial : [{ magnitud: zone.mag_max, timestamp: new Date().toISOString(), profundidad: zone.profundidad_media_km }];
    const energyJoules = events.reduce((acc, ev) => acc + Math.pow(10, 4.8 + 1.5 * Math.max(0, Number(ev.magnitud) || 0)), 0);

    let ratePerHour = 0;
    if (events.length > 1) {
      const times = events.map((e) => new Date(e.timestamp).getTime()).filter((t) => !Number.isNaN(t));
      if (times.length > 1) {
        const spanHours = Math.max(1, (Math.max(...times) - Math.min(...times)) / 3600000);
        ratePerHour = Number((zone.n_eventos / spanHours).toFixed(2));
      }
    }

    return {
      tier,
      riskLevel,
      isThresholdMet: isMag6Plus || isCriticalThreshold,
      isMag6Plus,
      energyJoules,
      ratePerHour,
      ventana: getETAString(zone.score_tcds)
    };
  };

  const formatEnergy = (joules: number) => {
    if (joules >= 1e15) return `${(joules / 1e15).toFixed(2)} PJ`;
    if (joules >= 1e12) return `${(joules / 1e12).toFixed(2)} TJ`;
    if (joules >= 1e9) return `${(joules / 1e9).toFixed(2)} GJ`;
    return `${(joules / 1e6).toFixed(1)} MJ`;
  };

  // Registro pasivo conforme llegan actualizaciones reales del USGS (sin activar alarmas)
  useEffect(() => {
    if (!data) return;
    const prevMap = prevSnapshotsRef.current;
    const nextMap = new Map<string, ZoneSnapshot>();
    const nextDeltas: Record<string, { deltaEventos: number; deltaMag: number; deltaTcds: number }> = {};
    const newEntries: ProspectiveLogEntry[] = [];
    const syncIso = data.timestamp_utc || new Date().toISOString();

    data.mapa_global.forEach((zone) => {
      const prev = prevMap.get(zone.nombre);
      const deltaEventos = prev ? zone.n_eventos - prev.n_eventos : 0;
      const deltaMag = prev ? Number((zone.mag_max - prev.mag_max).toFixed(1)) : 0;
      const deltaTcds = prev ? Number((zone.score_tcds - prev.score_tcds).toFixed(1)) : 0;

      nextMap.set(zone.nombre, {
        n_eventos: zone.n_eventos,
        mag_max: zone.mag_max,
        score_tcds: zone.score_tcds
      });

      if (deltaEventos !== 0 || deltaMag !== 0 || deltaTcds !== 0) {
        nextDeltas[zone.nombre] = { deltaEventos, deltaMag, deltaTcds };
      }

      const evalInfo = evaluateProspectiveRisk(zone);
      const hasAdvance = prev && (deltaEventos > 0 || deltaMag > 0 || deltaTcds > 0);
      if (evalInfo.isThresholdMet || hasAdvance) {
        let motivo = 'Lectura inicial bajo umbral';
        if (hasAdvance) {
          const parts: string[] = [];
          if (deltaEventos > 0) parts.push(`+${deltaEventos} ev`);
          if (deltaMag > 0) parts.push(`+${deltaMag.toFixed(1)} Mw`);
          if (deltaTcds > 0) parts.push(`+${deltaTcds.toFixed(1)} TCDS`);
          motivo = `Avance registrado (${parts.join(', ')})`;
        } else if (evalInfo.isMag6Plus) {
          motivo = 'Magnitud ≥ 6.0 Mw medida en USGS';
        } else {
          motivo = 'Supera umbral crítico TCDS / profundidad';
        }

        newEntries.push({
          id: `${zone.nombre}-${syncIso}-${zone.n_eventos}`,
          timestamp: syncIso,
          nombre: zone.nombre,
          riskLevel: evalInfo.riskLevel,
          tier: evalInfo.tier,
          mag_max: zone.mag_max,
          score_tcds: zone.score_tcds,
          ventana: evalInfo.ventana,
          deltaEventos,
          deltaMag,
          motivo
        });
      }
    });

    prevSnapshotsRef.current = nextMap;
    if (Object.keys(nextDeltas).length > 0) {
      setZoneDeltas((prev) => ({ ...prev, ...nextDeltas }));
    }
    if (newEntries.length > 0) {
      newEntries.sort((a, b) => b.tier - a.tier || b.mag_max - a.mag_max);
      setProspectiveLog((prev) => [...newEntries, ...prev].slice(0, 60));
    }
  }, [data]);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.MarkerClusterGroup | null>(null);
  const userMarkerRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  // --- Control de Alarma Sonora ---
  const oscRef = useRef<OscillatorNode | null>(null);
  const sweepIntervalRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const toggleAlarm = () => {
    if (isPlayingAlarm) {
      if (sweepIntervalRef.current !== null) {
        window.clearInterval(sweepIntervalRef.current);
        sweepIntervalRef.current = null;
      }
      if (oscRef.current) {
        oscRef.current.stop();
        oscRef.current.disconnect();
        oscRef.current = null;
      }
      setIsPlayingAlarm(false);
      return;
    }

    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') ctx.resume();

    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    const sweepDuration = 0.5;
    sweepIntervalRef.current = window.setInterval(() => {
      if (oscRef.current && audioCtxRef.current) {
        osc.frequency.setValueAtTime(800, audioCtxRef.current.currentTime);
        osc.frequency.linearRampToValueAtTime(1200, audioCtxRef.current.currentTime + sweepDuration / 2);
        osc.frequency.linearRampToValueAtTime(800, audioCtxRef.current.currentTime + sweepDuration);
      }
    }, sweepDuration * 1000);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    gainNode.gain.setValueAtTime(0.05, ctx.currentTime);
    osc.start();

    oscRef.current = osc;
    setIsPlayingAlarm(true);
  };

  // --- Exportación a PDF ---
  const exportPDF = async () => {
    if (!dashboardRef.current || isExporting) return;
    setIsExporting(true);

    try {
      const canvas = await html2canvas(dashboardRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: isDark ? '#080a0f' : '#f4f6f8'
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.9);
      const pdf = new jsPDF('landscape', 'mm', 'a4');

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

      pdf.text('GeoSigma - Reporte Forense Tectónico', 10, 10);
      pdf.text(`Fecha de extracción: ${new Date().toISOString()}`, 10, 15);

      pdf.addImage(imgData, 'JPEG', 0, 20, pdfWidth, pdfHeight);
      pdf.save(`GeoSigma_Reporte_${new Date().getTime()}.pdf`);
    } catch (e) {
      console.error('Error al exportar PDF:', e);
    } finally {
      setIsExporting(false);
    }
  };

  // --- Geolocalización de Usuario ---
  const locateUser = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setUserLoc([latitude, longitude]);
          if (mapRef.current) {
            mapRef.current.flyTo([latitude, longitude], 6, { animate: true, duration: 1.5 });
          }
        },
        (err) => {
          console.error('Error obteniendo ubicación:', err);
          setError('No se pudo obtener la ubicación. Verifique los permisos del navegador.');
        }
      );
    }
  };

  // Tema claro/oscuro
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // --- Componente de Audio (Sirena Tectónica Crítica) ---
  const playCriticalAlertSound = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      const startTime = ctx.currentTime + i * 0.4;

      osc.frequency.setValueAtTime(1000, startTime);
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.1, startTime + 0.05);
      gain.gain.linearRampToValueAtTime(0, startTime + 0.3);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.3);
    }
  };

  useEffect(() => {
    if (data) {
      const newCriticals = data.mapa_global.filter((z) => {
        const isHighMag = z.mag_max >= 6.0;
        const isHighRisk = z.score_tcds >= 8.0;
        const isShallowDangerous = z.mag_max >= 5.0 && z.profundidad_media_km < 10;
        const isCriticalState = z.estado === 'Crítico';

        return (
          (isHighMag || isHighRisk || isShallowDangerous || isCriticalState) &&
          !alertedZonesRef.current.has(z.nombre)
        );
      });

      if (newCriticals.length > 0) {
        newCriticals.forEach((z) => alertedZonesRef.current.add(z.nombre));
        try {
          playCriticalAlertSound();
        } catch {
          console.warn('Audio Context blocked by browser auto-play policy');
        }
        setReportMeta({ type: 'critical', visible: true });
      } else {
        setReportMeta({ type: 'info', visible: true });

        const timer = setTimeout(() => {
          setReportMeta((prev) => (prev ? { ...prev, visible: false } : null));
        }, 6000);
        return () => clearTimeout(timer);
      }
    }
  }, [data]);

  // Datos iniciales de respaldo
  const mockData: TectonicData = useMemo(
    () => ({
      estado_global: 'OPERACIONAL',
      timestamp_utc: new Date().toISOString(),
      metricas: {
        vft: 0.42,
        b_value: 0.98
      },
      mapa_global: [
        {
          nombre: 'Cinturón de Fuego del Pacífico',
          estado: 'Crítico',
          score_tcds: 8.5,
          mag_max: 6.2,
          profundidad_media_km: 15,
          n_eventos: 124,
          lat: 35.6762,
          lng: 139.6503
        },
        {
          nombre: 'Falla de San Andrés',
          estado: 'En Observación',
          score_tcds: 5.2,
          mag_max: 4.1,
          profundidad_media_km: 10,
          n_eventos: 45,
          lat: 34.0522,
          lng: -118.2437
        },
        {
          nombre: 'Dorsal Mesoatlántica',
          estado: 'Normal',
          score_tcds: 2.1,
          mag_max: 3.4,
          profundidad_media_km: 8,
          n_eventos: 12,
          lat: 0,
          lng: -30
        },
        {
          nombre: 'Zona de Subducción Andina',
          estado: 'En Observación',
          score_tcds: 6.8,
          mag_max: 5.5,
          profundidad_media_km: 45,
          n_eventos: 89,
          lat: -33.4489,
          lng: -70.6693
        }
      ]
    }),
    []
  );

  const fetchData = async () => {
    try {
      const results = await Promise.allSettled([
        fetch(USGS_DAY_URL).then((res) => {
          if (!res.ok) throw new Error(`USGS Day HTTP ${res.status}`);
          return res.json();
        }),
        fetch(USGS_WEEK_25_URL).then((res) => {
          if (!res.ok) throw new Error(`USGS Week HTTP ${res.status}`);
          return res.json();
        })
      ]);

      const featureMap = new Map<string, any>();
      let latestGenerated = 0;
      let anySuccess = false;

      results.forEach((res) => {
        if (res.status === 'fulfilled' && res.value) {
          anySuccess = true;
          const gen = Number(res.value?.metadata?.generated || 0);
          if (gen > latestGenerated) latestGenerated = gen;
          const feats = Array.isArray(res.value?.features) ? res.value.features : [];
          feats.forEach((f: any) => {
            if (f?.id && !featureMap.has(f.id)) {
              featureMap.set(f.id, f);
            }
          });
        }
      });

      if (!anySuccess) {
        throw new Error('No se pudo conectar con los feeds en vivo del USGS');
      }

      const transformed = transformUsgsToTectonicData(
        Array.from(featureMap.values()),
        latestGenerated || Date.now()
      );
      setData(transformed);
      setError(null);
    } catch (err) {
      console.error(err);
      setError('Falla en la recepción desde USGS. Reintentando enlace...');
      setData((prev) => prev || mockData);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30 * 60 * 1000); // Actualizar cada 30 minutos
    return () => clearInterval(interval);
  }, []);

  // --- Inicialización Segura del Mapa (siempre montado en el DOM) + ResizeObserver ---
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    if (!mapRef.current) {
      mapRef.current = L.map(container, {
        center: [20, 0],
        zoom: 2,
        minZoom: 2,
        maxZoom: 18,
        worldCopyJump: true,
        zoomControl: false,
        attributionControl: false
      });

      markersRef.current = L.markerClusterGroup({
        chunkedLoading: true,
        maxClusterRadius: 50,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
        iconCreateFunction: function (cluster) {
          const count = cluster.getChildCount();
          const markers = cluster.getAllChildMarkers();
          let hasCritical = false;
          let hasWarning = false;

          for (let i = 0; i < markers.length; i++) {
            const status = (markers[i].options as any).zoneStatus;
            if (status === 'Crítico') hasCritical = true;
            else if (status === 'En Observación') hasWarning = true;
          }

          let bgColor = '#10b981';
          let borderColor = 'rgba(16, 185, 129, 0.4)';
          if (hasCritical) {
            bgColor = '#ef4444';
            borderColor = 'rgba(239, 68, 68, 0.4)';
          } else if (hasWarning) {
            bgColor = '#f59e0b';
            borderColor = 'rgba(245, 158, 11, 0.4)';
          }

          return L.divIcon({
            html: `<div style="background-color: ${bgColor}; border: 4px solid ${borderColor}; color: white; border-radius: 50%; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; font-weight: bold; font-family: monospace; box-shadow: 0 0 10px rgba(0,0,0,0.45);">${count}</div>`,
            className: 'custom-cluster-icon bg-transparent border-none',
            iconSize: L.point(36, 36)
          });
        }
      }).addTo(mapRef.current);

      userMarkerRef.current = L.layerGroup().addTo(mapRef.current);

      // Asegura recálculo de dimensiones iniciales tras montaje
      requestAnimationFrame(() => {
        mapRef.current?.invalidateSize();
      });
    }

    const resizeObserver = new ResizeObserver(() => {
      mapRef.current?.invalidateSize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  // Limpieza al desmontar la app
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      if (sweepIntervalRef.current !== null) {
        window.clearInterval(sweepIntervalRef.current);
      }
    };
  }, []);

  // Control de Tiles según tema claro/oscuro
  useEffect(() => {
    if (!mapRef.current) return;
    if (tileLayerRef.current) {
      mapRef.current.removeLayer(tileLayerRef.current);
    }
    const tileUrl = isDark
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

    tileLayerRef.current = L.tileLayer(tileUrl, {
      subdomains: 'abcd',
      maxZoom: 19
    }).addTo(mapRef.current);
  }, [isDark]);

  // Renderizado de marcadores pulsantes y clusters
  useEffect(() => {
    if (filteredData && markersRef.current && mapRef.current) {
      markersRef.current.clearLayers();

      filteredData.forEach((zone) => {
        if (
          zone.lat !== undefined &&
          zone.lng !== undefined &&
          !Number.isNaN(zone.lat) &&
          !Number.isNaN(zone.lng)
        ) {
          const color =
            zone.estado === 'Crítico'
              ? '#ef4444'
              : zone.estado === 'En Observación'
              ? '#f59e0b'
              : '#10b981';

          const radius = Math.max(12, zone.mag_max * 5);
          const containerSize = radius * 4;
          const pulseDuration =
            zone.estado === 'Crítico' ? '1s' : zone.estado === 'En Observación' ? '2s' : '4s';
          const innerDotRadius = Math.max(6, radius * 0.4);

          const iconHtml = `
            <div class="relative flex items-center justify-center w-full h-full group">
               <span class="absolute inline-flex rounded-full opacity-75" style="background-color: ${color}; width: ${radius}px; height: ${radius}px; animation: map-ping ${pulseDuration} cubic-bezier(0, 0, 0.2, 1) infinite;"></span>
               <span class="absolute inline-flex rounded-full backdrop-blur-sm shadow-xl" style="background-color: ${color}20; border: 1px solid ${color}80; width: ${radius}px; height: ${radius}px; box-shadow: 0 0 15px ${color}40;"></span>
               <span class="relative inline-flex rounded-full" style="background-color: ${color}; width: ${innerDotRadius}px; height: ${innerDotRadius}px; box-shadow: 0 0 5px ${color};"></span>
            </div>
          `;

          const marker = L.marker([zone.lat, zone.lng], {
            icon: L.divIcon({
              html: iconHtml,
              className: 'bg-transparent border-none',
              iconSize: [containerSize, containerSize],
              iconAnchor: [containerSize / 2, containerSize / 2]
            })
          });

          (marker as any).options.zoneStatus = zone.estado;

          marker
            .bindTooltip(
              `
            <div class="p-0.5 min-w-[160px]">
              <div class="font-bold text-sm mb-1 text-[var(--text-main)]">${zone.nombre}</div>
              <div class="flex items-center gap-1.5 mb-2 text-[11px]">
                  <span class="w-2 h-2 rounded-full" style="background-color: ${color}"></span>
                  <span style="color: ${color}" class="font-medium">${zone.estado}</span>
              </div>
              <div class="grid grid-cols-2 gap-y-2 gap-x-3 text-[11px] bg-[var(--bg)]/50 p-2 rounded border border-[var(--border)]">
                 <div class="flex flex-col"><span class="text-[var(--text-dim)] text-[9px] uppercase tracking-wide">Magnitud</span><span class="font-mono font-bold ${zone.mag_max >= 6 ? 'text-[var(--accent-red)]' : 'text-[var(--text-main)]'}">${zone.mag_max.toFixed(1)} Mw</span></div>
                 <div class="flex flex-col"><span class="text-[var(--text-dim)] text-[9px] uppercase tracking-wide">Profundidad</span><span class="font-mono font-bold text-blue-500">${zone.profundidad_media_km} km</span></div>
                 <div class="flex flex-col col-span-2 pt-1.5 border-t border-[var(--border)]"><span class="text-[var(--text-dim)] text-[9px] uppercase tracking-wide">Riesgo TCDS</span><span class="font-mono font-bold text-[var(--text-main)]">${zone.score_tcds.toFixed(1)} / 10</span></div>
              </div>
            </div>
          `,
              {
                direction: 'top',
                className: 'custom-map-tooltip',
                offset: [0, -10],
                opacity: 1
              }
            )
            .on('click', () => {
              handleSelectZone(zone);
            })
            .addTo(markersRef.current!);
        }
      });
    }
  }, [filteredData]);

  // Marcador de ubicación del usuario
  useEffect(() => {
    if (userLoc && userMarkerRef.current && mapRef.current) {
      userMarkerRef.current.clearLayers();

      L.circleMarker(userLoc, {
        radius: 20,
        fillColor: '#3b82f6',
        color: '#3b82f6',
        weight: 1,
        opacity: 0.3,
        fillOpacity: 0.1
      }).addTo(userMarkerRef.current);

      L.circleMarker(userLoc, {
        radius: 6,
        fillColor: '#3b82f6',
        color: '#ffffff',
        weight: 2,
        opacity: 1,
        fillOpacity: 1
      })
        .bindTooltip(
          `
        <div class="font-bold text-sm">Tu Ubicación</div>
        <div class="text-[10px] opacity-80 flex items-center justify-between gap-3 mt-0.5">
           <span>Lat: ${userLoc[0].toFixed(4)}</span>
           <span>Lng: ${userLoc[1].toFixed(4)}</span>
        </div>
      `,
          { direction: 'top', offset: [0, -10], className: 'custom-map-tooltip' }
        )
        .addTo(userMarkerRef.current);
    }
  }, [userLoc]);

  const handleSelectZone = (zone: Region) => {
    setSelectedZone(zone);
    setIsRadarOpen(true);
    if (
      mapRef.current &&
      zone.lat !== undefined &&
      zone.lng !== undefined &&
      !Number.isNaN(zone.lat) &&
      !Number.isNaN(zone.lng)
    ) {
      mapRef.current.flyTo([zone.lat, zone.lng], 7, { animate: true, duration: 1.2 });
    }
  };

  const vftPercent = data ? Math.min(100, Math.max(0, data.metricas.vft * 100)) : 0;
  const hasMappedZones = Boolean(
    data?.mapa_global.some(
      (z) => z.lat !== undefined && z.lng !== undefined && !Number.isNaN(z.lat) && !Number.isNaN(z.lng)
    )
  );

  return (
    <div
      ref={dashboardRef}
      className="flex flex-col h-screen w-full bg-[var(--bg)] text-[var(--text-main)] font-sans selection:bg-[var(--accent-green)]/30 overflow-hidden"
    >
      {/* HEADER COMPACTO */}
      <header className="h-14 px-4 sm:px-6 shrink-0 flex justify-between items-center border-b border-[var(--border)] bg-[var(--panel)]/95 backdrop-blur-md z-[1100]">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex items-baseline gap-2 min-w-0">
            <h1 className="text-lg sm:text-xl tracking-tight font-bold text-[var(--text-main)] whitespace-nowrap">
              GeoSigma
            </h1>
            <span className="hidden md:inline text-xs text-[var(--text-dim)] whitespace-nowrap">
              Monitor Tectónico Global
            </span>
          </div>
          <span className="hidden lg:inline text-[11px] text-[var(--text-dim)] border-l border-[var(--border)] pl-4 whitespace-nowrap font-mono tabular-nums">
            {data?.fuente ? `${data.fuente} · ` : ''}
            {data
              ? new Date(data.timestamp_utc).toLocaleString('es-ES', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit'
                })
              : 'Sincronizando...'}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <StatusBadge status={data?.estado_global || 'SINCRONIZANDO'} />

          <div className="h-5 w-px bg-[var(--border)] hidden sm:block" />

          <button
            onClick={locateUser}
            className={`p-2 rounded-lg transition-colors border ${
              userLoc
                ? 'bg-blue-500/15 border-blue-500/50 text-blue-500'
                : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)]'
            }`}
            title="Centrar en mi ubicación"
          >
            <Navigation className="w-4 h-4" />
          </button>

          <button
            onClick={toggleAlarm}
            className={`p-2 rounded-lg transition-colors border ${
              isPlayingAlarm
                ? 'bg-rose-500/15 border-rose-500/50 text-rose-500'
                : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)]'
            }`}
            title="Alarma de Prueba"
          >
            <Bell className={`w-4 h-4 ${isPlayingAlarm ? 'animate-bounce' : ''}`} />
          </button>

          <button
            onClick={exportPDF}
            disabled={isExporting}
            className={`p-2 rounded-lg transition-colors border border-transparent hover:border-[var(--border)] hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)] ${
              isExporting ? 'opacity-50 cursor-wait' : ''
            }`}
            title="Exportar a PDF"
          >
            {isExporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setIsDark(!isDark)}
            className="p-2 rounded-lg transition-colors border border-transparent hover:border-[var(--border)] hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)]"
            title="Alternar Tema"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={() => {
              setLoading(true);
              fetchData();
            }}
            className="p-2 rounded-lg transition-colors border border-transparent hover:border-[var(--border)] hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)]"
            title="Refrescar Datos"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-500' : ''}`} />
          </button>
        </div>
      </header>

      {/* ESPACIO PRINCIPAL: MAPA PROTAGONISTA 100% + MENÚS DESPLEGABLES */}
      <main className="flex-1 relative overflow-hidden bg-[var(--map-bg)]">
        {/* MAPA LEAFLET FULL-BLEED */}
        <div ref={mapContainerRef} className="absolute inset-0 z-0 w-full h-full" />

        {/* Overlay ligero solo mientras carga por primera vez */}
        <AnimatePresence>
          {loading && !data && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-[1050] bg-[var(--bg)]/80 backdrop-blur-sm flex flex-col items-center justify-center"
            >
              <RefreshCw className="w-10 h-10 text-blue-500 animate-spin mb-3" />
              <p className="text-sm font-medium text-[var(--text-dim)]">Sincronizando con GeoSigma Global...</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Aviso discreto si el feed remoto no trae coordenadas */}
        {data && !hasMappedZones && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-[900] bg-[var(--panel)]/95 border border-[var(--border)] px-3 py-1.5 rounded-lg text-xs text-[var(--text-dim)] shadow-md flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-blue-500" />
            <span>Sin coordenadas geográficas activas en la lectura actual</span>
          </div>
        )}

        {/* --- PESTAÑA DESPLEGABLE IZQUIERDA: FEED VIVO DE RADAR / DETALLE --- */}
        <div className="absolute top-3 left-3 bottom-3 z-[1000] flex items-start pointer-events-none">
          <AnimatePresence initial={false}>
            {isRadarOpen && (
              <motion.aside
                initial={{ opacity: 0, x: -24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-auto w-[310px] sm:w-[330px] max-w-[calc(100vw-56px)] h-full max-h-[calc(100vh-110px)] bg-[var(--panel)]/95 backdrop-blur-md border border-[var(--border)] rounded-xl shadow-xl flex flex-col overflow-hidden"
              >
                <AnimatePresence mode="wait">
                  {!selectedZone ? (
                    <motion.div
                      key="global-feed"
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -12 }}
                      transition={{ duration: 0.16 }}
                      className="flex flex-col h-full w-full"
                    >
                      <div className="flex justify-between items-center px-3.5 py-2.5 border-b border-[var(--border)] shrink-0">
                        <div className="flex items-center gap-2">
                          <Radar className="w-4 h-4 text-[var(--accent-green)]" />
                          <span className="font-semibold text-sm">Feed Vivo de Radar</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono tabular-nums text-[11px] text-[var(--text-dim)]">
                            {filteredData.length} zonas
                          </span>
                          <button
                            onClick={() => setIsRadarOpen(false)}
                            className="p-1 rounded hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"
                            title="Contraer panel de Radar"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="overflow-y-auto flex-1">
                        {filteredData.length === 0 ? (
                          <div className="p-6 text-center text-xs text-[var(--text-dim)]">
                            No hay zonas que coincidan con los filtros activos.
                          </div>
                        ) : (
                          filteredData
                            .slice()
                            .reverse()
                            .map((zone, idx) => (
                              <div
                                key={`${zone.nombre}-${idx}`}
                                onClick={() => handleSelectZone(zone)}
                                className="px-3.5 py-2.5 border-b border-[var(--border)] text-[13px] hover:bg-[var(--panel-muted)] cursor-pointer transition-colors"
                              >
                                <div className="flex justify-between items-start gap-2 mb-1">
                                  <span className="font-semibold text-[var(--text-main)] leading-snug">
                                    {zone.nombre}
                                  </span>
                                  <span
                                    className={`font-mono tabular-nums font-semibold shrink-0 ${
                                      zone.estado === 'Crítico'
                                        ? 'text-[var(--accent-red)]'
                                        : zone.estado === 'En Observación'
                                        ? 'text-[var(--accent-yellow)]'
                                        : 'text-[var(--accent-green)]'
                                    }`}
                                  >
                                    {zone.mag_max.toFixed(1)} Mw
                                  </span>
                                </div>
                                <div className="text-[11px] text-[var(--text-dim)] font-mono tabular-nums flex items-center gap-2">
                                  <span>Prof: {zone.profundidad_media_km} km</span>
                                  <span aria-hidden="true">·</span>
                                  <span>Score: {zone.score_tcds.toFixed(1)}</span>
                                </div>
                              </div>
                            ))
                        )}
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="zone-detail"
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 12 }}
                      transition={{ duration: 0.16 }}
                      className="flex flex-col h-full w-full bg-[var(--panel)]"
                    >
                      <div className="p-3.5 border-b border-[var(--border)] flex justify-between items-start gap-2 shrink-0">
                        <div className="min-w-0">
                          <button
                            onClick={() => setSelectedZone(null)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-dim)] hover:text-[var(--text-main)] mb-1.5 transition-colors"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span>Volver al Radar</span>
                          </button>
                          <h3 className="font-bold text-sm text-[var(--text-main)] mb-1.5 leading-tight">
                            {selectedZone.nombre}
                          </h3>
                          <StatusBadge status={selectedZone.estado} />
                        </div>
                        <button
                          onClick={() => setIsRadarOpen(false)}
                          className="p-1.5 hover:bg-[var(--panel-muted)] rounded-md text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors shrink-0"
                          title="Contraer panel"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-3.5 space-y-4 overflow-y-auto flex-1">
                        <SeismicWaveform zone={selectedZone} />

                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                          <div className="bg-[var(--panel-muted)] p-3 rounded-lg border border-[var(--border)]">
                            <div className="text-[var(--text-dim)] flex items-center gap-1 mb-1">
                              <TrendingUp className="w-3.5 h-3.5" /> Mag Máxima
                            </div>
                            <div className="font-mono tabular-nums text-lg font-bold text-[var(--accent-red)]">
                              {selectedZone.mag_max.toFixed(1)}{' '}
                              <span className="text-[11px] font-normal text-[var(--text-dim)]">Mw</span>
                            </div>
                          </div>
                          <div className="bg-[var(--panel-muted)] p-3 rounded-lg border border-[var(--border)]">
                            <div className="text-[var(--text-dim)] flex items-center gap-1 mb-1">
                              <Waves className="w-3.5 h-3.5" /> Profundidad
                            </div>
                            <div className="font-mono tabular-nums text-lg font-bold text-blue-500">
                              {selectedZone.profundidad_media_km}{' '}
                              <span className="text-[11px] font-normal text-[var(--text-dim)]">km</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-xs">
                          <div className="flex justify-between items-center border-b border-[var(--border)] pb-2 mb-3">
                            <span className="flex items-center gap-1.5 text-[var(--text-main)] font-semibold">
                              <Clock className="w-3.5 h-3.5 text-blue-500" /> Registro Histórico Local
                            </span>
                            <span className="font-mono tabular-nums text-[var(--text-dim)] font-semibold">
                              {selectedZone.n_eventos} eventos
                            </span>
                          </div>

                          <div className="space-y-3 pl-1">
                            {selectedZone.historial && selectedZone.historial.length > 0
                              ? selectedZone.historial.slice(0, 20).map((ev, i) => (
                                  <div
                                    key={ev.id || i}
                                    className="p-2.5 rounded-lg bg-[var(--panel-muted)] border border-[var(--border)]"
                                  >
                                    <div className="flex items-start justify-between gap-2 mb-1">
                                      <p className="text-[var(--text-main)] font-medium text-xs leading-tight">
                                        {ev.titulo || (i === 0 ? 'Evento Principal Detectado' : 'Evento Secundario')}
                                      </p>
                                      {ev.url && (
                                        <a
                                          href={ev.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-[10px] font-semibold text-blue-500 hover:underline shrink-0"
                                        >
                                          USGS
                                        </a>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-[var(--text-dim)] font-mono tabular-nums flex items-center gap-2">
                                      <span className={i === 0 ? 'text-[var(--accent-red)] font-bold' : ''}>
                                        {Number(ev.magnitud).toFixed(1)} Mw
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span>{ev.profundidad} km</span>
                                      <span aria-hidden="true">·</span>
                                      <span>
                                        {new Date(ev.timestamp).toLocaleString([], {
                                          month: 'short',
                                          day: 'numeric',
                                          hour: '2-digit',
                                          minute: '2-digit'
                                        })}
                                      </span>
                                    </p>
                                  </div>
                                ))
                              : Array.from({ length: Math.min(4, Math.max(1, selectedZone.n_eventos)) }).map(
                                  (_, i) => (
                                    <div
                                      key={i}
                                      className="p-2.5 rounded-lg bg-[var(--panel-muted)] border border-[var(--border)]"
                                    >
                                      <p className="text-[var(--text-main)] font-medium text-xs leading-tight mb-1">
                                        {i === 0 ? 'Aceleración Sísmica Mayor' : 'Microsismo detectado'}
                                      </p>
                                      <p className="text-[11px] text-[var(--text-dim)] font-mono tabular-nums flex items-center gap-2">
                                        <span className={i === 0 ? 'text-[var(--accent-yellow)] font-bold' : ''}>
                                          {(selectedZone.mag_max * (1 - i * 0.2)).toFixed(1)} Mw
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <span>{selectedZone.profundidad_media_km + i * 2} km</span>
                                        <span aria-hidden="true">·</span>
                                        <span>T- {i * 3 || 1} min</span>
                                      </p>
                                    </div>
                                  )
                                )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.aside>
            )}
          </AnimatePresence>

          {/* Pestaña colapsada para volver a abrir el Radar */}
          {!isRadarOpen && (
            <button
              onClick={() => setIsRadarOpen(true)}
              className="pointer-events-auto flex items-center gap-2 px-3 py-2 bg-[var(--panel)]/95 backdrop-blur-md border border-[var(--border)] rounded-xl shadow-lg text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--panel-muted)] transition-colors whitespace-nowrap"
            >
              <Radar className="w-4 h-4 text-[var(--accent-green)]" />
              <span>Radar</span>
              <span className="font-mono tabular-nums text-[11px] text-[var(--text-dim)]">
                ({filteredData.length})
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--text-dim)]" />
            </button>
          )}
        </div>

        {/* --- BARRA SUPERIOR DERECHA: MENÚS DESPLEGABLES DE MÉTRICAS Y FILTROS --- */}
        <div
          className="absolute top-3 right-3 z-[1000] flex flex-col items-end gap-2 pointer-events-none max-w-[calc(100vw-24px)]"
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
        >
          {/* Fila de pestañas desplegables + búsqueda rápida */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
            {/* Buscador rápido */}
            <div className="bg-[var(--panel)]/95 backdrop-blur-md border border-[var(--border)] rounded-xl px-3 py-1.5 shadow-lg flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-[var(--text-dim)] shrink-0" />
              <input
                type="text"
                placeholder="Buscar región o falla..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-transparent border-none outline-none text-xs font-medium text-[var(--text-main)] w-36 sm:w-48 placeholder:text-[var(--text-dim)]"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="text-[var(--text-dim)] hover:text-[var(--text-main)]"
                  title="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Botón desplegable: Métricas Globales */}
            <button
              onClick={() => {
                setIsMetricsOpen((v) => !v);
                setIsFiltersOpen(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold shadow-lg backdrop-blur-md transition-colors whitespace-nowrap ${
                isMetricsOpen
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-[var(--panel)]/95 text-[var(--text-main)] border-[var(--border)] hover:bg-[var(--panel-muted)]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Métricas</span>
              {isMetricsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {/* Botón desplegable: Filtros */}
            <button
              onClick={() => {
                setIsFiltersOpen((v) => !v);
                setIsMetricsOpen(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold shadow-lg backdrop-blur-md transition-colors whitespace-nowrap ${
                isFiltersOpen || activeFiltersCount > 0
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-[var(--panel)]/95 text-[var(--text-main)] border-[var(--border)] hover:bg-[var(--panel-muted)]'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filtros{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}</span>
              {isFiltersOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {/* Botón desplegable: Registro Prospectivo */}
            <button
              onClick={() => setIsProspectiveOpen((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold shadow-lg backdrop-blur-md transition-colors whitespace-nowrap ${
                isProspectiveOpen
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-[var(--panel)]/95 text-[var(--text-main)] border-[var(--border)] hover:bg-[var(--panel-muted)]'
              }`}
            >
              <Gauge className="w-3.5 h-3.5" />
              <span>Prospectiva</span>
              <span
                className={`font-mono tabular-nums text-[11px] ${
                  isProspectiveOpen ? 'text-blue-100' : 'text-[var(--text-dim)]'
                }`}
              >
                ({filteredData.filter((z) => evaluateProspectiveRisk(z).isThresholdMet).length})
              </span>
            </button>
          </div>

          {/* Panel Desplegable: Métricas Tectónicas */}
          <AnimatePresence>
            {isMetricsOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-auto relative z-[1030] w-full sm:w-[380px] bg-[var(--panel)]/95 backdrop-blur-md border border-[var(--border)] rounded-xl p-3.5 shadow-xl grid grid-cols-2 gap-3"
              >
                <div className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-3">
                  <div className="text-[11px] text-[var(--text-dim)]">Tensión Tectónica Global</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-[var(--text-main)] mt-0.5">
                    {vftPercent.toFixed(1)}%
                  </div>
                  <div className="h-1.5 bg-[var(--bg)] rounded mt-2 overflow-hidden border border-[var(--border)]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${vftPercent}%` }}
                      className="h-full bg-gradient-to-r from-[var(--accent-green)] to-[var(--accent-yellow)] rounded"
                    />
                  </div>
                </div>

                <div className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-3">
                  <div className="text-[11px] text-[var(--text-dim)]">Salud de la Corteza</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-[var(--text-main)] mt-0.5">
                    {data?.metricas.b_value.toFixed(2) || '---'}
                  </div>
                  <div
                    className={`text-[10px] mt-1.5 font-medium ${
                      data && data.metricas.b_value > 0.7
                        ? 'text-[var(--accent-green)]'
                        : 'text-[var(--accent-red)]'
                    }`}
                  >
                    {data && data.metricas.b_value > 0.7 ? '✓ Umbral seguro' : '⚠ Bloqueo de energía'}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Panel Desplegable: Filtros Avanzados */}
          <AnimatePresence>
            {isFiltersOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-auto w-full sm:w-[380px] bg-[var(--panel)]/95 backdrop-blur-md border border-[var(--border)] rounded-xl p-3.5 shadow-xl space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
                  <span className="text-xs font-semibold text-[var(--text-main)]">Filtros del Mapa</span>
                  {activeFiltersCount > 0 && (
                    <button
                      onClick={resetFilters}
                      className="text-[11px] font-medium text-blue-500 hover:underline"
                    >
                      Restablecer
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-[var(--text-dim)]">Magnitud Mínima</span>
                    <select
                      value={filterMagMin}
                      onChange={(e) => setFilterMagMin(Number(e.target.value))}
                      className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] outline-none cursor-pointer"
                    >
                      <option value={0}>0.0 Mw</option>
                      <option value={4.0}>≥ 4.0 Mw</option>
                      <option value={6.0}>≥ 6.0 Mw</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-[var(--text-dim)]">Magnitud Máxima</span>
                    <select
                      value={filterMagMax}
                      onChange={(e) => setFilterMagMax(Number(e.target.value))}
                      className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] outline-none cursor-pointer"
                    >
                      <option value={10}>10.0 Mw</option>
                      <option value={8.0}>≤ 8.0 Mw</option>
                      <option value={6.0}>≤ 6.0 Mw</option>
                      <option value={4.0}>≤ 4.0 Mw</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-[var(--text-dim)]">Profundidad</span>
                    <select
                      value={filterDepth}
                      onChange={(e) => setFilterDepth(e.target.value)}
                      className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] outline-none cursor-pointer"
                    >
                      <option value="all">Todas</option>
                      <option value="shallow">Superficiales (&lt;70km)</option>
                      <option value="deep">Profundos (≥70km)</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-[var(--text-dim)]">Estado de Riesgo</span>
                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] outline-none cursor-pointer"
                    >
                      <option value="all">Cualquier Estado</option>
                      <option value="Crítico">Solo Críticos</option>
                      <option value="En Observación">En Observación</option>
                      <option value="Normal">Normales</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 col-span-2">
                    <span className="text-[11px] text-[var(--text-dim)]">Ventana Temporal</span>
                    <select
                      value={filterTime}
                      onChange={(e) => setFilterTime(e.target.value)}
                      className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] outline-none cursor-pointer"
                    >
                      <option value="all">Todo el Historial</option>
                      <option value="24h">Últimas 24 horas</option>
                      <option value="7d">Últimos 7 días</option>
                    </select>
                  </label>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* --- PANTALLA LATERAL DERECHA: REGISTRO PROSPECTIVO MATEMÁTICO (NO INTERVIENE EN ALARMA) --- */}
        <AnimatePresence>
          {isProspectiveOpen && (
            <motion.aside
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.2 }}
              className="absolute top-[56px] right-3 bottom-3 z-[990] w-[320px] sm:w-[360px] max-w-[calc(100vw-24px)] bg-[var(--panel)]/95 backdrop-blur-md border border-[var(--border)] rounded-xl shadow-xl flex flex-col overflow-hidden"
            >
              <div className="px-3.5 py-2.5 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-blue-500 shrink-0" />
                    <span className="font-semibold text-sm text-[var(--text-main)] truncate">
                      Registro Prospectivo
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-dim)] truncate">
                    Monitoreo matemático USGS · Solo registro
                  </p>
                </div>
                <button
                  onClick={() => setIsProspectiveOpen(false)}
                  className="p-1 rounded hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors shrink-0"
                  title="Contraer registro prospectivo"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Resumen cuantitativo USGS */}
              <div className="grid grid-cols-3 border-b border-[var(--border)] bg-[var(--panel-muted)]/60 text-center shrink-0">
                <div className="p-2.5 border-r border-[var(--border)]">
                  <div className="text-[10px] text-[var(--text-dim)]">≥ 6.0 Mw</div>
                  <div className="font-mono tabular-nums text-base font-bold text-[var(--accent-red)]">
                    {filteredData.filter((z) => z.mag_max >= 6.0).length}
                  </div>
                </div>
                <div className="p-2.5 border-r border-[var(--border)]">
                  <div className="text-[10px] text-[var(--text-dim)]">Críticos TCDS</div>
                  <div className="font-mono tabular-nums text-base font-bold text-[var(--accent-yellow)]">
                    {filteredData.filter((z) => evaluateProspectiveRisk(z).isThresholdMet).length}
                  </div>
                </div>
                <div className="p-2.5">
                  <div className="text-[10px] text-[var(--text-dim)]">Avances (Δ)</div>
                  <div className="font-mono tabular-nums text-base font-bold text-blue-500">
                    {prospectiveLog.length}
                  </div>
                </div>
              </div>

              {/* Zona en seguimiento si hay una seleccionada */}
              {selectedZone && (() => {
                const info = evaluateProspectiveRisk(selectedZone);
                const delta = zoneDeltas[selectedZone.nombre];
                return (
                  <div className="p-3 border-b border-[var(--border)] bg-[var(--panel-muted)] shrink-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-medium text-[var(--text-dim)]">Zona en seguimiento</div>
                        <div className="text-xs font-bold text-[var(--text-main)] truncate">
                          {selectedZone.nombre}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-semibold font-mono tabular-nums shrink-0 ${
                          info.tier >= 3
                            ? 'text-[var(--accent-red)]'
                            : info.tier === 2
                            ? 'text-[var(--accent-yellow)]'
                            : 'text-[var(--accent-green)]'
                        }`}
                      >
                        TCDS {selectedZone.score_tcds.toFixed(1)}
                      </span>
                    </div>

                    <div
                      className={`text-[11px] font-semibold ${
                        info.tier >= 3
                          ? 'text-[var(--accent-red)]'
                          : info.tier === 2
                          ? 'text-[var(--accent-yellow)]'
                          : 'text-[var(--accent-green)]'
                      }`}
                    >
                      {info.riskLevel}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums pt-1">
                      <div>
                        <span className="block text-[10px] font-sans text-[var(--text-dim)]">Ventana</span>
                        <span className="font-semibold text-[var(--text-main)]">{info.ventana}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-sans text-[var(--text-dim)]">Energía</span>
                        <span className="font-semibold text-[var(--text-main)]">{formatEnergy(info.energyJoules)}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-sans text-[var(--text-dim)]">Tasa</span>
                        <span className="font-semibold text-[var(--text-main)]">
                          {info.ratePerHour > 0 ? `${info.ratePerHour} ev/h` : `${selectedZone.n_eventos} ev`}
                        </span>
                      </div>
                    </div>

                    {delta && (
                      <div className="text-[10px] font-mono tabular-nums text-blue-500 pt-0.5">
                        Δ última lectura: {delta.deltaEventos >= 0 ? `+${delta.deltaEventos}` : delta.deltaEventos} ev ·{' '}
                        {delta.deltaMag >= 0 ? `+${delta.deltaMag}` : delta.deltaMag} Mw ·{' '}
                        {delta.deltaTcds >= 0 ? `+${delta.deltaTcds}` : delta.deltaTcds} TCDS
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Pestañas internas del Registro Prospectivo */}
              <div className="flex items-center gap-1 p-1.5 border-b border-[var(--border)] bg-[var(--bg)]/60 shrink-0">
                <button
                  onClick={() => setProspectiveTab('critical')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    prospectiveTab === 'critical'
                      ? 'bg-[var(--panel)] text-[var(--text-main)] shadow-sm border border-[var(--border)]'
                      : 'text-[var(--text-dim)] hover:text-[var(--text-main)]'
                  }`}
                >
                  Críticos / ≥6.0
                </button>
                <button
                  onClick={() => setProspectiveTab('all')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    prospectiveTab === 'all'
                      ? 'bg-[var(--panel)] text-[var(--text-main)] shadow-sm border border-[var(--border)]'
                      : 'text-[var(--text-dim)] hover:text-[var(--text-main)]'
                  }`}
                >
                  Todas ({filteredData.length})
                </button>
                <button
                  onClick={() => setProspectiveTab('log')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    prospectiveTab === 'log'
                      ? 'bg-[var(--panel)] text-[var(--text-main)] shadow-sm border border-[var(--border)]'
                      : 'text-[var(--text-dim)] hover:text-[var(--text-main)]'
                  }`}
                >
                  Bitácora Δ
                </button>
              </div>

              {/* Contenido scrollable */}
              <div className="overflow-y-auto flex-1">
                {prospectiveTab === 'log' ? (
                  prospectiveLog.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--text-dim)]">
                      Sin avances registrados todavía. Se registrarán conforme lleguen nuevas lecturas del USGS.
                    </div>
                  ) : (
                    prospectiveLog.map((entry) => (
                      <div
                        key={entry.id}
                        className="px-3.5 py-2.5 border-b border-[var(--border)] text-xs space-y-1"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <span className="font-semibold text-[var(--text-main)] leading-snug">
                            {entry.nombre}
                          </span>
                          <span className="font-mono tabular-nums text-[10px] text-[var(--text-dim)] shrink-0">
                            {new Date(entry.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>
                        <div
                          className={`text-[11px] font-semibold ${
                            entry.tier >= 3
                              ? 'text-[var(--accent-red)]'
                              : entry.tier === 2
                              ? 'text-[var(--accent-yellow)]'
                              : 'text-[var(--accent-green)]'
                          }`}
                        >
                          {entry.riskLevel}
                        </div>
                        <div className="text-[11px] text-[var(--text-dim)] flex items-center justify-between gap-2">
                          <span className="truncate">{entry.motivo}</span>
                          <span className="font-mono tabular-nums shrink-0">
                            {entry.mag_max.toFixed(1)} Mw · {entry.ventana}
                          </span>
                        </div>
                      </div>
                    ))
                  )
                ) : (
                  (() => {
                    const list = (
                      prospectiveTab === 'critical'
                        ? filteredData.filter((z) => evaluateProspectiveRisk(z).isThresholdMet)
                        : filteredData
                    )
                      .slice()
                      .sort((a, b) => b.mag_max - a.mag_max || b.score_tcds - a.score_tcds);

                    if (list.length === 0) {
                      return (
                        <div className="p-6 text-center text-xs text-[var(--text-dim)] space-y-1">
                          <p className="font-medium text-[var(--text-main)]">
                            Sin eventos ≥ 6.0 Mw ni umbrales críticos activos
                          </p>
                          <p>
                            Puedes cambiar a la pestaña &quot;Todas&quot; para consultar el registro matemático de todas las zonas medidas en USGS.
                          </p>
                        </div>
                      );
                    }

                    return list.map((zone, idx) => {
                      const info = evaluateProspectiveRisk(zone);
                      const delta = zoneDeltas[zone.nombre];
                      return (
                        <div
                          key={`${zone.nombre}-${idx}`}
                          onClick={() => handleSelectZone(zone)}
                          className="px-3.5 py-2.5 border-b border-[var(--border)] hover:bg-[var(--panel-muted)] cursor-pointer transition-colors space-y-1"
                        >
                          <div className="flex justify-between items-start gap-2">
                            <span className="font-semibold text-xs text-[var(--text-main)] leading-snug">
                              {zone.nombre}
                            </span>
                            <span
                              className={`font-mono tabular-nums text-xs font-bold shrink-0 ${
                                info.isMag6Plus
                                  ? 'text-[var(--accent-red)]'
                                  : info.tier >= 3
                                  ? 'text-[var(--accent-yellow)]'
                                  : 'text-[var(--text-main)]'
                              }`}
                            >
                              {zone.mag_max.toFixed(1)} Mw
                            </span>
                          </div>
                          <div
                            className={`text-[11px] font-medium ${
                              info.tier >= 3
                                ? 'text-[var(--accent-red)]'
                                : info.tier === 2
                                ? 'text-[var(--accent-yellow)]'
                                : 'text-[var(--accent-green)]'
                            }`}
                          >
                            {info.riskLevel}
                          </div>
                          <div className="text-[11px] text-[var(--text-dim)] font-mono tabular-nums flex items-center justify-between gap-2">
                            <span>
                              {info.ventana} · {formatEnergy(info.energyJoules)}
                            </span>
                            <span>
                              {delta && delta.deltaEventos > 0 ? `+${delta.deltaEventos} ev · ` : ''}
                              TCDS {zone.score_tcds.toFixed(1)}
                            </span>
                          </div>
                        </div>
                      );
                    });
                  })()
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* --- CONTROLES DE ZOOM DEL MAPA (Abajo a la derecha) --- */}
        <div
          className={`absolute bottom-3 z-[1000] flex flex-col gap-1.5 bg-[var(--panel)]/95 backdrop-blur-md border border-[var(--border)] rounded-xl p-1 shadow-lg transition-all duration-200 ${
            isProspectiveOpen ? 'right-[384px] hidden sm:flex' : 'right-3'
          }`}
        >
          <button
            onClick={() => mapRef.current?.zoomIn()}
            className="p-2 rounded-lg hover:bg-[var(--panel-muted)] text-[var(--text-main)] transition-colors"
            title="Acercar mapa"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            onClick={() => mapRef.current?.zoomOut()}
            className="p-2 rounded-lg hover:bg-[var(--panel-muted)] text-[var(--text-main)] transition-colors"
            title="Alejar mapa"
          >
            <Minus className="w-4 h-4" />
          </button>
          <div className="h-px bg-[var(--border)] mx-1" />
          <button
            onClick={() => mapRef.current?.flyTo([20, 0], 2, { animate: true, duration: 1 })}
            className="p-2 rounded-lg hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"
            title="Vista global"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* --- PESTAÑA DESPLEGABLE INFERIOR: TABLA DE DATOS (DATA GRID) --- */}
        <div
          className={`absolute bottom-3 z-[1000] transition-all duration-200 pointer-events-none ${
            isRadarOpen ? 'left-[356px]' : 'left-3'
          } ${isProspectiveOpen ? 'right-[440px]' : 'right-16'} hidden md:flex flex-col items-center`}
        >
          <div className="w-full max-w-4xl flex flex-col items-center">
            <AnimatePresence>
              {isTableOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 16 }}
                  transition={{ duration: 0.2 }}
                  className="pointer-events-auto w-full mb-2 bg-[var(--panel)]/95 backdrop-blur-md border border-[var(--border)] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[230px]"
                >
                  <div className="overflow-auto flex-1">
                    <table className="w-full border-collapse text-[13px]">
                      <thead className="bg-[var(--panel-muted)] border-b border-[var(--border)] sticky top-0 z-10 text-left text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wide">
                        <tr>
                          <th className="px-3.5 py-2.5">Zona / Región</th>
                          <th className="px-3.5 py-2.5">Estado</th>
                          <th className="px-3.5 py-2.5 text-center">Riesgo (1-10)</th>
                          <th className="px-3.5 py-2.5 text-right">Eventos</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredData.map((zone, idx) => (
                          <tr
                            key={idx}
                            onClick={() => handleSelectZone(zone)}
                            className="border-b border-[var(--border)] hover:bg-[var(--panel-muted)] transition-colors cursor-pointer"
                          >
                            <td className="px-3.5 py-2.5 font-semibold text-[var(--text-main)]">
                              {zone.nombre}
                              <div className="text-[11px] text-[var(--text-dim)] font-mono tabular-nums font-normal mt-0.5">
                                M_MAX: {zone.mag_max.toFixed(1)} · {zone.profundidad_media_km} km
                              </div>
                            </td>
                            <td className="px-3.5 py-2.5">
                              <span
                                className={`font-medium flex items-center gap-1.5 ${
                                  zone.estado === 'Crítico'
                                    ? 'text-[var(--accent-red)]'
                                    : zone.estado === 'En Observación'
                                    ? 'text-[var(--accent-yellow)]'
                                    : 'text-[var(--accent-green)]'
                                }`}
                              >
                                {zone.estado === 'Crítico' && <Activity className="w-3.5 h-3.5" />}
                                {zone.estado === 'En Observación' && <AlertTriangle className="w-3.5 h-3.5" />}
                                {zone.estado === 'Normal' && <ShieldCheck className="w-3.5 h-3.5" />}
                                {zone.estado}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-center font-mono tabular-nums text-[var(--text-dim)]">
                              {zone.score_tcds.toFixed(1)}/10
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--text-dim)]">
                              {zone.n_eventos}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Botón pestaña de Tabla de Datos */}
            <button
              onClick={() => setIsTableOpen((v) => !v)}
              className="pointer-events-auto flex items-center gap-2 px-4 py-2 bg-[var(--panel)]/95 backdrop-blur-md border border-[var(--border)] rounded-xl shadow-lg text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--panel-muted)] transition-colors whitespace-nowrap"
            >
              <Table2 className="w-4 h-4 text-blue-500" />
              <span>Tabla de Datos</span>
              <span className="font-mono tabular-nums text-[11px] text-[var(--text-dim)]">
                ({filteredData.length})
              </span>
              {isTableOpen ? (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-dim)]" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5 text-[var(--text-dim)]" />
              )}
            </button>
          </div>
        </div>

        {/* Botón móvil para abrir Tabla de Datos */}
        <div className="md:hidden absolute bottom-3 left-3 z-[1000]">
          <button
            onClick={() => setIsTableOpen((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-2 bg-[var(--panel)]/95 backdrop-blur-md border border-[var(--border)] rounded-xl shadow-lg text-xs font-semibold text-[var(--text-main)]"
          >
            <Table2 className="w-4 h-4 text-blue-500" />
            <span>Tabla ({filteredData.length})</span>
          </button>
        </div>

        {/* Modal de Tabla en pantallas móviles */}
        <AnimatePresence>
          {isTableOpen && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="md:hidden fixed inset-x-3 bottom-14 z-[1050] bg-[var(--panel)] border border-[var(--border)] rounded-xl shadow-2xl max-h-[45vh] overflow-auto"
            >
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[var(--border)] sticky top-0 bg-[var(--panel)]">
                <span className="text-xs font-semibold">Tabla de Datos ({filteredData.length})</span>
                <button onClick={() => setIsTableOpen(false)} className="p-1 text-[var(--text-dim)]">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <table className="w-full border-collapse text-xs">
                <tbody>
                  {filteredData.map((zone, idx) => (
                    <tr
                      key={idx}
                      onClick={() => {
                        handleSelectZone(zone);
                        setIsTableOpen(false);
                      }}
                      className="border-b border-[var(--border)]"
                    >
                      <td className="p-3 font-semibold">{zone.nombre}</td>
                      <td className="p-3 font-mono tabular-nums">{zone.mag_max.toFixed(1)} Mw</td>
                      <td className="p-3 text-right font-mono tabular-nums">{zone.score_tcds.toFixed(1)}/10</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* FOOTER DISCRETO */}
      <footer className="h-7 shrink-0 px-6 flex items-center justify-center text-[11px] text-[var(--text-dim)] bg-[var(--panel)] border-t border-[var(--border)]">
        GeoSigma — Modelo estadístico de monitoreo. No constituye alerta oficial. Consulte Protección Civil.
      </footer>

      {/* ERROR OVERLAY */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, bottom: -100 }}
            animate={{ opacity: 1, bottom: 20 }}
            exit={{ opacity: 0, bottom: -100 }}
            className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[2000] bg-rose-950/90 backdrop-blur-xl border border-rose-500/50 p-4 rounded-2xl flex items-center gap-4 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
          >
            <div className="p-2 bg-rose-500 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-white font-bold text-sm">Interrupción de Enlace</p>
              <p className="text-rose-200 text-xs font-medium">{error}</p>
            </div>
            <button
              onClick={() => {
                setError(null);
                fetchData();
              }}
              className="ml-4 px-4 py-2 bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold rounded-xl transition-colors shadow-lg"
            >
              Reintentar
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* REPORTE AUTOMÁTICO Y ALERTAS */}
      <AnimatePresence>
        {reportMeta?.visible && data && (
          <motion.div
            initial={{ opacity: 0, y: -40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -40, scale: 0.95 }}
            className={`fixed top-16 left-1/2 -translate-x-1/2 z-[3000] w-[92%] max-w-lg border rounded-2xl backdrop-blur-xl overflow-hidden shadow-2xl ${
              reportMeta.type === 'critical'
                ? 'bg-rose-950/95 border-rose-500 shadow-[0_10px_40px_rgba(244,63,94,0.4)]'
                : 'bg-[var(--panel)] border-[var(--border)] shadow-[0_10px_35px_rgba(0,0,0,0.25)]'
            }`}
          >
            <div
              className={`text-white font-bold text-sm px-4 py-2 flex items-center justify-between ${
                reportMeta.type === 'critical' ? 'bg-rose-500' : 'bg-blue-600'
              }`}
            >
              <span className="flex items-center gap-2 tracking-wide">
                {reportMeta.type === 'critical' ? (
                  <>
                    <AlertTriangle className="animate-pulse w-4 h-4" /> ALERTA SÍSMICA MAYOR DETECTADA
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" /> REPORTE DE ESTATUS SÍNCRONO
                  </>
                )}
              </span>
              <button
                onClick={() => setReportMeta((prev) => (prev ? { ...prev, visible: false } : null))}
                className="hover:bg-black/20 p-1 rounded transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              {data.mapa_global
                .slice()
                .sort((a, b) => b.score_tcds - a.score_tcds)
                .slice(0, reportMeta.type === 'critical' ? undefined : 3)
                .map((al, idx) => {
                  const isItemCritical =
                    al.score_tcds >= 8.0 ||
                    al.mag_max >= 6.0 ||
                    al.estado === 'Crítico' ||
                    (al.mag_max >= 5.0 && al.profundidad_media_km < 10);
                  return (
                    <div
                      key={idx}
                      className={`flex justify-between items-center p-3 rounded-lg border ${
                        isItemCritical
                          ? 'bg-rose-900/40 border-rose-500/30'
                          : 'bg-[var(--panel-muted)] border-[var(--border)]'
                      }`}
                    >
                      <div>
                        <div className={`font-bold text-sm ${isItemCritical ? 'text-rose-100' : 'text-[var(--text-main)]'}`}>
                          {al.nombre}
                        </div>
                        <div
                          className={`text-[10px] mt-0.5 uppercase tracking-wide flex items-center gap-2 ${
                            isItemCritical ? 'text-rose-300' : 'text-[var(--text-dim)]'
                          }`}
                        >
                          <span className="font-mono tabular-nums">TCDS: {al.score_tcds.toFixed(1)}</span>
                          <span
                            className={`font-bold flex items-center gap-1 px-1.5 py-0.5 rounded ${
                              isItemCritical
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-[var(--panel)] border border-[var(--border)]'
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {getETAString(al.score_tcds)}
                          </span>
                        </div>
                      </div>
                      <div className="text-right flex flex-col justify-center">
                        <div
                          className={`font-mono tabular-nums font-bold text-lg leading-tight ${
                            isItemCritical ? 'text-rose-400' : 'text-blue-500'
                          }`}
                        >
                          {al.mag_max.toFixed(1)} Mw
                        </div>
                        <div
                          className={`text-[10px] font-mono tabular-nums ${
                            isItemCritical ? 'text-rose-400/80' : 'text-[var(--text-dim)]'
                          }`}
                        >
                          Prof: {al.profundidad_media_km} km
                        </div>
                      </div>
                    </div>
                  );
                })}
              {reportMeta.type === 'critical' && (
                <button
                  onClick={() => setReportMeta((prev) => (prev ? { ...prev, visible: false } : null))}
                  className="w-full mt-2 py-2 bg-rose-500/20 hover:bg-rose-500/40 text-rose-100 text-xs font-bold rounded-lg transition-colors"
                >
                  RECONOCER ADVERTENCIA
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
