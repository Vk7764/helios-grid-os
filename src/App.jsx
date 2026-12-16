import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Zap,
  Sun,
  Wind,
  BatteryCharging,
  Activity,
  Sliders,
  ShieldCheck,
  Moon,
  HelpCircle,
  Check,
  X,
  Search,
  Download,
  Sparkles,
  RefreshCw,
  Play,
  Pause,
  Layers,
  Cpu,
  Gauge,
  ArrowUpRight,
  ChevronRight,
  Eye,
  AlertTriangle,
  Server,
  Globe,
  DollarSign,
  Leaf
} from 'lucide-react';

// ============================================================================
// 1. MICROGRID CAMPUSES, GRID MODES, TOPOLOGY NODES & PPA LEDGER DATA
// ============================================================================
const STORAGE_KEY = 'heliosgrid_os_telemetry_v1';

const MICROGRID_CAMPUSES = [
  {
    id: 'west-texas',
    code: 'HG-TX01',
    name: 'West Texas GigaCampus',
    shortLabel: 'West Texas GigaCampus • 240 MW Solar + 480 MWh Megapack',
    regionMarket: 'ERCOT West Hub',
    interconnectLabel: 'ERCOT Wholesale Grid Export',
    solarCapacityMw: 160,
    windCapacityMw: 80,
    secondarySourceLabel: 'Wind Turbines 80 MW',
    megapackMwh: 480,
    baseSocPct: 85.8,
    baseSpotPrice: 412,
    baseFrequencyHz: 60.0,
    baseUpsSyncPct: 99.998,
    baseCfePct: 94.2,
    baseCarbonIntensity: 28
  },
  {
    id: 'nordic-hydro',
    code: 'HG-NO02',
    name: 'Nordic Hydro-AI Hub',
    shortLabel: 'Nordic Hydro-AI Hub • 180 MW Zero-Carbon',
    regionMarket: 'NordPool NO2',
    interconnectLabel: 'NordPool 400kV HVDC Export',
    solarCapacityMw: 60,
    windCapacityMw: 120,
    secondarySourceLabel: 'Run-of-River Hydro 120 MW',
    megapackMwh: 360,
    baseSocPct: 91.4,
    baseSpotPrice: 285,
    baseFrequencyHz: 50.0,
    baseUpsSyncPct: 99.999,
    baseCfePct: 99.1,
    baseCarbonIntensity: 9
  },
  {
    id: 'rajasthan-solar',
    code: 'HG-RJ03',
    name: 'Rajasthan Solar Park',
    shortLabel: 'Rajasthan Solar Park • 320 MW Hybrid',
    regionMarket: 'IEX-DAM Green Hub',
    interconnectLabel: 'PGCIL 400kV Interconnect',
    solarCapacityMw: 240,
    windCapacityMw: 80,
    secondarySourceLabel: 'Desert Wind Array 80 MW',
    megapackMwh: 640,
    baseSocPct: 82.5,
    baseSpotPrice: 368,
    baseFrequencyHz: 50.0,
    baseUpsSyncPct: 99.996,
    baseCfePct: 92.6,
    baseCarbonIntensity: 41
  }
];

const GRID_MODES = [
  {
    id: 'autobidder',
    label: 'Autonomous Autobidder',
    badge: 'RT-LMP Arbitrage Active',
    desc: 'AI bids Megapack discharge into peak wholesale spot intervals while powering AI compute.',
    batteryFlowDir: 'discharge' // 'discharge' | 'charge' | 'island'
  },
  {
    id: 'islanded',
    label: 'Islanded AI Backup',
    badge: 'Zero-Grid Island Mode',
    desc: 'Isolates wholesale interconnect breaker; renewables + Megapack sustain 100% AI UPS lock.',
    batteryFlowDir: 'island'
  },
  {
    id: 'max-charge',
    label: 'Max Carbon-Free Charge',
    badge: '24/7 CFE Storage Capture',
    desc: 'Captures midday solar surplus into Megapack LFP racks to maximize 24/7 carbon-free matching.',
    batteryFlowDir: 'charge'
  }
];

const INITIAL_NODE_STATES = {
  solar: {
    id: 'solar',
    name: 'Bifacial Solar Array',
    category: 'Renewable Generation',
    voltageKv: 34.5,
    thermalC: 41.2,
    efficiencyPct: 98.4,
    breakerClosed: true,
    boostActive: false
  },
  wind: {
    id: 'wind',
    name: 'Wind & Hydro Generation',
    category: 'Baseload Renewable',
    voltageKv: 34.5,
    thermalC: 36.8,
    efficiencyPct: 97.9,
    breakerClosed: true,
    boostActive: false
  },
  megapack: {
    id: 'megapack',
    name: 'Megapack LFP Storage Bank',
    category: 'Grid-Scale Battery BESS',
    voltageKv: 1.5,
    thermalC: 24.6,
    efficiencyPct: 93.4,
    breakerClosed: true,
    boostActive: false
  },
  substation: {
    id: 'substation',
    name: '345kV Solid-State Substation',
    category: 'HVDC / AC Bus Switchyard',
    voltageKv: 345.0,
    thermalC: 44.5,
    efficiencyPct: 99.6,
    breakerClosed: true,
    boostActive: false
  },
  compute: {
    id: 'compute',
    name: 'AI H100 Training Cluster',
    category: 'Critical Hypersonic Load',
    voltageKv: 13.8,
    thermalC: 29.4,
    efficiencyPct: 99.2,
    breakerClosed: true,
    boostActive: false
  },
  interconnect: {
    id: 'interconnect',
    name: 'ERCOT Wholesale Grid Export',
    category: 'Bi-Directional Market Tie',
    voltageKv: 345.0,
    thermalC: 39.1,
    efficiencyPct: 99.4,
    breakerClosed: true,
    boostActive: false
  }
};

const INITIAL_ARBITRAGE_BIDS = [
  {
    id: 'BID-9482',
    title: 'ERCOT RT-LMP Spike',
    subtitle: 'Dispatched 94.0 MW Megapack into 15-min scarcity interval',
    spotPrice: 412,
    revenueDelta: 19364,
    timestamp: '18:45:12 UTC',
    type: 'Peak Discharge'
  },
  {
    id: 'BID-9479',
    title: 'Frequency Regulation Ancillary',
    subtitle: 'Sub-140ms synthetic inertia response at 60.00 Hz lock',
    spotPrice: 290,
    revenueDelta: 8420,
    timestamp: '18:30:04 UTC',
    type: 'Grid Stability'
  },
  {
    id: 'BID-9474',
    title: 'Solar Curtailment Capture',
    subtitle: 'Absorbed 112 MWh negative-LMP midday solar into LFP Racks 01–12',
    spotPrice: 18,
    revenueDelta: 14280,
    timestamp: '14:15:48 UTC',
    type: 'Zero-Cost Charge'
  },
  {
    id: 'BID-9468',
    title: 'Spinning Reserve Readiness',
    subtitle: '160 MW instantaneous headroom contracted for evening ramp',
    spotPrice: 245,
    revenueDelta: 11760,
    timestamp: '12:00:19 UTC',
    type: 'Capacity Hedge'
  }
];

const PPA_AND_ASSET_LEDGER = [
  {
    id: 'PPA-2026-01',
    counterparty: 'AetherCloud AI Hyperscale Campus',
    assetSpec: '120 MW 24/7 Carbon-Free Firm PPA + UPS',
    capacityMw: '120.0 MW',
    strikePrice: '$64.50 / MWh',
    recStatus: '24/7 Hourly Time-Stamped RECs',
    status: 'Active Dispatch'
  },
  {
    id: 'BESS-MP-04',
    counterparty: 'ERCOT / Wholesale Autobidder Pool A',
    assetSpec: 'Tesla Megapack 2XL • 240 MWh LFP Bank',
    capacityMw: '120.0 MW / 240 MWh',
    strikePrice: 'Dynamic RT-LMP ($412/MWh)',
    recStatus: 'Clean Storage Arbitrage Verified',
    status: 'Active Dispatch'
  },
  {
    id: 'BESS-MP-08',
    counterparty: 'Midday Solar Curtailment Buffer Bank',
    assetSpec: 'Tesla Megapack 2XL • 240 MWh LFP Bank',
    capacityMw: '120.0 MW / 240 MWh',
    strikePrice: '$14.20 / MWh Charge Basis',
    recStatus: '100% Bifacial Solar Charged',
    status: 'Charging'
  },
  {
    id: 'PPA-2026-09',
    counterparty: 'Valkyrie Gigafactory & Foundry',
    assetSpec: '65 MW Wind + Solar Virtual PPA',
    capacityMw: '65.0 MW',
    strikePrice: '$58.00 / MWh',
    recStatus: 'Green-e Certified RECs',
    status: 'Active Dispatch'
  },
  {
    id: 'RES-BLK-02',
    counterparty: 'Black-Start & Grid Forming Reserve',
    assetSpec: '80 MW Grid-Forming Virtual Synchronous Inverter',
    capacityMw: '80.0 MW',
    strikePrice: '$112.00 / MWh Standby',
    recStatus: 'NERC CIP-014 Compliant',
    status: 'Standby'
  }
];

// ============================================================================
// 2. FORMATTING HELPERS
// ============================================================================
function formatCurrency(val) {
  return '$' + Math.round(val).toLocaleString('en-US');
}

function formatCompactMillions(val) {
  if (Math.abs(val) >= 1000000) {
    return (val < 0 ? '-$' : '$') + (Math.abs(val) / 1000000).toFixed(2) + 'M';
  }
  return (val < 0 ? '-$' : '$') + Math.round(Math.abs(val)).toLocaleString('en-US');
}

// ============================================================================
// 3. INTERACTIVE HIGH-VOLTAGE MICROGRID TOPOLOGY SVG DIAGRAM
// ============================================================================
function MicrogridTopologySVG({
  campus,
  gridMode,
  nodeStates,
  selectedNodeId,
  onSelectNode,
  solarLiveMw,
  windLiveMw,
  batteryMw,
  aiLoadMw,
  gridExportMw,
  socPct,
  isFlowPlaying,
  isSurgeActive,
  isDaylightUI
}) {
  const [dashPhase, setDashPhase] = useState(0);

  useEffect(() => {
    if (!isFlowPlaying) return;
    const interval = setInterval(() => {
      setDashPhase((p) => (p + 3) % 48);
    }, 65);
    return () => clearInterval(interval);
  }, [isFlowPlaying]);

  const solarActive = nodeStates.solar.breakerClosed && solarLiveMw > 0;
  const windActive = nodeStates.wind.breakerClosed && windLiveMw > 0;
  const megapackActive = nodeStates.megapack.breakerClosed;
  const substationActive = nodeStates.substation.breakerClosed;
  const computeActive = nodeStates.compute.breakerClosed && substationActive;
  const interconnectActive =
    nodeStates.interconnect.breakerClosed &&
    substationActive &&
    gridMode !== 'islanded' &&
    gridExportMw > 0;

  // Battery flow direction: discharge (Megapack -> Substation), charge (Substation -> Megapack), island (Megapack -> Substation)
  const isBatteryCharging = gridMode === 'max-charge' && !isSurgeActive;

  const getNodeBorder = (id, defaultColor) => {
    if (selectedNodeId === id) return '#FACC15';
    if (!nodeStates[id]?.breakerClosed) return '#EF4444';
    if (nodeStates[id]?.boostActive) return '#FACC15';
    return defaultColor;
  };

  return (
    <div
      className={`relative w-full rounded-2xl overflow-hidden border transition-colors ${
        isDaylightUI
          ? 'border-slate-300 bg-[#05080C] shadow-lg'
          : 'border-slate-800 bg-[#05080C] shadow-2xl'
      }`}
    >
      <svg
        viewBox="0 0 860 440"
        className="w-full h-auto block select-none"
        role="img"
        aria-label={`${campus.name} High-Voltage Microgrid Power Flow Topology`}
      >
        <defs>
          <pattern id="gridControlBlueprint" width="28" height="28" patternUnits="userSpaceOnUse">
            <path
              d="M 28 0 L 0 0 0 28"
              fill="none"
              stroke="rgba(56, 189, 248, 0.08)"
              strokeWidth="0.75"
            />
          </pattern>

          <radialGradient id="substationGlow" cx="50%" cy="50%" r="50%">
            <stop
              offset="0%"
              stopColor={isSurgeActive ? 'rgba(250, 204, 21, 0.25)' : 'rgba(16, 185, 129, 0.20)'}
            />
            <stop offset="100%" stopColor="rgba(5, 8, 12, 0)" />
          </radialGradient>
        </defs>

        {/* 1. OBSIDIAN CONTROL ROOM GRID BACKDROP */}
        <rect x="0" y="0" width="860" height="440" fill="#05080C" />
        <rect x="0" y="0" width="860" height="440" fill="url(#gridControlBlueprint)" />
        <circle cx="430" cy="215" r="195" fill="url(#substationGlow)" />

        {/* 2. HIGH-VOLTAGE TRANSMISSION BUS LINES & ANIMATED DIRECTIONAL FLOWS */}
        {/* Solar -> 345kV Substation */}
        <g>
          <path
            d="M 225 112 L 320 112 L 365 182"
            fill="none"
            stroke="#1E293B"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {solarActive && (
            <path
              d="M 225 112 L 320 112 L 365 182"
              fill="none"
              stroke="#10B981"
              strokeWidth="3"
              strokeDasharray="10 6"
              strokeDashoffset={-dashPhase}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          <rect
            x="244"
            y="88"
            width="84"
            height="17"
            rx="4"
            fill="#0B1018"
            stroke="#10B981"
            strokeWidth="0.8"
          />
          <text
            x="286"
            y="99.5"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="monospace"
            fontWeight="bold"
            fill="#10B981"
          >
            +{solarLiveMw.toFixed(1)} MW →
          </text>
        </g>

        {/* Wind/Hydro -> 345kV Substation */}
        <g>
          <path
            d="M 225 320 L 320 320 L 365 248"
            fill="none"
            stroke="#1E293B"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {windActive && (
            <path
              d="M 225 320 L 320 320 L 365 248"
              fill="none"
              stroke="#10B981"
              strokeWidth="3"
              strokeDasharray="10 6"
              strokeDashoffset={-dashPhase}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          <rect
            x="244"
            y="328"
            width="84"
            height="17"
            rx="4"
            fill="#0B1018"
            stroke="#10B981"
            strokeWidth="0.8"
          />
          <text
            x="286"
            y="339.5"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="monospace"
            fontWeight="bold"
            fill="#10B981"
          >
            +{windLiveMw.toFixed(1)} MW →
          </text>
        </g>

        {/* Megapack LFP Bank <-> 345kV Substation (Bi-Directional Charge/Discharge) */}
        <g>
          <line
            x1="430"
            y1="262"
            x2="430"
            y2="322"
            stroke="#1E293B"
            strokeWidth="7"
            strokeLinecap="round"
          />
          {megapackActive && substationActive && (
            <line
              x1="430"
              y1="262"
              x2="430"
              y2="322"
              stroke={isBatteryCharging ? '#10B981' : '#38BDF8'}
              strokeWidth="3.5"
              strokeDasharray="8 6"
              strokeDashoffset={isBatteryCharging ? -dashPhase : dashPhase}
              strokeLinecap="round"
            />
          )}
          <rect
            x="442"
            y="282"
            width="118"
            height="18"
            rx="4"
            fill="#0B1018"
            stroke={isBatteryCharging ? '#10B981' : '#38BDF8'}
            strokeWidth="0.9"
          />
          <text
            x="501"
            y="294"
            textAnchor="middle"
            fontSize="8"
            fontFamily="monospace"
            fontWeight="bold"
            fill={isBatteryCharging ? '#10B981' : '#38BDF8'}
          >
            {isBatteryCharging
              ? `↓ CHARGING ${batteryMw.toFixed(0)} MW`
              : `↑ DISCHARGE ${batteryMw.toFixed(0)} MW`}
          </text>
        </g>

        {/* 345kV Substation -> AI H100 Training Cluster */}
        <g>
          <path
            d="M 495 182 L 540 112 L 635 112"
            fill="none"
            stroke="#1E293B"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {computeActive && (
            <path
              d="M 495 182 L 540 112 L 635 112"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="3"
              strokeDasharray="10 6"
              strokeDashoffset={-dashPhase}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          <rect
            x="532"
            y="88"
            width="86"
            height="17"
            rx="4"
            fill="#0B1018"
            stroke="#38BDF8"
            strokeWidth="0.8"
          />
          <text
            x="575"
            y="99.5"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="monospace"
            fontWeight="bold"
            fill="#38BDF8"
          >
            → {aiLoadMw.toFixed(1)} MW UPS
          </text>
        </g>

        {/* 345kV Substation -> Wholesale Grid Export */}
        <g>
          <path
            d="M 495 248 L 540 320 L 635 320"
            fill="none"
            stroke="#1E293B"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {interconnectActive && (
            <path
              d="M 495 248 L 540 320 L 635 320"
              fill="none"
              stroke="#FACC15"
              strokeWidth="3"
              strokeDasharray="10 6"
              strokeDashoffset={-dashPhase}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          <rect
            x="530"
            y="328"
            width="92"
            height="17"
            rx="4"
            fill="#0B1018"
            stroke={interconnectActive ? '#FACC15' : '#64748B'}
            strokeWidth="0.8"
          />
          <text
            x="576"
            y="339.5"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="monospace"
            fontWeight="bold"
            fill={interconnectActive ? '#FACC15' : '#94A3B8'}
          >
            {interconnectActive ? `→ ${gridExportMw.toFixed(1)} MW BID` : 'ISOLATED / 0 MW'}
          </text>
        </g>

        {/* 3. CLICKABLE SUBSTATION & GENERATION NODES */}
        {/* NODE A: Bifacial Solar Array */}
        <g
          onClick={() => onSelectNode('solar')}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
        >
          <rect
            x="35"
            y="72"
            width="190"
            height="78"
            rx="14"
            fill="#0B1018"
            stroke={getNodeBorder('solar', '#10B981')}
            strokeWidth={selectedNodeId === 'solar' ? '2.4' : '1.4'}
          />
          <text x="50" y="94" fontSize="9" fontFamily="monospace" fontWeight="bold" fill="#FACC15">
            ☀ GENERATION • {campus.solarCapacityMw} MW CAP
          </text>
          <text x="50" y="113" fontSize="11.5" fontWeight="bold" fill="#F8FAFC">
            Bifacial Solar Array
          </text>
          <text x="50" y="133" fontSize="9.5" fontFamily="monospace" fill="#10B981">
            {nodeStates.solar.breakerClosed
              ? `${solarLiveMw.toFixed(1)} MW • 34.5kV`
              : 'BREAKER ISOLATED'}
          </text>
        </g>

        {/* NODE B: Wind / Hydro Generation */}
        <g
          onClick={() => onSelectNode('wind')}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
        >
          <rect
            x="35"
            y="282"
            width="190"
            height="78"
            rx="14"
            fill="#0B1018"
            stroke={getNodeBorder('wind', '#10B981')}
            strokeWidth={selectedNodeId === 'wind' ? '2.4' : '1.4'}
          />
          <text x="50" y="304" fontSize="9" fontFamily="monospace" fontWeight="bold" fill="#38BDF8">
            ⚡ RENEWABLE • {campus.windCapacityMw} MW CAP
          </text>
          <text x="50" y="323" fontSize="11.5" fontWeight="bold" fill="#F8FAFC">
            {campus.secondarySourceLabel}
          </text>
          <text x="50" y="343" fontSize="9.5" fontFamily="monospace" fill="#10B981">
            {nodeStates.wind.breakerClosed
              ? `${windLiveMw.toFixed(1)} MW • SYNCED`
              : 'BREAKER ISOLATED'}
          </text>
        </g>

        {/* NODE C: Central 345kV Solid-State Substation */}
        <g
          onClick={() => onSelectNode('substation')}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
        >
          <rect
            x="345"
            y="168"
            width="170"
            height="94"
            rx="16"
            fill="#0F172A"
            stroke={getNodeBorder('substation', '#FACC15')}
            strokeWidth={selectedNodeId === 'substation' ? '2.6' : '1.8'}
          />
          <text
            x="430"
            y="191"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="monospace"
            fontWeight="bold"
            fill="#FACC15"
          >
            SOLID-STATE BUS • {campus.baseFrequencyHz.toFixed(2)} Hz
          </text>
          <text
            x="430"
            y="212"
            textAnchor="middle"
            fontSize="12"
            fontWeight="bold"
            fill="#F8FAFC"
          >
            345kV Substation
          </text>
          <text
            x="430"
            y="231"
            textAnchor="middle"
            fontSize="9"
            fontFamily="monospace"
            fill="#38BDF8"
          >
            AI Autobidder Dispatch Core
          </text>
          <text
            x="430"
            y="249"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="monospace"
            fill={nodeStates.substation.breakerClosed ? '#10B981' : '#EF4444'}
          >
            {nodeStates.substation.breakerClosed ? '● ALL BUSBARS NOMINAL' : '▲ BUSBAR ISOLATED'}
          </text>
        </g>

        {/* NODE D: Megapack LFP Storage Bank */}
        <g
          onClick={() => onSelectNode('megapack')}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
        >
          <rect
            x="335"
            y="322"
            width="190"
            height="84"
            rx="14"
            fill="#0B1018"
            stroke={getNodeBorder('megapack', '#38BDF8')}
            strokeWidth={selectedNodeId === 'megapack' ? '2.4' : '1.6'}
          />
          <text
            x="430"
            y="343"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="monospace"
            fontWeight="bold"
            fill="#38BDF8"
          >
            BESS • {campus.megapackMwh} MWh LFP BANK
          </text>
          <text
            x="430"
            y="362"
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="bold"
            fill="#F8FAFC"
          >
            Megapack Storage Bank
          </text>
          {/* Mini SoC Bar inside SVG */}
          <rect x="355" y="372" width="150" height="6" rx="3" fill="#1E293B" />
          <rect
            x="355"
            y="372"
            width={Math.max(8, (socPct / 100) * 150)}
            height="6"
            rx="3"
            fill="#38BDF8"
          />
          <text
            x="430"
            y="395"
            textAnchor="middle"
            fontSize="9"
            fontFamily="monospace"
            fill="#10B981"
          >
            SoC {socPct.toFixed(1)}% • 93.4% RTE
          </text>
        </g>

        {/* NODE E: AI H100 Training Cluster */}
        <g
          onClick={() => onSelectNode('compute')}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
        >
          <rect
            x="635"
            y="72"
            width="190"
            height="78"
            rx="14"
            fill="#0B1018"
            stroke={getNodeBorder('compute', '#38BDF8')}
            strokeWidth={selectedNodeId === 'compute' ? '2.4' : '1.4'}
          />
          <text x="650" y="94" fontSize="9" fontFamily="monospace" fontWeight="bold" fill="#38BDF8">
            CRITICAL LOAD • TIER-4 UPS
          </text>
          <text x="650" y="113" fontSize="11.5" fontWeight="bold" fill="#F8FAFC">
            AI H100 Training Cluster
          </text>
          <text x="650" y="133" fontSize="9.5" fontFamily="monospace" fill="#10B981">
            {computeActive ? `${aiLoadMw.toFixed(1)} MW • 100% CFE` : 'FEED ISOLATED'}
          </text>
        </g>

        {/* NODE F: Wholesale Grid Export */}
        <g
          onClick={() => onSelectNode('interconnect')}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
        >
          <rect
            x="635"
            y="282"
            width="190"
            height="78"
            rx="14"
            fill="#0B1018"
            stroke={getNodeBorder('interconnect', '#FACC15')}
            strokeWidth={selectedNodeId === 'interconnect' ? '2.4' : '1.4'}
          />
          <text x="650" y="304" fontSize="9" fontFamily="monospace" fontWeight="bold" fill="#FACC15">
            MARKET TIE • {campus.regionMarket}
          </text>
          <text x="650" y="323" fontSize="11" fontWeight="bold" fill="#F8FAFC">
            {campus.interconnectLabel.slice(0, 24)}
          </text>
          <text x="650" y="343" fontSize="9.5" fontFamily="monospace" fill="#FACC15">
            {interconnectActive
              ? `${gridExportMw.toFixed(1)} MW EXPORT`
              : 'BREAKER OPEN / ISLAND'}
          </text>
        </g>

        {/* 4. TOP TELEMETRY STATUS BAR */}
        <g fontFamily="monospace" fontSize="10">
          <text x="24" y="25" fill="#10B981" fontWeight="bold">
            HELIOSGRID 345kV TOPOLOGY • {campus.name.toUpperCase()}
          </text>
          <text
            x="836"
            y="25"
            textAnchor="end"
            fill={isSurgeActive ? '#FACC15' : '#38BDF8'}
            fontWeight="bold"
          >
            {isSurgeActive
              ? '⚡ PEAK-PRICE SURGE DISPATCH ACTIVE'
              : '● CLICK ANY NODE TO INSPECT SUBSTATION'}
          </text>
        </g>
      </svg>

      {/* Bottom Topology Flow Legend */}
      <div className="px-4 py-2.5 bg-[#090D16] border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
            <span>Renewable Generation</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
            <span>Megapack BESS &amp; AI UPS</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 inline-block" />
            <span>Wholesale Spot Export</span>
          </span>
        </div>

        <span className="text-[11px] font-mono text-emerald-400">
          Sub-Cycle 4ms Island Transfer Ready
        </span>
      </div>
    </div>
  );
}

// ============================================================================
// 4. 24-HOUR DUCK-CURVE GENERATION, MEGAPACK ARBITRAGE & REVENUE SVG CHART
// ============================================================================
function DuckCurveArbitrageChart({
  hourlySeries,
  hoverHour,
  setHoverHour,
  isDaylightUI
}) {
  const W = 780;
  const H = 310;
  const padL = 56;
  const padR = 54;
  const padT = 28;
  const padB = 40;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxMw = Math.max(250, ...hourlySeries.map((d) => Math.max(d.renewableMw, d.aiLoadMw + 60)));
  const maxPrice = Math.max(200, ...hourlySeries.map((d) => d.spotPrice));

  const getX = (hr) => padL + (hr / 23) * plotW;
  const getMwY = (mw) => padT + ((maxMw - mw) / maxMw) * plotH;
  const getPriceY = (price) => padT + ((maxPrice - price) / maxPrice) * plotH;

  const renewablePoints = hourlySeries
    .map((d) => `${getX(d.hour).toFixed(1)},${getMwY(d.renewableMw).toFixed(1)}`)
    .join(' ');

  const aiLoadPoints = hourlySeries
    .map((d) => `${getX(d.hour).toFixed(1)},${getMwY(d.aiLoadMw).toFixed(1)}`)
    .join(' ');

  const spotPricePoints = hourlySeries
    .map((d) => `${getX(d.hour).toFixed(1)},${getPriceY(d.spotPrice).toFixed(1)}`)
    .join(' ');

  const activePoint = hourlySeries[hoverHour] || hourlySeries[18];

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const clampedX = Math.max(padL, Math.min(W - padR, relX));
    const hr = Math.round(((clampedX - padL) / plotW) * 23);
    setHoverHour(Math.max(0, Math.min(23, hr)));
  };

  return (
    <div
      className={`w-full rounded-2xl border p-4 ${
        isDaylightUI ? 'bg-white border-slate-200' : 'bg-[#080B12] border-slate-800'
      }`}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto block select-none cursor-crosshair"
        onMouseMove={handleMouseMove}
        role="img"
        aria-label="24-Hour Duck-Curve Renewable Generation, Megapack Charge Discharge and Arbitrage Revenue"
      >
        {/* Horizontal Grid & Left MW Axis */}
        {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
          const y = padT + t * plotH;
          const mwVal = Math.round(maxMw * (1 - t));
          const priceVal = Math.round(maxPrice * (1 - t));
          return (
            <g key={idx}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke={isDaylightUI ? '#E2E8F0' : '#1E293B'}
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fontSize="9"
                fontFamily="monospace"
                fill="#10B981"
              >
                {mwVal}MW
              </text>
              <text
                x={W - padR + 8}
                y={y + 3.5}
                textAnchor="start"
                fontSize="9"
                fontFamily="monospace"
                fill="#FACC15"
              >
                ${priceVal}
              </text>
            </g>
          );
        })}

        {/* Megapack Charge (negative bar below baseline) / Discharge (positive bar above baseline) */}
        {hourlySeries.map((d) => {
          const x = getX(d.hour);
          const zeroY = padT + plotH * 0.72;
          const barH = Math.min(plotH * 0.26, (Math.abs(d.batteryMw) / maxMw) * plotH * 1.15);
          const isDischarge = d.batteryMw >= 0;
          return (
            <rect
              key={d.hour}
              x={x - 6}
              y={isDischarge ? zeroY - barH : zeroY}
              width="12"
              height={Math.max(2, barH)}
              rx="2"
              fill={
                isDischarge
                  ? 'rgba(56, 189, 248, 0.35)'
                  : 'rgba(16, 185, 129, 0.28)'
              }
            />
          );
        })}

        {/* Renewable Duck-Curve Generation (Emerald) */}
        <polyline
          fill="none"
          stroke="#10B981"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={renewablePoints}
        />

        {/* AI Compute Baseload (Cyan Dashed) */}
        <polyline
          fill="none"
          stroke="#38BDF8"
          strokeWidth="2.2"
          strokeDasharray="5 4"
          points={aiLoadPoints}
        />

        {/* Wholesale Spot Price $/MWh (Solar Gold) */}
        <polyline
          fill="none"
          stroke="#FACC15"
          strokeWidth="2.4"
          strokeLinecap="round"
          points={spotPricePoints}
        />

        {/* X-Axis Hour Labels */}
        {[0, 4, 8, 12, 16, 19, 23].map((hr) => (
          <text
            key={hr}
            x={getX(hr)}
            y={H - 14}
            textAnchor="middle"
            fontSize="9.5"
            fontFamily="monospace"
            fill={isDaylightUI ? '#475569' : '#94A3B8'}
          >
            {String(hr).padStart(2, '0')}:00
          </text>
        ))}

        {/* Interactive Hover Crosshair */}
        {activePoint && (
          <g pointerEvents="none">
            <line
              x1={getX(activePoint.hour)}
              y1={padT}
              x2={getX(activePoint.hour)}
              y2={padT + plotH}
              stroke="#FACC15"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
            <circle
              cx={getX(activePoint.hour)}
              cy={getMwY(activePoint.renewableMw)}
              r="4.5"
              fill="#10B981"
              stroke="#05080C"
              strokeWidth="1.5"
            />
            <circle
              cx={getX(activePoint.hour)}
              cy={getPriceY(activePoint.spotPrice)}
              r="4.5"
              fill="#FACC15"
              stroke="#05080C"
              strokeWidth="1.5"
            />
          </g>
        )}
      </svg>

      {/* Hover Crosshair Telemetry Readout Strip */}
      <div className="mt-2 pt-2.5 border-t border-slate-800/30 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono font-bold text-yellow-400">
            [{String(activePoint.hour).padStart(2, '0')}:00]
          </span>
          <span className="text-emerald-500 font-semibold">
            Gen: {activePoint.renewableMw.toFixed(0)} MW
          </span>
          <span className="text-sky-400 font-semibold">
            Megapack:{' '}
            {activePoint.batteryMw >= 0
              ? `+${activePoint.batteryMw.toFixed(0)} MW Disch`
              : `${activePoint.batteryMw.toFixed(0)} MW Chg`}
          </span>
          <span className="text-yellow-400 font-semibold">
            Spot: ${activePoint.spotPrice}/MWh
          </span>
        </div>

        <span className="font-mono text-[11px] font-bold text-emerald-400">
          Hourly Arbitrage: {formatCurrency(activePoint.hourlyProfit)}
        </span>
      </div>
    </div>
  );
}

// ============================================================================
// 5. MAIN APPLICATION COMPONENT: HELIOSGRID OS
// ============================================================================
export default function App() {
  const initialStored = useMemo(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          themeMode: parsed.themeMode === 'daylight' ? 'daylight' : 'dark',
          selectedCampusId: MICROGRID_CAMPUSES.some((c) => c.id === parsed.selectedCampusId)
            ? parsed.selectedCampusId
            : 'west-texas',
          gridMode: GRID_MODES.some((m) => m.id === parsed.gridMode)
            ? parsed.gridMode
            : 'autobidder',
          nodeStates: parsed.nodeStates || INITIAL_NODE_STATES,
          megapackCapacityMwh:
            typeof parsed.megapackCapacityMwh === 'number' ? parsed.megapackCapacityMwh : 480,
          peakSpotPrice:
            typeof parsed.peakSpotPrice === 'number' ? parsed.peakSpotPrice : 412,
          aiBaseloadMw:
            typeof parsed.aiBaseloadMw === 'number' ? parsed.aiBaseloadMw : 120,
          oversizeRatio:
            typeof parsed.oversizeRatio === 'number' ? parsed.oversizeRatio : 1.6
        };
      }
    } catch {
      // Fallback cleanly
    }
    return {
      themeMode: 'dark',
      selectedCampusId: 'west-texas',
      gridMode: 'autobidder',
      nodeStates: INITIAL_NODE_STATES,
      megapackCapacityMwh: 480,
      peakSpotPrice: 412,
      aiBaseloadMw: 120,
      oversizeRatio: 1.6
    };
  }, []);

  // Top Grid Control Header & Navigation State
  const [activeTab, setActiveTab] = useState('topology'); // 'topology' | 'roi' | 'cfe' | 'ppa'
  const [themeMode, setThemeMode] = useState(initialStored.themeMode);
  const [selectedCampusId, setSelectedCampusId] = useState(initialStored.selectedCampusId);
  const [isSurgeActive, setIsSurgeActive] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [toastBanner, setToastBanner] = useState('');

  // Module 1: High-Voltage Microgrid Topology & Autobidder Stream
  const [gridMode, setGridMode] = useState(initialStored.gridMode);
  const [isFlowPlaying, setIsFlowPlaying] = useState(true);
  const [nodeStates, setNodeStates] = useState(initialStored.nodeStates);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [arbitrageBids, setArbitrageBids] = useState(INITIAL_ARBITRAGE_BIDS);
  const [bonusArbitrageProfit, setBonusArbitrageProfit] = useState(0);

  // Module 2: 24-Hour Megapack Arbitrage & Peak-Shaving Simulator
  const [megapackCapacityMwh, setMegapackCapacityMwh] = useState(
    initialStored.megapackCapacityMwh
  );
  const [peakSpotPrice, setPeakSpotPrice] = useState(initialStored.peakSpotPrice);
  const [aiBaseloadMw, setAiBaseloadMw] = useState(initialStored.aiBaseloadMw);
  const [oversizeRatio, setOversizeRatio] = useState(initialStored.oversizeRatio);
  const [hoverHour, setHoverHour] = useState(18);

  // Module 3: AI Compute Workload Shifting & 24/7 CFE Matrix
  const [llmCheckpointShiftPct, setLlmCheckpointShiftPct] = useState(65);
  const [batchInferenceShiftPct, setBatchInferenceShiftPct] = useState(50);
  const [chillerPreCoolShiftPct, setChillerPreCoolShiftPct] = useState(70);
  const [selectedCfeHour, setSelectedCfeHour] = useState(13);

  // Module 4: Corporate PPA Contracts, REC Certificates & Asset Ledger
  const [ppaStatusFilter, setPpaStatusFilter] = useState('All');
  const [ppaSearch, setPpaSearch] = useState('');
  const [isFeasibilityModalOpen, setIsFeasibilityModalOpen] = useState(false);
  const [feasibilityForm, setFeasibilityForm] = useState({
    orgName: '',
    contactEmail: '',
    targetLoadMw: '150 MW AI Campus + 300 MWh Megapack',
    interconnectRegion: 'ERCOT West Hub (Texas)'
  });
  const [feasibilitySubmitted, setFeasibilitySubmitted] = useState(false);

  // Persist user telemetry preferences in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          themeMode,
          selectedCampusId,
          gridMode,
          nodeStates,
          megapackCapacityMwh,
          peakSpotPrice,
          aiBaseloadMw,
          oversizeRatio
        })
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [
    themeMode,
    selectedCampusId,
    gridMode,
    nodeStates,
    megapackCapacityMwh,
    peakSpotPrice,
    aiBaseloadMw,
    oversizeRatio
  ]);

  // Auto-clear toast banner
  useEffect(() => {
    if (!toastBanner) return;
    const t = setTimeout(() => setToastBanner(''), 3400);
    return () => clearTimeout(t);
  }, [toastBanner]);

  const isDaylightUI = themeMode === 'daylight';

  const currentCampus = useMemo(
    () =>
      MICROGRID_CAMPUSES.find((c) => c.id === selectedCampusId) || MICROGRID_CAMPUSES[0],
    [selectedCampusId]
  );

  // ==========================================================================
  // LIVE MICROGRID POWER FLOW & ARBITRAGE TELEMETRY CALCULATIONS
  // ==========================================================================
  const gridTelemetry = useMemo(() => {
    const solarScale = oversizeRatio / 1.6;
    const solarLiveMw = nodeStates.solar.breakerClosed
      ? Number((currentCampus.solarCapacityMw * 0.91 * solarScale).toFixed(1))
      : 0;
    const windLiveMw = nodeStates.wind.breakerClosed
      ? Number((currentCampus.windCapacityMw * 0.91 * solarScale).toFixed(1))
      : 0;

    const totalRenewableMw = Number((solarLiveMw + windLiveMw).toFixed(1));

    const aiLoadMw =
      nodeStates.compute.breakerClosed && nodeStates.substation.breakerClosed
        ? aiBaseloadMw
        : 0;

    const manualDischargeBoost = nodeStates.megapack.boostActive ? 45 : 0;
    const surgeDischargeBoost = isSurgeActive ? 55 : 0;

    let batteryMw = 0;
    if (nodeStates.megapack.breakerClosed && nodeStates.substation.breakerClosed) {
      if (gridMode === 'max-charge' && !isSurgeActive) {
        batteryMw = Math.min(140, Math.max(40, totalRenewableMw - aiLoadMw));
      } else if (gridMode === 'islanded') {
        batteryMw = Math.max(25, aiLoadMw - totalRenewableMw + 20);
      } else {
        batteryMw = Math.min(
          Math.round(megapackCapacityMwh * 0.35),
          82 + manualDischargeBoost + surgeDischargeBoost
        );
      }
    }

    const netAvailableMw =
      gridMode === 'max-charge' && !isSurgeActive
        ? Math.max(0, totalRenewableMw - aiLoadMw - batteryMw)
        : Math.max(0, totalRenewableMw + batteryMw - aiLoadMw);

    const gridExportMw =
      nodeStates.interconnect.breakerClosed &&
      nodeStates.substation.breakerClosed &&
      gridMode !== 'islanded'
        ? Number(netAvailableMw.toFixed(1))
        : 0;

    const effectiveCapacityMwh = megapackCapacityMwh;
    const socPct = Number(
      Math.min(
        98.5,
        Math.max(
          42.0,
          currentCampus.baseSocPct +
            (gridMode === 'max-charge' ? 4.8 : isSurgeActive ? -4.2 : 0)
        )
      ).toFixed(1)
    );
    const storedMwh = Math.round((socPct / 100) * effectiveCapacityMwh);

    const activeSpotPrice = isSurgeActive
      ? Math.max(840, Math.round(peakSpotPrice * 1.95))
      : peakSpotPrice;

    const base24hArbitrage =
      (megapackCapacityMwh / 480) *
        (activeSpotPrice / 412) *
        68420 *
        (gridMode === 'islanded' ? 0.42 : 1.0) +
      bonusArbitrageProfit;

    const shiftFactor =
      (llmCheckpointShiftPct + batchInferenceShiftPct + chillerPreCoolShiftPct) / 300;
    const cfeScorePct = Number(
      Math.min(99.8, currentCampus.baseCfePct + shiftFactor * 4.6).toFixed(1)
    );

    const carbonIntensityG = Math.max(
      4,
      Math.round(currentCampus.baseCarbonIntensity * (1.28 - shiftFactor * 0.55))
    );

    return {
      solarLiveMw,
      windLiveMw,
      totalRenewableMw,
      aiLoadMw,
      batteryMw,
      gridExportMw,
      effectiveCapacityMwh,
      socPct,
      storedMwh,
      activeSpotPrice,
      base24hArbitrage,
      cfeScorePct,
      carbonIntensityG
    };
  }, [
    aiBaseloadMw,
    batchInferenceShiftPct,
    bonusArbitrageProfit,
    chillerPreCoolShiftPct,
    currentCampus,
    gridMode,
    isSurgeActive,
    llmCheckpointShiftPct,
    megapackCapacityMwh,
    nodeStates,
    oversizeRatio,
    peakSpotPrice
  ]);

  // ==========================================================================
  // MODULE 2: 24-HOUR DUCK-CURVE & MEGAPACK ARBITRAGE SERIES
  // ==========================================================================
  const hourlyDuckSeries = useMemo(() => {
    const baseGenPeak =
      (currentCampus.solarCapacityMw + currentCampus.windCapacityMw) * (oversizeRatio / 1.6);

    const rows = [];
    for (let hr = 0; hr < 24; hr++) {
      // Solar bell curve peaking at 13:00 + steady evening/night wind/hydro
      const solarCurve =
        hr >= 6 && hr <= 19
          ? Math.sin(((hr - 6) / 13) * Math.PI) * baseGenPeak * 0.85
          : 0;
      const windBase = baseGenPeak * 0.34 * (0.88 + 0.18 * Math.cos((hr / 24) * Math.PI * 2));
      const renewableMw = Math.round(solarCurve + windBase);

      // Wholesale spot price curve ($/MWh): low midday duck-curve trough, high 17:00-21:00 evening peak
      const eveningPeakFactor =
        hr >= 16 && hr <= 21
          ? Math.sin(((hr - 15) / 6) * Math.PI)
          : 0.18;
      const middayDip = hr >= 10 && hr <= 15 ? 0.35 : 1.0;
      const spotPrice = Math.max(
        18,
        Math.round(
          (48 + (peakSpotPrice - 48) * eveningPeakFactor) * middayDip
        )
      );

      // Megapack charges during low-price solar surplus (10-15), discharges during evening peak (17-21)
      const maxPowerMw = Math.round(megapackCapacityMwh * 0.45);
      let batteryMw = 0;
      if (hr >= 10 && hr <= 15) {
        batteryMw = -Math.min(maxPowerMw, Math.max(30, renewableMw - aiBaseloadMw));
      } else if (hr >= 17 && hr <= 21) {
        batteryMw = Math.min(maxPowerMw, Math.round(megapackCapacityMwh * 0.24));
      } else if (hr === 7 || hr === 8) {
        batteryMw = Math.round(maxPowerMw * 0.25);
      }

      const hourlyProfit =
        batteryMw > 0
          ? batteryMw * (spotPrice - 24)
          : Math.abs(batteryMw) * 14; // Curtailment capture credit

      rows.push({
        hour: hr,
        renewableMw,
        aiLoadMw: aiBaseloadMw,
        batteryMw,
        spotPrice,
        hourlyProfit
      });
    }
    return rows;
  }, [aiBaseloadMw, currentCampus, megapackCapacityMwh, oversizeRatio, peakSpotPrice]);

  const annualSimulatorMetrics = useMemo(() => {
    const dailyProfit = hourlyDuckSeries.reduce((acc, r) => acc + r.hourlyProfit, 0);
    const annualArbitrageUsd = dailyProfit * 365;
    const capexEstimate = megapackCapacityMwh * 285000;
    const projectIrrPct = Number(
      Math.min(34.5, Math.max(11.2, (annualArbitrageUsd / capexEstimate) * 100 * 1.15)).toFixed(1)
    );
    const peakShavingSavings = Math.round(aiBaseloadMw * 14200 * (megapackCapacityMwh / 480));
    return {
      dailyProfit,
      annualArbitrageUsd,
      projectIrrPct,
      peakShavingSavings
    };
  }, [aiBaseloadMw, hourlyDuckSeries, megapackCapacityMwh]);

  // ==========================================================================
  // MODULE 3: 24/7 CARBON-FREE ENERGY HOURLY HEATMAP MATRIX
  // ==========================================================================
  const cfeHourlyMatrix = useMemo(() => {
    const shiftBoost =
      (llmCheckpointShiftPct * 0.4 +
        batchInferenceShiftPct * 0.35 +
        chillerPreCoolShiftPct * 0.25) /
      100;

    return Array.from({ length: 24 }, (_, hr) => {
      const isSolarPeak = hr >= 10 && hr <= 16;
      const baseMatch = isSolarPeak
        ? 100
        : hr >= 7 && hr <= 19
        ? 91
        : 76;
      const adjustedMatch = Math.min(
        100,
        Math.round(baseMatch + (100 - baseMatch) * shiftBoost * 0.85)
      );
      const shiftedLoadMw = isSolarPeak
        ? Math.round(aiBaseloadMw * (1 + shiftBoost * 0.28))
        : Math.round(aiBaseloadMw * (1 - shiftBoost * 0.24));
      return {
        hour: hr,
        matchPct: adjustedMatch,
        shiftedLoadMw,
        isSolarPeak
      };
    });
  }, [
    aiBaseloadMw,
    batchInferenceShiftPct,
    chillerPreCoolShiftPct,
    llmCheckpointShiftPct
  ]);

  // ==========================================================================
  // MODULE 4: FILTERED PPA & ASSET LEDGER
  // ==========================================================================
  const filteredPpas = useMemo(() => {
    return PPA_AND_ASSET_LEDGER.filter((row) => {
      const matchesStatus = ppaStatusFilter === 'All' || row.status === ppaStatusFilter;
      const q = ppaSearch.trim().toLowerCase();
      const matchesQuery =
        !q ||
        row.id.toLowerCase().includes(q) ||
        row.counterparty.toLowerCase().includes(q) ||
        row.assetSpec.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [ppaSearch, ppaStatusFilter]);

  // ==========================================================================
  // INTERACTION HANDLERS
  // ==========================================================================
  const handleTriggerPeakSurge = () => {
    setIsSurgeActive(true);
    setGridMode('autobidder');
    const surgeRev = Math.round(24800 + Math.random() * 9500);
    setBonusArbitrageProfit((prev) => prev + surgeRev);
    const newBid = {
      id: `BID-${Math.floor(9500 + Math.random() * 499)}`,
      title: `${currentCampus.regionMarket} Scarcity Surge`,
      subtitle: `Autobidder discharged 138 MW Megapack @ $${Math.max(
        840,
        Math.round(peakSpotPrice * 1.95)
      )}/MWh`,
      spotPrice: Math.max(840, Math.round(peakSpotPrice * 1.95)),
      revenueDelta: surgeRev,
      timestamp: 'LIVE NOW',
      type: 'Peak Discharge'
    };
    setArbitrageBids((prev) => [newBid, ...prev.slice(0, 5)]);
    setToastBanner(
      `Peak-Price Surge executed: +${formatCurrency(surgeRev)} wholesale arbitrage captured`
    );
  };

  const handleDispatchNodeDischarge = (nodeId) => {
    setNodeStates((prev) => ({
      ...prev,
      [nodeId]: {
        ...prev[nodeId],
        breakerClosed: true,
        boostActive: !prev[nodeId].boostActive
      }
    }));
    setBonusArbitrageProfit((prev) => prev + 6400);
    setToastBanner(
      `${nodeStates[nodeId]?.name} priority dispatch toggled (+45 MW grid discharge)`
    );
  };

  const handleToggleBreaker = (nodeId) => {
    const nextClosed = !nodeStates[nodeId]?.breakerClosed;
    setNodeStates((prev) => ({
      ...prev,
      [nodeId]: {
        ...prev[nodeId],
        breakerClosed: nextClosed
      }
    }));
    setToastBanner(
      `${nodeStates[nodeId]?.name} breaker ${nextClosed ? 'CLOSED (Online)' : 'ISOLATED (Open)'}`
    );
  };

  const applySimulatorPreset = (preset) => {
    if (preset === 'heatwave') {
      setMegapackCapacityMwh(720);
      setPeakSpotPrice(890);
      setAiBaseloadMw(150);
      setOversizeRatio(1.9);
    } else if (preset === 'baseload') {
      setMegapackCapacityMwh(540);
      setPeakSpotPrice(360);
      setAiBaseloadMw(200);
      setOversizeRatio(2.2);
    } else if (preset === 'storm') {
      setMegapackCapacityMwh(900);
      setPeakSpotPrice(520);
      setAiBaseloadMw(110);
      setOversizeRatio(1.5);
      setGridMode('islanded');
    }
  };

  const handleExportAuditCsv = () => {
    const rows = [
      ['HELIOSGRID OS — MICROGRID TELEMETRY & 24/7 CARBON-FREE ENERGY AUDIT'],
      ['Microgrid Campus', currentCampus.shortLabel],
      ['Grid Operating Mode', gridMode.toUpperCase()],
      ['Net Renewable Generation', `${gridTelemetry.totalRenewableMw} MW`],
      ['Megapack Fleet Reserve', `${gridTelemetry.storedMwh} / ${gridTelemetry.effectiveCapacityMwh} MWh (${gridTelemetry.socPct}%)`],
      ['24h Autobidder Arbitrage Profit', formatCurrency(gridTelemetry.base24hArbitrage)],
      ['24/7 Carbon-Free Energy Score', `${gridTelemetry.cfeScorePct}% (${gridTelemetry.carbonIntensityG} gCO2/kWh)`],
      [],
      ['Contract / Asset ID', 'Counterparty / Pool', 'Hardware & PPA Specification', 'Capacity', 'Strike / Spot Price', 'REC Verification', 'Status'],
      ...PPA_AND_ASSET_LEDGER.map((r) => [
        r.id,
        `"${r.counterparty.replace(/"/g, '""')}"`,
        `"${r.assetSpec.replace(/"/g, '""')}"`,
        r.capacityMw,
        `"${r.strikePrice.replace(/"/g, '""')}"`,
        `"${r.recStatus.replace(/"/g, '""')}"`,
        r.status
      ])
    ];

    const csvText = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HeliosGrid-${currentCampus.code}-TelemetryAudit.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setToastBanner('Grid Telemetry & Carbon Audit (.CSV) exported');
  };

  const handleFeasibilitySubmit = (e) => {
    e.preventDefault();
    setFeasibilitySubmitted(true);
    setToastBanner(`Microgrid Feasibility Study queued for ${feasibilityForm.orgName}`);
  };

  const selectedNode = selectedNodeId ? nodeStates[selectedNodeId] : null;
  const activeCfeCell = cfeHourlyMatrix[selectedCfeHour] || cfeHourlyMatrix[13];

  // Theme Styling Helpers
  const pageBg = isDaylightUI ? 'bg-[#F8FAFC] text-slate-900' : 'bg-[#05080C] text-slate-100';
  const headerBg = isDaylightUI
    ? 'bg-white/95 border-slate-200'
    : 'bg-[#05080C]/90 border-slate-800/90';
  const cardBg = isDaylightUI
    ? 'bg-white border-slate-200 shadow-sm'
    : 'bg-[#0B1018] border-slate-800/90 shadow-xl';
  const subPanelBg = isDaylightUI
    ? 'bg-slate-50 border-slate-200'
    : 'bg-[#080B12] border-slate-800/80';
  const mutedText = isDaylightUI ? 'text-slate-500' : 'text-slate-400';

  return (
    <div
      className={`min-h-screen w-full transition-colors duration-300 overflow-x-hidden flex flex-col ${pageBg}`}
    >
      {/* Toast Feedback Banner */}
      {toastBanner && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-emerald-500 text-slate-950 text-xs sm:text-sm font-bold shadow-2xl flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{toastBanner}</span>
        </div>
      )}

      {/* ====================================================================
          TOP GRID CONTROL HEADER BAR
         ==================================================================== */}
      <header className={`sticky top-0 z-30 w-full border-b backdrop-blur-xl ${headerBg}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand Crest + Microgrid Campus Selector */}
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <div
                className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
                  isDaylightUI
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-600'
                    : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                }`}
              >
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <span className="font-bold text-sm sm:text-base tracking-tight block leading-none">
                  HeliosGrid OS
                </span>
                <span
                  className={`text-[10px] uppercase tracking-[0.2em] font-semibold ${mutedText}`}
                >
                  AI Microgrid &amp; Megapack Autobidder
                </span>
              </div>
            </div>

            <select
              aria-label="Select Microgrid Campus"
              value={selectedCampusId}
              onChange={(e) => {
                setSelectedCampusId(e.target.value);
                setIsSurgeActive(false);
              }}
              className={`pl-3 pr-8 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer focus:outline-none ${
                isDaylightUI
                  ? 'bg-slate-100 border-slate-300 text-slate-800 hover:border-emerald-500'
                  : 'bg-[#0B1018] border-slate-700 text-slate-100 hover:border-emerald-500/60'
              }`}
            >
              {MICROGRID_CAMPUSES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortLabel}
                </option>
              ))}
            </select>
          </div>

          {/* Right: Trigger Peak-Price Surge, Daylight/Dark Toggle & ? Guide */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTriggerPeakSurge}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-yellow-400 hover:bg-yellow-300 text-slate-950 shadow-md shadow-yellow-400/20 flex items-center gap-1.5 transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Trigger Peak-Price Surge</span>
            </button>

            <button
              type="button"
              onClick={() => setThemeMode((t) => (t === 'dark' ? 'daylight' : 'dark'))}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition cursor-pointer ${
                isDaylightUI
                  ? 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800'
                  : 'bg-[#0B1018] border-slate-700 text-slate-200 hover:border-slate-500'
              }`}
            >
              {isDaylightUI ? (
                <>
                  <Moon className="w-3.5 h-3.5 text-sky-400" />
                  <span className="hidden sm:inline">Control Obsidian</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-yellow-400" />
                  <span className="hidden sm:inline">Control Room Daylight</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsGuideOpen(true)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition cursor-pointer ${
                isDaylightUI
                  ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                  : 'bg-[#0B1018] border-slate-700 text-slate-200 hover:border-slate-500'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5 text-sky-400" />
              <span>? Guide</span>
            </button>
          </div>
        </div>

        {/* 4 Core Navigation Pills */}
        <div
          className={`border-t ${
            isDaylightUI
              ? 'border-slate-200/80 bg-slate-50/90'
              : 'border-slate-800/80 bg-[#080B12]/90'
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center gap-2">
            {[
              { id: 'topology', label: '01. Live Microgrid Flow', icon: Zap },
              { id: 'roi', label: '02. Autobidder ROI Sim', icon: Gauge },
              { id: 'cfe', label: '03. AI Compute Load-Shift', icon: Cpu },
              { id: 'ppa', label: '04. PPA & Carbon Ledger', icon: Leaf }
            ].map((tab) => {
              const IconComp = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                    isActive
                      ? 'bg-emerald-500 text-slate-950 font-bold shadow-md shadow-emerald-500/20'
                      : isDaylightUI
                      ? 'text-slate-600 hover:bg-slate-200/70'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  <IconComp className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* ====================================================================
          MAIN MICROGRID COMMAND WORKSPACE
         ==================================================================== */}
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 flex-1 flex flex-col gap-5">
        {/* TOP 4 LIVE ENERGY KPI CARDS */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* KPI 1: Net Renewable Generation */}
          <div className={`rounded-2xl p-4 border ${cardBg}`}>
            <div className="flex items-center justify-between mb-1.5">
              <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
                Net Renewable Generation
              </span>
              <Sun className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-emerald-500">
              {gridTelemetry.totalRenewableMw.toFixed(1)} MW Live
            </p>
            <p className={`text-xs font-medium mt-1 ${mutedText}`}>
              {gridTelemetry.cfeScorePct}% Carbon-Free CFE
            </p>
          </div>

          {/* KPI 2: Megapack Fleet Reserve */}
          <div className={`rounded-2xl p-4 border ${cardBg}`}>
            <div className="flex items-center justify-between mb-1.5">
              <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
                Megapack Fleet Reserve
              </span>
              <BatteryCharging className="w-4 h-4 text-sky-400" />
            </div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-sky-400">
              {gridTelemetry.storedMwh} / {gridTelemetry.effectiveCapacityMwh} MWh
            </p>
            <p className={`text-xs font-medium mt-1 ${mutedText}`}>
              {gridTelemetry.socPct}% State of Charge
            </p>
          </div>

          {/* KPI 3: Autobidder Arbitrage Profit */}
          <div className={`rounded-2xl p-4 border ${cardBg}`}>
            <div className="flex items-center justify-between mb-1.5">
              <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
                Autobidder Arbitrage Profit
              </span>
              <DollarSign className="w-4 h-4 text-yellow-400" />
            </div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-yellow-400">
              {formatCurrency(gridTelemetry.base24hArbitrage)} / 24h
            </p>
            <p className="text-xs text-emerald-500 font-medium mt-1">
              ${gridTelemetry.activeSpotPrice}/MWh Peak Spot
            </p>
          </div>

          {/* KPI 4: Grid Frequency & Uptime */}
          <div className={`rounded-2xl p-4 border ${cardBg}`}>
            <div className="flex items-center justify-between mb-1.5">
              <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
                Grid Frequency &amp; Uptime
              </span>
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight">
              {currentCampus.baseFrequencyHz.toFixed(2)} Hz Locked
            </p>
            <p className="text-xs text-sky-400 font-medium mt-1">
              {currentCampus.baseUpsSyncPct}% AI UPS Sync
            </p>
          </div>
        </section>

        {/* ==================================================================
            MODULE 1: HIGH-VOLTAGE MICROGRID TOPOLOGY & AUTOBIDDER STREAM
           ================================================================== */}
        {activeTab === 'topology' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left/Center (8 Cols): Interactive High-Voltage SVG & Mode Switcher */}
            <div className="lg:col-span-8 flex flex-col gap-4">
              <div className={`rounded-3xl p-4 sm:p-5 border ${cardBg}`}>
                {/* Grid Mode Switcher & Play/Pause Power Flow Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {GRID_MODES.map((mode) => {
                      const isActive = gridMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => {
                            setGridMode(mode.id);
                            if (mode.id !== 'autobidder') setIsSurgeActive(false);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                            isActive
                              ? 'bg-emerald-500 border-emerald-400 text-slate-950 font-bold shadow-md shadow-emerald-500/20'
                              : isDaylightUI
                              ? 'bg-slate-100 border-slate-300 text-slate-800 hover:border-emerald-500'
                              : 'bg-[#080B12] border-slate-700 text-slate-200 hover:border-emerald-500/60'
                          }`}
                        >
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsFlowPlaying((p) => !p)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition cursor-pointer ${
                      isDaylightUI
                        ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                        : 'bg-[#080B12] border-slate-700 text-slate-200 hover:border-sky-400'
                    }`}
                  >
                    {isFlowPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5 text-yellow-400" />
                        <span>Pause Power Flow</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Play Power Flow</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Interactive SVG Power-Grid Flow Diagram */}
                <MicrogridTopologySVG
                  campus={currentCampus}
                  gridMode={gridMode}
                  nodeStates={nodeStates}
                  selectedNodeId={selectedNodeId}
                  onSelectNode={(id) => setSelectedNodeId(id)}
                  solarLiveMw={gridTelemetry.solarLiveMw}
                  windLiveMw={gridTelemetry.windLiveMw}
                  batteryMw={gridTelemetry.batteryMw}
                  aiLoadMw={gridTelemetry.aiLoadMw}
                  gridExportMw={gridTelemetry.gridExportMw}
                  socPct={gridTelemetry.socPct}
                  isFlowPlaying={isFlowPlaying}
                  isSurgeActive={isSurgeActive}
                  isDaylightUI={isDaylightUI}
                />

                {/* Quick Substation Node Selector Pills */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                  <span className={`text-[11px] font-semibold ${mutedText}`}>
                    Inspect Substation Node:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.values(nodeStates).map((node) => (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setSelectedNodeId(node.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                          selectedNodeId === node.id
                            ? 'bg-yellow-400 border-yellow-300 text-slate-950 font-bold'
                            : !node.breakerClosed
                            ? 'bg-rose-500/15 border-rose-500/40 text-rose-500'
                            : `${subPanelBg} hover:border-sky-400/50`
                        }`}
                      >
                        {node.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right (4 Cols): Live Wholesale Energy Arbitrage Stream */}
            <div className={`lg:col-span-4 rounded-3xl p-5 border flex flex-col gap-3 ${cardBg}`}>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-yellow-400">
                    Autobidder Algorithmic Dispatch
                  </span>
                  <h2 className="text-base font-bold mt-0.5">Live Wholesale Arbitrage Stream</h2>
                </div>
                <Activity className="w-4 h-4 text-emerald-500" />
              </div>

              <div className="space-y-2.5 max-h-[455px] overflow-y-auto pr-1">
                {arbitrageBids.map((bid) => (
                  <div
                    key={bid.id}
                    className={`p-3.5 rounded-2xl border transition ${subPanelBg}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{bid.title}</span>
                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-500/15 border border-emerald-500/40 text-emerald-500 shrink-0">
                        +{formatCurrency(bid.revenueDelta)}
                      </span>
                    </div>

                    <p className={`text-[11px] mt-1 leading-relaxed ${mutedText}`}>
                      {bid.subtitle}
                    </p>

                    <div
                      className={`flex items-center justify-between text-[10px] font-mono mt-2 ${mutedText}`}
                    >
                      <span>{bid.timestamp}</span>
                      <span className="text-yellow-400 font-semibold">
                        ${bid.spotPrice}/MWh • {bid.type}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ==================================================================
            MODULE 2: 24-HOUR MEGAPACK ARBITRAGE & PEAK-SHAVING SIMULATOR
           ================================================================== */}
        {activeTab === 'roi' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left (5 Cols): Presets & 4 Energy Trading Sliders */}
            <div className={`lg:col-span-5 rounded-3xl p-5 border flex flex-col gap-5 ${cardBg}`}>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-500">
                    Autobidder Trading &amp; BESS Sizing Lab
                  </span>
                  <Sliders className="w-4 h-4 text-emerald-500" />
                </div>

                {/* 3 One-Click Scenario Presets */}
                <div className="grid grid-cols-3 gap-2 mt-3">
                  {[
                    { id: 'heatwave', label: 'Summer Heatwave Spike' },
                    { id: 'baseload', label: '24/7 AI Baseload' },
                    { id: 'storm', label: 'Storm Island Resilience' }
                  ].map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applySimulatorPreset(preset.id)}
                      className={`py-2 px-2.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${
                        isDaylightUI
                          ? 'bg-slate-100 border-slate-300 text-slate-800 hover:border-emerald-500 hover:bg-emerald-50'
                          : 'bg-[#080B12] border-slate-700 text-slate-200 hover:border-emerald-400/60 hover:bg-emerald-500/10'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 Interactive Sliders */}
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1.5">
                    <span>Megapack Storage Capacity</span>
                    <span className="font-mono text-sky-400">{megapackCapacityMwh} MWh</span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={1000}
                    step={20}
                    value={megapackCapacityMwh}
                    onChange={(e) => setMegapackCapacityMwh(Number(e.target.value))}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1.5">
                    <span>Peak Wholesale Spot Price</span>
                    <span className="font-mono text-yellow-400">${peakSpotPrice} / MWh</span>
                  </div>
                  <input
                    type="range"
                    min={80}
                    max={950}
                    step={10}
                    value={peakSpotPrice}
                    onChange={(e) => setPeakSpotPrice(Number(e.target.value))}
                    className="w-full accent-yellow-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1.5">
                    <span>AI Data-Center Baseload</span>
                    <span className="font-mono text-emerald-500">{aiBaseloadMw} MW</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={220}
                    step={5}
                    value={aiBaseloadMw}
                    onChange={(e) => setAiBaseloadMw(Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1.5">
                    <span>Solar + Wind Oversize Ratio</span>
                    <span className="font-mono text-amber-400">{oversizeRatio.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={1.0}
                    max={2.5}
                    step={0.1}
                    value={oversizeRatio}
                    onChange={(e) => setOversizeRatio(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>

              {/* Project IRR & Peak-Shaving Summary Box */}
              <div className={`p-4 rounded-2xl border space-y-2 ${subPanelBg}`}>
                <div className="flex justify-between text-xs">
                  <span className={mutedText}>Projected Levered BESS IRR</span>
                  <span className="font-mono font-bold text-emerald-500">
                    {annualSimulatorMetrics.projectIrrPct}% Annual IRR
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className={mutedText}>Coincident Peak Demand Charge Saved</span>
                  <span className="font-mono font-bold text-sky-400">
                    {formatCompactMillions(annualSimulatorMetrics.peakShavingSavings)} / yr
                  </span>
                </div>
              </div>
            </div>

            {/* Right (7 Cols): 24-Hour Duck-Curve & Arbitrage Revenue SVG Chart */}
            <div className={`lg:col-span-7 rounded-3xl p-5 border flex flex-col gap-4 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-yellow-400">
                    24-Hour Wholesale Spot &amp; Duck-Curve Dispatch Model
                  </span>
                  <h2 className="text-base sm:text-lg font-bold mt-0.5">
                    Generation, Megapack Charge/Discharge &amp; Spot Curve
                  </h2>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 border border-emerald-500/40 text-emerald-500">
                  {annualSimulatorMetrics.projectIrrPct}% IRR
                </span>
              </div>

              <DuckCurveArbitrageChart
                hourlySeries={hourlyDuckSeries}
                hoverHour={hoverHour}
                setHoverHour={setHoverHour}
                isDaylightUI={isDaylightUI}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className={`p-3.5 rounded-2xl border ${subPanelBg}`}>
                  <p className={`text-[11px] font-semibold uppercase ${mutedText}`}>
                    Annual Arbitrage Yield
                  </p>
                  <p className="text-lg font-bold text-yellow-400 mt-1">
                    {formatCompactMillions(annualSimulatorMetrics.annualArbitrageUsd)} / yr
                  </p>
                </div>
                <div className={`p-3.5 rounded-2xl border ${subPanelBg}`}>
                  <p className={`text-[11px] font-semibold uppercase ${mutedText}`}>
                    BESS Project IRR
                  </p>
                  <p className="text-lg font-bold text-emerald-500 mt-1">
                    {annualSimulatorMetrics.projectIrrPct}% Unlevered
                  </p>
                </div>
                <div className={`p-3.5 rounded-2xl border ${subPanelBg}`}>
                  <p className={`text-[11px] font-semibold uppercase ${mutedText}`}>
                    Demand Peak-Shaving
                  </p>
                  <p className="text-lg font-bold text-sky-400 mt-1">
                    {formatCompactMillions(annualSimulatorMetrics.peakShavingSavings)} / yr
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ==================================================================
            MODULE 3: AI COMPUTE WORKLOAD SHIFTING & 24/7 CFE MATRIX
           ================================================================== */}
        {activeTab === 'cfe' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left (7 Cols): Hourly 24/7 Carbon-Free Energy Matching Heatmap */}
            <div className={`lg:col-span-7 rounded-3xl p-5 border flex flex-col gap-4 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-500">
                    Hourly Granular Carbon Accounting (EnergyTag Standard)
                  </span>
                  <h2 className="text-base sm:text-lg font-bold mt-0.5">
                    24/7 Carbon-Free Energy (CFE) Hourly Matching Heatmap
                  </h2>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/15 border border-emerald-500/40 text-emerald-500">
                  {gridTelemetry.cfeScorePct}% 24/7 CFE • {gridTelemetry.carbonIntensityG} gCO₂/kWh
                </span>
              </div>

              {/* 24-Hour Heatmap Grid (4 rows x 6 cols) */}
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                {cfeHourlyMatrix.map((cell) => {
                  const isSelected = selectedCfeHour === cell.hour;
                  const cellStyle =
                    cell.matchPct >= 97
                      ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-400'
                      : cell.matchPct >= 90
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-400'
                      : 'bg-amber-500/20 border-amber-400/50 text-amber-400';

                  return (
                    <button
                      key={cell.hour}
                      type="button"
                      onClick={() => setSelectedCfeHour(cell.hour)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${cellStyle} ${
                        isSelected ? 'ring-2 ring-yellow-400 scale-[1.02]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono opacity-85">
                        <span>{String(cell.hour).padStart(2, '0')}:00</span>
                        {cell.isSolarPeak && <Sun className="w-3 h-3 text-yellow-400" />}
                      </div>
                      <p className="text-sm font-bold font-mono mt-1">{cell.matchPct}%</p>
                      <p className="text-[10px] font-mono opacity-80">{cell.shiftedLoadMw} MW</p>
                    </button>
                  );
                })}
              </div>

              {/* Selected Hour Breakdown Strip */}
              <div
                className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs ${subPanelBg}`}
              >
                <div>
                  <span className="font-mono font-bold text-yellow-400">
                    Interval {String(activeCfeCell.hour).padStart(2, '0')}:00 –{' '}
                    {String((activeCfeCell.hour + 1) % 24).padStart(2, '0')}:00
                  </span>
                  <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                    {activeCfeCell.isSolarPeak
                      ? 'Peak Solar Surplus Window — Elastic LLM Checkpoints Absorbed'
                      : 'Nighttime Wind + Megapack LFP Discharge Support'}
                  </p>
                </div>
                <div className="text-right font-mono">
                  <span className="font-bold text-emerald-500 block">
                    {activeCfeCell.matchPct}% CFE Matched
                  </span>
                  <span className="text-[11px] text-sky-400">
                    AI Cluster Load: {activeCfeCell.shiftedLoadMw} MW
                  </span>
                </div>
              </div>
            </div>

            {/* Right (5 Cols): Elastic AI Training Job Deferral Sliders */}
            <div className={`lg:col-span-5 rounded-3xl p-5 border flex flex-col gap-4 ${cardBg}`}>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                    Kubernetes &amp; Slurm Carbon-Aware Scheduler
                  </span>
                  <h2 className="text-base sm:text-lg font-bold mt-0.5">
                    AI Training Job Deferral Controls
                  </h2>
                </div>
                <Server className="w-5 h-5 text-sky-400" />
              </div>

              <div className="space-y-4">
                <div className={`p-3.5 rounded-2xl border ${subPanelBg}`}>
                  <div className="flex justify-between text-xs font-semibold mb-1.5">
                    <span>Deferrable LLM Pre-Training Checkpoints</span>
                    <span className="font-mono text-emerald-500">{llmCheckpointShiftPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={llmCheckpointShiftPct}
                    onChange={(e) => setLlmCheckpointShiftPct(Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                  <p className={`text-[11px] mt-1 ${mutedText}`}>
                    Shifts gradient-sync batch steps into 10:00–16:00 solar surplus window.
                  </p>
                </div>

                <div className={`p-3.5 rounded-2xl border ${subPanelBg}`}>
                  <div className="flex justify-between text-xs font-semibold mb-1.5">
                    <span>Flexible Batch Inference &amp; RLHF Sweeps</span>
                    <span className="font-mono text-sky-400">{batchInferenceShiftPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={batchInferenceShiftPct}
                    onChange={(e) => setBatchInferenceShiftPct(Number(e.target.value))}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                  <p className={`text-[11px] mt-1 ${mutedText}`}>
                    Throttles non-SLA synthetic evaluation jobs during 18:00–21:00 spot spikes.
                  </p>
                </div>

                <div className={`p-3.5 rounded-2xl border ${subPanelBg}`}>
                  <div className="flex justify-between text-xs font-semibold mb-1.5">
                    <span>Liquid-Cooling Chiller Thermal Pre-Cool</span>
                    <span className="font-mono text-yellow-400">{chillerPreCoolShiftPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={chillerPreCoolShiftPct}
                    onChange={(e) => setChillerPreCoolShiftPct(Number(e.target.value))}
                    className="w-full accent-yellow-400 cursor-pointer"
                  />
                  <p className={`text-[11px] mt-1 ${mutedText}`}>
                    Sub-cools chilled-water thermal tanks at solar noon to trim evening PUE load.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ==================================================================
            MODULE 4: CORPORATE PPA CONTRACTS, REC CERTIFICATES & ASSET LEDGER
           ================================================================== */}
        {activeTab === 'ppa' && (
          <section className={`rounded-3xl p-5 border flex flex-col gap-4 ${cardBg}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-500">
                  EnergyTag Time-Stamped RECs &amp; Offtake Contracts
                </span>
                <h2 className="text-base sm:text-lg font-bold mt-0.5">
                  Corporate PPA Contracts &amp; Megapack Asset Ledger
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative w-full sm:w-56">
                  <Search
                    className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`}
                  />
                  <input
                    type="text"
                    value={ppaSearch}
                    onChange={(e) => setPpaSearch(e.target.value)}
                    placeholder="Search PPA or BESS asset..."
                    className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs border focus:outline-none ${
                      isDaylightUI
                        ? 'bg-slate-50 border-slate-300 text-slate-900'
                        : 'bg-[#080B12] border-slate-700 text-slate-100'
                    }`}
                  />
                </div>

                <button
                  type="button"
                  onClick={handleExportAuditCsv}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                    isDaylightUI
                      ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                      : 'bg-[#080B12] border-slate-700 text-slate-100 hover:border-emerald-400'
                  }`}
                >
                  <Download className="w-3.5 h-3.5 text-sky-400" />
                  <span>Export Grid Telemetry &amp; Carbon Audit (.CSV)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFeasibilitySubmitted(false);
                    setIsFeasibilityModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <span>Request Microgrid Feasibility Study</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Status Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
              {['All', 'Active Dispatch', 'Charging', 'Standby'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setPpaStatusFilter(st)}
                  className={`px-3 py-1 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${
                    ppaStatusFilter === st
                      ? 'bg-emerald-500 border-emerald-400 text-slate-950 font-bold'
                      : `${subPanelBg} hover:border-emerald-400/50`
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {/* Responsive PPA & Asset Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-800/40">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr
                    className={
                      isDaylightUI
                        ? 'bg-slate-100 text-slate-600 border-b border-slate-200'
                        : 'bg-[#080B12] text-slate-400 border-b border-slate-800'
                    }
                  >
                    <th className="py-2.5 px-3.5 font-semibold">Contract ID</th>
                    <th className="py-2.5 px-3.5 font-semibold">Counterparty &amp; Asset Spec</th>
                    <th className="py-2.5 px-3.5 font-semibold hidden md:table-cell">Capacity</th>
                    <th className="py-2.5 px-3.5 font-semibold">Strike / Spot Price</th>
                    <th className="py-2.5 px-3.5 font-semibold">Status</th>
                    <th className="py-2.5 px-3.5 font-semibold text-right hidden lg:table-cell">
                      REC Verification
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/30">
                  {filteredPpas.map((row) => (
                    <tr
                      key={row.id}
                      className={isDaylightUI ? 'hover:bg-slate-50' : 'hover:bg-slate-800/30'}
                    >
                      <td className="py-3 px-3.5 font-mono text-[11px] text-emerald-500 whitespace-nowrap">
                        {row.id}
                      </td>
                      <td className="py-3 px-3.5">
                        <p className="font-bold">{row.counterparty}</p>
                        <p className={`text-[11px] mt-0.5 ${mutedText}`}>{row.assetSpec}</p>
                      </td>
                      <td className="py-3 px-3.5 font-mono text-sky-400 hidden md:table-cell whitespace-nowrap">
                        {row.capacityMw}
                      </td>
                      <td className="py-3 px-3.5 font-mono font-semibold text-yellow-400 whitespace-nowrap">
                        {row.strikePrice}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold border ${
                            row.status === 'Active Dispatch'
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500'
                              : row.status === 'Charging'
                              ? 'bg-sky-500/15 border-sky-400/40 text-sky-400'
                              : 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-3.5 text-right text-[11px] font-mono hidden lg:table-cell ${mutedText}`}
                      >
                        {row.recStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {/* ====================================================================
          SLIDE-OVER SUBSTATION & INVERTER INSPECTOR DRAWER
         ==================================================================== */}
      {selectedNode && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex justify-end">
          <div
            className={`w-full max-w-md h-full border-l p-6 flex flex-col justify-between overflow-y-auto ${cardBg}`}
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-mono font-bold text-emerald-500">
                    {selectedNode.category.toUpperCase()}
                  </span>
                  <h3 className="text-xl font-bold mt-0.5">{selectedNode.name}</h3>
                  <p className={`text-xs mt-0.5 ${mutedText}`}>
                    Campus: {currentCampus.name} ({currentCampus.regionMarket})
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  aria-label="Close Substation Inspector"
                  className="w-8 h-8 rounded-full border border-slate-700/60 flex items-center justify-center hover:bg-slate-800/40 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className={`p-3.5 rounded-2xl border ${subPanelBg}`}>
                  <span className={`text-[10px] font-bold uppercase ${mutedText}`}>
                    Bus Voltage
                  </span>
                  <p className="text-lg font-bold font-mono text-sky-400 mt-1">
                    {selectedNode.voltageKv.toFixed(1)} kV
                  </p>
                </div>

                <div className={`p-3.5 rounded-2xl border ${subPanelBg}`}>
                  <span className={`text-[10px] font-bold uppercase ${mutedText}`}>
                    Thermal Core Temp
                  </span>
                  <p className="text-lg font-bold font-mono text-yellow-400 mt-1">
                    {selectedNode.thermalC.toFixed(1)} °C
                  </p>
                </div>

                <div className={`p-3.5 rounded-2xl border ${subPanelBg}`}>
                  <span className={`text-[10px] font-bold uppercase ${mutedText}`}>
                    Round-Trip / Inv Eff.
                  </span>
                  <p className="text-lg font-bold font-mono text-emerald-500 mt-1">
                    {selectedNode.efficiencyPct}%
                  </p>
                </div>

                <div className={`p-3.5 rounded-2xl border ${subPanelBg}`}>
                  <span className={`text-[10px] font-bold uppercase ${mutedText}`}>
                    Breaker Interlock
                  </span>
                  <p
                    className={`text-sm font-bold font-mono mt-1.5 ${
                      selectedNode.breakerClosed ? 'text-emerald-500' : 'text-rose-500'
                    }`}
                  >
                    {selectedNode.breakerClosed ? 'CLOSED (LIVE)' : 'ISOLATED (OPEN)'}
                  </p>
                </div>
              </div>
            </div>

            {/* Dispatch Grid Discharge & Isolate Breaker Actions */}
            <div className="pt-4 border-t border-slate-800/40 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => handleDispatchNodeDischarge(selectedNode.id)}
                className="w-full py-3 rounded-2xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                <span>
                  {selectedNode.boostActive
                    ? 'Normalize Grid Discharge Rate'
                    : 'Dispatch Grid Discharge'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleBreaker(selectedNode.id)}
                className={`w-full py-3 rounded-2xl text-xs font-bold border flex items-center justify-center gap-2 transition cursor-pointer ${
                  selectedNode.breakerClosed
                    ? 'border-rose-500/50 text-rose-500 hover:bg-rose-500/10'
                    : 'border-sky-400/50 text-sky-400 hover:bg-sky-500/10'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {selectedNode.breakerClosed ? 'Isolate Breaker' : 'Re-Close Breaker'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          GRID CONTROL OPERATIONS GUIDE MODAL ('? Guide')
         ==================================================================== */}
      {isGuideOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className={`relative w-full max-w-xl rounded-3xl p-6 sm:p-7 border ${cardBg}`}>
            <button
              type="button"
              onClick={() => setIsGuideOpen(false)}
              aria-label="Close Grid Control Guide"
              className="absolute top-4 right-4 w-8 h-8 rounded-full border border-slate-700/60 flex items-center justify-center hover:bg-slate-800/40 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-emerald-500">
              HeliosGrid OS • Dispatch Operator Manual
            </span>
            <h3 className="text-xl font-bold mt-1 mb-4">
              How to Operate the AI Microgrid &amp; Megapack Autobidder
            </h3>

            <div className="space-y-3 text-xs sm:text-sm leading-relaxed">
              <div className={`p-3.5 rounded-2xl border ${subPanelBg}`}>
                <p className="font-bold text-emerald-500 mb-1">01. Live Microgrid Flow</p>
                <p className={mutedText}>
                  Switch between <strong>Autonomous Autobidder</strong>,{' '}
                  <strong>Islanded AI Backup</strong>, and <strong>Max Carbon-Free Charge</strong>{' '}
                  to reverse Megapack charge/discharge flows live on the 345kV schematic. Click any
                  substation node to inspect voltage/thermals or isolate breakers.
                </p>
              </div>
              <div className={`p-3.5 rounded-2xl border ${subPanelBg}`}>
                <p className="font-bold text-yellow-400 mb-1">02. Autobidder ROI Sim</p>
                <p className={mutedText}>
                  Adjust Megapack storage MWh, peak wholesale spot prices, AI data-center baseload,
                  and renewable oversize ratios to inspect the 24-hour duck-curve arbitrage chart and
                  IRR.
                </p>
              </div>
              <div className={`p-3.5 rounded-2xl border ${subPanelBg}`}>
                <p className="font-bold text-sky-400 mb-1">
                  03. AI Compute Load-Shift &amp; 04. PPA Ledger
                </p>
                <p className={mutedText}>
                  Shift deferrable LLM training checkpoints into peak solar hours to drive 24/7
                  Carbon-Free Energy matching toward 100%, and export audit-ready <code>.CSV</code>{' '}
                  telemetry reports.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          REQUEST MICROGRID FEASIBILITY STUDY MODAL
         ==================================================================== */}
      {isFeasibilityModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className={`relative w-full max-w-lg rounded-3xl p-6 sm:p-7 border ${cardBg}`}>
            <button
              type="button"
              onClick={() => setIsFeasibilityModalOpen(false)}
              aria-label="Close Feasibility Study Modal"
              className="absolute top-4 right-4 w-8 h-8 rounded-full border border-slate-700/60 flex items-center justify-center hover:bg-slate-800/40 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-emerald-500">
              HeliosGrid Engineering &amp; Interconnect Desk
            </span>
            <h3 className="text-xl font-bold mt-1 mb-1">
              Request Behind-the-Meter Microgrid Feasibility Study
            </h3>
            <p className={`text-xs mb-4 ${mutedText}`}>
              Modeled Arbitrage Yield: {formatCompactMillions(annualSimulatorMetrics.annualArbitrageUsd)}/yr •{' '}
              {megapackCapacityMwh} MWh Megapack BESS
            </p>

            {feasibilitySubmitted ? (
              <div className={`p-5 rounded-2xl border text-center ${subPanelBg}`}>
                <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-500 flex items-center justify-center mx-auto mb-3">
                  <Check className="w-6 h-6" />
                </div>
                <h4 className="font-bold text-base mb-1">
                  Interconnect &amp; Autobidder Yield Study Initiated
                </h4>
                <p className={`text-xs leading-relaxed mb-4 ${mutedText}`}>
                  Our high-voltage grid engineering desk has queued a 345kV load-flow and
                  Autobidder backtest package for <strong>{feasibilityForm.orgName}</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setIsFeasibilityModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 cursor-pointer"
                >
                  Return to Grid Control OS
                </button>
              </div>
            ) : (
              <form onSubmit={handleFeasibilitySubmit} className="space-y-3.5 text-xs">
                <div>
                  <label className={`block font-semibold mb-1 ${mutedText}`}>
                    Hyperscale Operator / Industrial Enterprise
                  </label>
                  <input
                    type="text"
                    required
                    value={feasibilityForm.orgName}
                    onChange={(e) =>
                      setFeasibilityForm((f) => ({ ...f, orgName: e.target.value }))
                    }
                    placeholder="e.g. Crusoe / Vanguard AI Infrastructure"
                    className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-none ${
                      isDaylightUI
                        ? 'bg-slate-50 border-slate-300 text-slate-900'
                        : 'bg-[#080B12] border-slate-700 text-slate-100'
                    }`}
                  />
                </div>

                <div>
                  <label className={`block font-semibold mb-1 ${mutedText}`}>
                    VP Energy / Infrastructure Lead Email
                  </label>
                  <input
                    type="email"
                    required
                    value={feasibilityForm.contactEmail}
                    onChange={(e) =>
                      setFeasibilityForm((f) => ({ ...f, contactEmail: e.target.value }))
                    }
                    placeholder="energy@vanguard-ai.io"
                    className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-none ${
                      isDaylightUI
                        ? 'bg-slate-50 border-slate-300 text-slate-900'
                        : 'bg-[#080B12] border-slate-700 text-slate-100'
                    }`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={`block font-semibold mb-1 ${mutedText}`}>
                      Target Campus Configuration
                    </label>
                    <select
                      value={feasibilityForm.targetLoadMw}
                      onChange={(e) =>
                        setFeasibilityForm((f) => ({ ...f, targetLoadMw: e.target.value }))
                      }
                      className={`w-full px-3 py-2.5 rounded-xl border focus:outline-none ${
                        isDaylightUI
                          ? 'bg-slate-50 border-slate-300 text-slate-900'
                          : 'bg-[#080B12] border-slate-700 text-slate-100'
                      }`}
                    >
                      <option>150 MW AI Campus + 300 MWh Megapack</option>
                      <option>300 MW GigaCampus + 600 MWh Megapack</option>
                    </select>
                  </div>

                  <div>
                    <label className={`block font-semibold mb-1 ${mutedText}`}>
                      Regional Power Market
                    </label>
                    <select
                      value={feasibilityForm.interconnectRegion}
                      onChange={(e) =>
                        setFeasibilityForm((f) => ({ ...f, interconnectRegion: e.target.value }))
                      }
                      className={`w-full px-3 py-2.5 rounded-xl border focus:outline-none ${
                        isDaylightUI
                          ? 'bg-slate-50 border-slate-300 text-slate-900'
                          : 'bg-[#080B12] border-slate-700 text-slate-100'
                      }`}
                    >
                      <option>ERCOT West Hub (Texas)</option>
                      <option>NordPool NO2 (Norway)</option>
                      <option>IEX-DAM Green Hub (Rajasthan)</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl font-bold text-xs sm:text-sm bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition cursor-pointer mt-2"
                >
                  <Globe className="w-4 h-4" />
                  <span>Submit Feasibility &amp; Interconnect Request</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}