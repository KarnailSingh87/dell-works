const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const ffmpeg = require('fluent-ffmpeg');
const logger = require('../../utils/logger');
const { generateVoiceOver } = require('../voiceover');
const { generateDocumentaryScript } = require('./documentaryEngine');
const { uploadVideo, getAuthenticatedOAuth2Client } = require('../scheduler/youtubeUploader');
const Video = require('../../models/Video');

const escapeXml = (str) => {
  if (!str) return '';
  return str.toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
};

/**
 * 1. LITERAL KEYWORD VISUALIZATIONS
 * Generates accurate physical representations (maps, blueprints, satellite terrain)
 */

// Physical Map Generator (Literal Keyword Physical Representation)
const getPhysicalMapVisualSvg = (subject = '') => {
  const s = (subject || '').toLowerCase();

  if (s.includes('siliguri') || s.includes('india') || s.includes('chicken neck')) {
    // Physical Map of Indian Subcontinent & Himalayan Siliguri Corridor
    return `
      <!-- Himalayan Mountain Ridges -->
      <path d="M120,480 Q320,380 540,420 T960,390" fill="none" stroke="rgba(245, 158, 11, 0.4)" stroke-width="6" stroke-dasharray="10,6"/>
      <path d="M160,520 Q360,420 580,460 T920,430" fill="none" stroke="rgba(245, 158, 11, 0.25)" stroke-width="4"/>
      <text x="360" y="380" font-family="monospace" font-size="20" fill="#f59e0b">HIMALAYAN MOUNTAIN RANGE</text>

      <!-- Subcontinent Contour Outline -->
      <path d="M220,540 L440,530 L540,640 L600,600 L680,630 L640,760 L780,720 L840,840 L700,980 L540,1160 L380,940 L280,760 Z" 
            fill="rgba(56, 189, 248, 0.08)" stroke="#38bdf8" stroke-width="3"/>

      <!-- Strategic 22km Siliguri Corridor Bottleneck -->
      <g transform="translate(600, 600)">
        <circle r="45" fill="rgba(239, 68, 68, 0.25)" stroke="#ef4444" stroke-width="3"/>
        <line x1="-80" y1="0" x2="80" y2="0" stroke="#ef4444" stroke-width="3" stroke-dasharray="6,4"/>
        <text x="55" y="-15" font-family="monospace" font-size="22" font-weight="900" fill="#ef4444">SILIGURI CORRIDOR (22 KM)</text>
        <text x="55" y="15" font-family="monospace" font-size="16" fill="#fca5a5">STRATEGIC CHOKEPOINT</text>
      </g>

      <!-- Neighboring Territory Labels -->
      <text x="320" y="580" font-family="monospace" font-size="18" fill="#94a3b8">NEPAL</text>
      <text x="640" y="560" font-family="monospace" font-size="18" fill="#94a3b8">BHUTAN</text>
      <text x="630" y="740" font-family="monospace" font-size="18" fill="#94a3b8">BANGLADESH</text>
      <text x="440" y="860" font-family="-apple-system, sans-serif" font-size="28" font-weight="900" fill="rgba(255,255,255,0.7)">INDIA</text>
    `;
  }

  if (s.includes('antarctica')) {
    // Physical Map of Antarctica & Lake Vostok Subglacial Cavity
    return `
      <!-- Antarctica Continental Coastline -->
      <path d="M540,420 C760,420 920,560 900,760 C880,940 760,1080 540,1120 C320,1080 180,920 180,720 C180,520 340,420 540,420 Z" 
            fill="rgba(56, 189, 248, 0.07)" stroke="#38bdf8" stroke-width="3.5"/>
      <path d="M480,520 C640,520 780,620 760,780 C740,900 640,980 480,1000 C340,980 280,860 280,720 Z" 
            fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="2" stroke-dasharray="8,6"/>
      
      <!-- Subglacial Lake Vostok Beacon -->
      <g transform="translate(620, 780)">
        <circle r="40" fill="rgba(245, 158, 11, 0.2)" stroke="#f59e0b" stroke-width="3"/>
        <circle r="12" fill="#ef4444"/>
        <text x="50" y="-10" font-family="monospace" font-size="22" font-weight="900" fill="#f59e0b">SUBGLACIAL LAKE VOSTOK</text>
        <text x="50" y="16" font-family="monospace" font-size="16" fill="#94a3b8">DEPTH: 4,000 METERS UNDER ICE</text>
      </g>
      <text x="540" y="620" text-anchor="middle" font-family="-apple-system, sans-serif" font-size="34" font-weight="900" fill="rgba(255,255,255,0.8)">ANTARCTICA ICE SHEET</text>
    `;
  }

  if (s.includes('bermuda') || s.includes('atlantic')) {
    // Physical Nautical Chart of Bermuda Triangle
    return `
      <!-- Deep Atlantic Ocean Basin -->
      <rect x="180" y="440" width="720" height="660" rx="12" fill="rgba(2, 44, 76, 0.25)" stroke="rgba(56, 189, 248, 0.3)" stroke-width="2"/>
      
      <!-- Bathymetric Depth Isobars -->
      <ellipse cx="540" cy="740" rx="300" ry="200" fill="none" stroke="rgba(56, 189, 248, 0.15)" stroke-width="2" stroke-dasharray="8,6"/>
      <ellipse cx="540" cy="740" rx="200" ry="130" fill="none" stroke="rgba(56, 189, 248, 0.25)" stroke-width="2"/>
      
      <!-- The Deadly Triangle Geometry: Miami (FL), Bermuda, Puerto Rico -->
      <!-- Florida/Miami (280, 580) -->
      <!-- Bermuda Island (800, 500) -->
      <!-- Puerto Rico (620, 1000) -->
      <polygon points="280,580 800,500 620,1000" fill="rgba(239, 68, 68, 0.12)" stroke="#ef4444" stroke-width="3.5" stroke-dasharray="10,6"/>
      
      <!-- Points of the Triangle -->
      <circle cx="280" cy="580" r="10" fill="#f59e0b"/>
      <text x="240" y="560" font-family="monospace" font-size="18" font-weight="900" fill="#fbbf24">MIAMI, FLORIDA</text>
      
      <circle cx="800" cy="500" r="10" fill="#f59e0b"/>
      <text x="710" y="480" font-family="monospace" font-size="18" font-weight="900" fill="#fbbf24">BERMUDA ISLE</text>
      
      <circle cx="620" cy="1000" r="10" fill="#f59e0b"/>
      <text x="520" y="1040" font-family="monospace" font-size="18" font-weight="900" fill="#fbbf24">SAN JUAN (PUERTO RICO)</text>
      
      <!-- Puerto Rico Trench Marker -->
      <text x="540" y="740" text-anchor="middle" font-family="monospace" font-size="20" font-weight="900" fill="#ef4444">
        PUERTO RICO TRENCH (-8,376 M)
      </text>
      <text x="540" y="775" text-anchor="middle" font-family="monospace" font-size="16" fill="#94a3b8">
        NAUTICAL GRAVITY &amp; MAGNETIC ANOMALY
      </text>
    `;
  }

  if (s.includes('burj') || s.includes('khalifa') || s.includes('dubai')) {
    // Physical Map of Persian Gulf & Dubai Coastline
    return `
      <!-- Persian Gulf Coastline Curve -->
      <path d="M160,460 Q420,680 720,780 T960,860" fill="none" stroke="#38bdf8" stroke-width="4"/>
      <path d="M160,460 Q420,680 720,780 T960,860 L960,1140 L160,1140 Z" fill="rgba(245, 158, 11, 0.08)"/>
      <text x="260" y="530" font-family="monospace" font-size="20" fill="#38bdf8">PERSIAN GULF</text>
      <text x="640" y="980" font-family="monospace" font-size="22" font-weight="900" fill="#f59e0b">ARABIAN PENINSULA</text>

      <!-- Palm Jumeirah Archipelago Physical Contour -->
      <path d="M340,680 Q320,640 350,620 Q390,620 400,660 Z" fill="rgba(245, 158, 11, 0.3)" stroke="#f59e0b" stroke-width="2"/>
      <text x="280" y="610" font-family="monospace" font-size="15" fill="#fde047">PALM JUMEIRAH</text>

      <!-- Burj Khalifa Spire Coordinates -->
      <g transform="translate(680, 800)">
        <circle r="40" fill="rgba(245, 158, 11, 0.25)" stroke="#fbbf24" stroke-width="3"/>
        <circle r="12" fill="#ef4444"/>
        <line x1="-60" y1="0" x2="60" y2="0" stroke="#fbbf24" stroke-width="2"/>
        <line x1="0" y1="-60" x2="0" y2="60" stroke="#fbbf24" stroke-width="2"/>
        <text x="50" y="-12" font-family="monospace" font-size="22" font-weight="900" fill="#fbbf24">BURJ KHALIFA</text>
        <text x="50" y="16" font-family="monospace" font-size="16" fill="#38bdf8">ELEVATION: 828 METERS</text>
      </g>
    `;
  }

  if (s.includes('mohenjo') || s.includes('indus')) {
    // Physical Excavation Map of Indus Valley Citadel & Great Bath
    return `
      <!-- Ancient Indus River Course -->
      <path d="M780,380 Q640,620 680,880 T600,1180" fill="none" stroke="rgba(56, 189, 248, 0.4)" stroke-width="12"/>
      <text x="710" y="520" font-family="monospace" font-size="18" fill="#38bdf8" transform="rotate(75, 710, 520)">INDUS RIVER</text>

      <!-- Citadel Fortification Walls & Great Bath Complex -->
      <g transform="translate(320, 640)">
        <!-- Citadel Perimeter -->
        <rect x="-140" y="-140" width="280" height="280" rx="8" fill="rgba(245, 158, 11, 0.1)" stroke="#f59e0b" stroke-width="3"/>
        <!-- Great Bath Basin -->
        <rect x="-60" y="-40" width="120" height="80" rx="4" fill="rgba(56, 189, 248, 0.2)" stroke="#38bdf8" stroke-width="2"/>
        <text x="0" y="5" text-anchor="middle" font-family="monospace" font-size="14" font-weight="900" fill="#ffffff">GREAT BATH</text>
        <!-- Drainage System Lines -->
        <line x1="-120" y1="0" x2="-60" y2="0" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4,4"/>
        <line x1="60" y1="0" x2="120" y2="0" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4,4"/>
        <text x="0" y="170" text-anchor="middle" font-family="monospace" font-size="20" font-weight="900" fill="#fbbf24">MOHENJO-DARO CITADEL</text>
      </g>
    `;
  }

  // High-Fidelity Physical Topographic Elevation Map (Default for any custom noun/place/topic)
  return `
    <!-- Physical Topographic Contour Lines -->
    <g transform="translate(540, 750)">
      <!-- Outer Contour 1 -->
      <path d="M-360,-120 C-300,-320 120,-360 320,-240 C440,-120 380,240 220,320 C60,400 -260,340 -340,160 Z" 
            fill="rgba(56, 189, 248, 0.04)" stroke="rgba(56, 189, 248, 0.35)" stroke-width="2.5"/>
      <text x="-320" y="-180" font-family="monospace" font-size="14" fill="#38bdf8">+450M CONTOUR</text>

      <!-- Intermediate Contour 2 -->
      <path d="M-260,-80 C-200,-220 80,-260 220,-160 C320,-60 280,160 160,220 C40,280 -180,240 -240,100 Z" 
            fill="rgba(56, 189, 248, 0.06)" stroke="rgba(56, 189, 248, 0.45)" stroke-width="2.5"/>
      <text x="-220" y="-120" font-family="monospace" font-size="14" fill="#38bdf8">+920M CONTOUR</text>

      <!-- High Elevation Contour 3 -->
      <path d="M-150,-40 C-110,-130 50,-150 130,-90 C190,-30 170,90 90,130 C20,170 -100,140 -140,50 Z" 
            fill="rgba(245, 158, 11, 0.12)" stroke="#f59e0b" stroke-width="3"/>
      <text x="-120" y="-60" font-family="monospace" font-size="14" fill="#fbbf24">+1,850M PEAK</text>

      <!-- Coordinate Crosshair Center Target -->
      <circle r="35" fill="rgba(239, 68, 68, 0.25)" stroke="#ef4444" stroke-width="3"/>
      <circle r="8" fill="#ef4444"/>
      <line x1="-70" y1="0" x2="70" y2="0" stroke="#ef4444" stroke-width="2"/>
      <line x1="0" y1="-70" x2="0" y2="70" stroke="#ef4444" stroke-width="2"/>

      <!-- Cardinal Compass Direction Indicators -->
      <text x="0" y="-380" text-anchor="middle" font-family="monospace" font-size="20" font-weight="900" fill="#fbbf24">N ▲</text>
      <text x="0" y="420" text-anchor="middle" font-family="monospace" font-size="20" font-weight="900" fill="#94a3b8">S ▼</text>
      <text x="440" y="8" text-anchor="middle" font-family="monospace" font-size="20" font-weight="900" fill="#94a3b8">E ►</text>
      <text x="-440" y="8" text-anchor="middle" font-family="monospace" font-size="20" font-weight="900" fill="#94a3b8">◄ W</text>
    </g>
  `;
};

// Physical Architectural Blueprint Generator
const getPhysicalBlueprintVisualSvg = (subject = '') => {
  const s = (subject || '').toLowerCase();

  if (s.includes('burj') || s.includes('khalifa')) {
    // 828m Spire & Subterranean Friction Piles
    return `
      <!-- Tower Elevation Wireframe -->
      <path d="M540,360 L530,520 L520,700 L500,880 L460,1020 L620,1020 L580,880 L560,700 L550,520 Z" 
            fill="rgba(245, 158, 11, 0.1)" stroke="#f59e0b" stroke-width="3"/>
      <line x1="540" y1="320" x2="540" y2="1020" stroke="#ffffff" stroke-width="2"/>
      <text x="560" y="350" font-family="monospace" font-size="24" font-weight="900" fill="#fbbf24">828 METERS</text>

      <!-- Ground Level & Sand Line -->
      <line x1="180" y1="1020" x2="900" y2="1020" stroke="#78716c" stroke-width="4"/>
      <text x="200" y="1005" font-family="monospace" font-size="18" fill="#a8a29e">DESERT GROUND LEVEL (LOOSE SAND)</text>

      <!-- 192 Concrete Friction Piles -->
      <g stroke="#38bdf8" stroke-width="3" opacity="0.85">
        <line x1="480" y1="1020" x2="480" y2="1180"/>
        <line x1="510" y1="1020" x2="510" y2="1180"/>
        <line x1="540" y1="1020" x2="540" y2="1180"/>
        <line x1="570" y1="1020" x2="570" y2="1180"/>
        <line x1="600" y1="1020" x2="600" y2="1180"/>
      </g>
      <text x="540" y="1210" text-anchor="middle" font-family="monospace" font-size="20" font-weight="900" fill="#38bdf8">
        192 REINFORCED FRICTION PILES (50M DEPTH)
      </text>
    `;
  }

  if (s.includes('antarctica')) {
    // 4,000m Subglacial Ice Core Drilling Schematic
    return `
      <!-- Ice Sheet Cross-Section Layers -->
      <rect x="180" y="440" width="720" height="280" fill="rgba(56, 189, 248, 0.12)" stroke="#38bdf8" stroke-width="2"/>
      <text x="200" y="480" font-family="monospace" font-size="20" font-weight="900" fill="#38bdf8">SURFACE ICE SHEET (DEPTH: 0 - 2000M)</text>

      <rect x="180" y="720" width="720" height="280" fill="rgba(2, 132, 199, 0.2)" stroke="#0284c7" stroke-width="2"/>
      <text x="200" y="760" font-family="monospace" font-size="20" font-weight="900" fill="#38bdf8">DEEP COMPRESSED ICE (DEPTH: 2000 - 4000M)</text>

      <!-- Subglacial Liquid Lake Cavity -->
      <rect x="240" y="1000" width="600" height="150" rx="10" fill="rgba(245, 158, 11, 0.2)" stroke="#f59e0b" stroke-width="3"/>
      <text x="540" y="1080" text-anchor="middle" font-family="monospace" font-size="24" font-weight="900" fill="#fde047">
        SUBGLACIAL LAKE VOSTOK CAVITY
      </text>

      <!-- Deep Core Drill Borehole Vector -->
      <line x1="540" y1="400" x2="540" y2="1000" stroke="#ef4444" stroke-width="4" stroke-dasharray="8,6"/>
      <circle cx="540" cy="1000" r="14" fill="#ef4444"/>
      <text x="560" y="600" font-family="monospace" font-size="18" font-weight="900" fill="#ef4444">RUSSIAN BOREHOLE 5G-1</text>
    `;
  }

  if (s.includes('bermuda')) {
    // Bathymetric Cross-Section & Methane Hydrate Bubble Field
    return `
      <!-- Sea Level Line -->
      <line x1="180" y1="480" x2="900" y2="480" stroke="#38bdf8" stroke-width="4"/>
      <text x="200" y="465" font-family="monospace" font-size="20" fill="#38bdf8">ATLANTIC OCEAN SURFACE</text>

      <!-- Deep Trench Seabed Slope -->
      <path d="M180,700 L440,780 L620,1080 L900,1120" fill="none" stroke="#f59e0b" stroke-width="4"/>
      <text x="640" y="1100" font-family="monospace" font-size="20" font-weight="900" fill="#f59e0b">PUERTO RICO TRENCH SEABED</text>

      <!-- Methane Gas Plumes Rising from Seabed -->
      <g fill="#ef4444" opacity="0.6">
        <circle cx="540" cy="980" r="14"/>
        <circle cx="530" cy="880" r="18"/>
        <circle cx="550" cy="760" r="24"/>
        <circle cx="520" cy="620" r="32"/>
        <circle cx="545" cy="520" r="40"/>
      </g>
      <text x="540" y="680" text-anchor="middle" font-family="monospace" font-size="22" font-weight="900" fill="#ef4444">
        METHANE HYDRATE ERUPTION PLUME
      </text>
    `;
  }

  // Technical Architectural Blueprint Specification (Default for any concept)
  return `
    <rect x="200" y="440" width="680" height="640" rx="8" fill="rgba(245, 158, 11, 0.05)" stroke="#f59e0b" stroke-width="2"/>
    <g stroke="rgba(255, 255, 255, 0.15)" stroke-width="1.5">
      <line x1="200" y1="540" x2="880" y2="540"/>
      <line x1="200" y1="640" x2="880" y2="640"/>
      <line x1="200" y1="740" x2="880" y2="740"/>
      <line x1="200" y1="840" x2="880" y2="840"/>
      <line x1="200" y1="940" x2="880" y2="940"/>
      <line x1="360" y1="440" x2="360" y2="1080"/>
      <line x1="540" y1="440" x2="540" y2="1080"/>
      <line x1="720" y1="440" x2="720" y2="1080"/>
    </g>
    <!-- Isometric Structure Outline -->
    <path d="M540,560 L760,680 L760,920 L540,1040 L320,920 L320,680 Z" fill="rgba(56, 189, 248, 0.1)" stroke="#38bdf8" stroke-width="3"/>
    <line x1="540" y1="560" x2="540" y2="1040" stroke="#38bdf8" stroke-width="2" stroke-dasharray="6,4"/>
    <line x1="540" y1="800" x2="760" y2="680" stroke="#38bdf8" stroke-width="2"/>
    <line x1="540" y1="800" x2="320" y2="680" stroke="#38bdf8" stroke-width="2"/>

    <!-- Technical Dimension Annotation -->
    <text x="240" y="480" font-family="monospace" font-size="18" fill="#fbbf24">CAD ISOMETRIC VIEW // SEC-7</text>
    <text x="540" y="1120" text-anchor="middle" font-family="monospace" font-size="22" font-weight="900" fill="#38bdf8">
      PHYSICAL STRUCTURAL SCHEMATICS
    </text>
  `;
};

/**
 * 2. SCENE SVG RENDERERS WITH STYLE CONSISTENCY
 */

// Scene 0: Map Intro with Physical Terrain
const renderMapPhysicalSceneSvg = (sceneData) => {
  return `
  <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="vignette" cx="50%" cy="50%" r="65%">
        <stop offset="0%" stop-color="#0e1529" stop-opacity="0.95"/>
        <stop offset="70%" stop-color="#060914" stop-opacity="0.98"/>
        <stop offset="100%" stop-color="#020408" stop-opacity="1"/>
      </radialGradient>
      <filter id="glow">
        <feGaussianBlur stdDeviation="6" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>

    <rect width="1080" height="1920" fill="url(#vignette)"/>

    <!-- Coordinate Grid Lines -->
    <g stroke="rgba(245, 158, 11, 0.1)" stroke-width="1" stroke-dasharray="6,6">
      <line x1="140" y1="0" x2="140" y2="1920"/>
      <line x1="540" y1="0" x2="540" y2="1920"/>
      <line x1="940" y1="0" x2="940" y2="1920"/>
      <line x1="0" y1="360" x2="1080" y2="360"/>
      <line x1="0" y1="1100" x2="1080" y2="1100"/>
    </g>

    <!-- Top Badge -->
    <g transform="translate(540, 140)" text-anchor="middle">
      <rect x="-260" y="-28" width="520" height="56" rx="28" fill="rgba(0,0,0,0.85)" stroke="#f59e0b" stroke-width="2"/>
      <text x="0" y="8" font-family="monospace" font-size="20" font-weight="900" fill="#fbbf24" letter-spacing="3">
        ${escapeXml(sceneData.badge)}
      </text>
    </g>

    <!-- Physical Geography / Map -->
    <g id="physicalMap">
      ${getPhysicalMapVisualSvg(sceneData.visualSubject)}
    </g>

    <!-- Headline Overlay Card -->
    <g transform="translate(540, 1340)" text-anchor="middle">
      <rect x="-480" y="-60" width="960" height="130" rx="20" fill="rgba(6, 9, 20, 0.92)" stroke="#f59e0b" stroke-width="2.5" filter="url(#glow)"/>
      <text x="0" y="6" font-family="-apple-system, sans-serif" font-size="42" font-weight="900" fill="#ffffff">
        ${escapeXml(sceneData.title)}
      </text>
      <text x="0" y="48" font-family="monospace" font-size="20" font-weight="700" fill="#fbbf24" letter-spacing="2">
        ${escapeXml(sceneData.subTitle)}
      </text>
    </g>

    <!-- Kinetic Subtitle -->
    <g transform="translate(540, 1600)" text-anchor="middle">
      <rect x="-480" y="-65" width="960" height="140" rx="16" fill="rgba(0,0,0,0.9)" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>
      <text x="0" y="20" font-family="-apple-system, sans-serif" font-size="34" font-weight="800" fill="#fde047">
        ${escapeXml(sceneData.spokenText.slice(0, 44))}...
      </text>
    </g>
  </svg>
  `;
};

// Scene 1: Physical Blueprint & Technical Analysis
const renderPhysicalBlueprintSceneSvg = (sceneData) => {
  return `
  <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="bpVignette" cx="50%" cy="50%" r="70%">
        <stop offset="0%" stop-color="#091428" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="#030611" stop-opacity="1"/>
      </radialGradient>
    </defs>

    <rect width="1080" height="1920" fill="url(#bpVignette)"/>

    <!-- Blueprint Frame -->
    <rect x="80" y="200" width="920" height="1180" rx="16" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="10,6"/>

    <!-- Top Technical Header -->
    <g transform="translate(120, 260)">
      <text x="0" y="0" font-family="monospace" font-size="26" font-weight="900" fill="#38bdf8">
        ${escapeXml(sceneData.badge)}
      </text>
      <text x="0" y="32" font-family="monospace" font-size="16" fill="#94a3b8">
        TECHNICAL SPECIFICATION &amp; SITE SURVEY
      </text>
      <line x1="0" y1="50" x2="840" y2="50" stroke="rgba(56, 189, 248, 0.3)" stroke-width="2"/>
    </g>

    <!-- Physical Blueprint Visual -->
    <g id="physicalBlueprint">
      ${getPhysicalBlueprintVisualSvg(sceneData.visualSubject)}
    </g>

    <!-- Headline Overlay Card -->
    <g transform="translate(540, 1340)" text-anchor="middle">
      <rect x="-480" y="-60" width="960" height="130" rx="20" fill="rgba(6, 9, 20, 0.92)" stroke="#38bdf8" stroke-width="2.5"/>
      <text x="0" y="6" font-family="-apple-system, sans-serif" font-size="38" font-weight="900" fill="#ffffff">
        ${escapeXml(sceneData.title)}
      </text>
      <text x="0" y="46" font-family="monospace" font-size="20" font-weight="700" fill="#38bdf8">
        SUBJECT: ${escapeXml(sceneData.subTitle)}
      </text>
    </g>

    <!-- Subtitle Card -->
    <g transform="translate(540, 1600)" text-anchor="middle">
      <rect x="-480" y="-65" width="960" height="140" rx="16" fill="rgba(0,0,0,0.9)" stroke="#38bdf8" stroke-width="2"/>
      <text x="0" y="20" font-family="-apple-system, sans-serif" font-size="34" font-weight="800" fill="#fde047">
        ${escapeXml(sceneData.spokenText.slice(0, 44))}...
      </text>
    </g>
  </svg>
  `;
};

// Scene 2: Tactical Anomaly Investigation
const renderAnomalySceneSvg = (sceneData) => {
  return `
  <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="anomGrad" cx="50%" cy="50%" r="65%">
        <stop offset="0%" stop-color="#181216"/>
        <stop offset="100%" stop-color="#070407"/>
      </radialGradient>
    </defs>

    <rect width="1080" height="1920" fill="url(#anomGrad)"/>

    <!-- Radar Sweep Anomaly -->
    <g transform="translate(540, 680)">
      <circle r="260" fill="none" stroke="rgba(239, 68, 68, 0.25)" stroke-width="2"/>
      <circle r="160" fill="none" stroke="rgba(239, 68, 68, 0.35)" stroke-width="2" stroke-dasharray="8,6"/>
      <circle r="60" fill="rgba(239, 68, 68, 0.15)" stroke="#ef4444" stroke-width="3"/>
      
      <!-- Warning Triangles -->
      <polygon points="0,-180 30,-130 -30,-130" fill="#ef4444"/>
      <text x="0" y="-140" text-anchor="middle" font-family="monospace" font-size="18" font-weight="900" fill="#000">!</text>

      <text x="0" y="10" text-anchor="middle" font-family="monospace" font-size="28" font-weight="900" fill="#ef4444">
        UNRESOLVED
      </text>
      <text x="0" y="120" text-anchor="middle" font-family="monospace" font-size="18" fill="#fca5a5">
        DEVIATION DETECTED
      </text>
    </g>

    <!-- Headline Overlay Card -->
    <g transform="translate(540, 1340)" text-anchor="middle">
      <rect x="-480" y="-60" width="960" height="130" rx="20" fill="rgba(6, 9, 20, 0.92)" stroke="#ef4444" stroke-width="2.5"/>
      <text x="0" y="6" font-family="-apple-system, sans-serif" font-size="38" font-weight="900" fill="#ffffff">
        ${escapeXml(sceneData.title)}
      </text>
      <text x="0" y="46" font-family="monospace" font-size="20" font-weight="700" fill="#ef4444">
        ${escapeXml(sceneData.subTitle)}
      </text>
    </g>

    <!-- Subtitle Card -->
    <g transform="translate(540, 1600)" text-anchor="middle">
      <rect x="-480" y="-65" width="960" height="140" rx="16" fill="rgba(0,0,0,0.9)" stroke="#ef4444" stroke-width="2"/>
      <text x="0" y="20" font-family="-apple-system, sans-serif" font-size="34" font-weight="800" fill="#fde047">
        ${escapeXml(sceneData.spokenText.slice(0, 44))}...
      </text>
    </g>
  </svg>
  `;
};

// Scene 3: Infographic & Metrics Scale
const renderInfographicMetricsSceneSvg = (sceneData) => {
  return `
  <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="infoGrad" cx="50%" cy="50%" r="65%">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="100%" stop-color="#020617"/>
      </radialGradient>
    </defs>

    <rect width="1080" height="1920" fill="url(#infoGrad)"/>

    <!-- Header Badge -->
    <g transform="translate(540, 160)" text-anchor="middle">
      <rect x="-260" y="-30" width="520" height="60" rx="30" fill="rgba(0,0,0,0.85)" stroke="#38bdf8" stroke-width="2"/>
      <text x="0" y="10" font-family="monospace" font-size="22" font-weight="900" fill="#38bdf8" letter-spacing="3">
        DATA &amp; EVIDENCE ANALYSIS
      </text>
    </g>

    <!-- Comparison Metrics -->
    <g transform="translate(90, 320)">
      <rect width="900" height="220" rx="18" fill="rgba(15, 23, 42, 0.85)" stroke="rgba(245, 158, 11, 0.4)" stroke-width="2"/>
      <text x="50" y="60" font-family="monospace" font-size="18" fill="#94a3b8">SCIENTIFIC RESEARCH</text>
      <text x="50" y="120" font-family="-apple-system, sans-serif" font-size="38" font-weight="900" fill="#fbbf24">CONFIRMED ANOMALY</text>
      <rect x="50" y="150" width="800" height="14" rx="7" fill="#1e293b"/>
      <rect x="50" y="150" width="680" height="14" rx="7" fill="#f59e0b"/>

      <g transform="translate(0, 260)">
        <rect width="900" height="220" rx="18" fill="rgba(15, 23, 42, 0.85)" stroke="rgba(56, 189, 248, 0.4)" stroke-width="2"/>
        <text x="50" y="60" font-family="monospace" font-size="18" fill="#94a3b8">HISTORICAL DURATION</text>
        <text x="50" y="120" font-family="-apple-system, sans-serif" font-size="38" font-weight="900" fill="#38bdf8">CENTURIES OF RECORDS</text>
        <rect x="50" y="150" width="800" height="14" rx="7" fill="#1e293b"/>
        <rect x="50" y="150" width="760" height="14" rx="7" fill="#38bdf8"/>
      </g>

      <g transform="translate(0, 520)">
        <rect width="900" height="220" rx="18" fill="rgba(15, 23, 42, 0.85)" stroke="rgba(239, 68, 68, 0.4)" stroke-width="2"/>
        <text x="50" y="60" font-family="monospace" font-size="18" fill="#94a3b8">STRATEGIC IMPORTANCE</text>
        <text x="50" y="120" font-family="-apple-system, sans-serif" font-size="38" font-weight="900" fill="#ef4444">MAXIMUM GLOBAL SCALE</text>
        <rect x="50" y="150" width="800" height="14" rx="7" fill="#1e293b"/>
        <rect x="50" y="150" width="640" height="14" rx="7" fill="#ef4444"/>
      </g>
    </g>

    <!-- Subtitle Card -->
    <g transform="translate(540, 1600)" text-anchor="middle">
      <rect x="-480" y="-65" width="960" height="140" rx="16" fill="rgba(0,0,0,0.9)" stroke="#fbbf24" stroke-width="2"/>
      <text x="0" y="20" font-family="-apple-system, sans-serif" font-size="34" font-weight="800" fill="#fde047">
        ${escapeXml(sceneData.spokenText.slice(0, 44))}...
      </text>
    </g>
  </svg>
  `;
};

// Scene 4: Outro Conclusion & Comment Magnet
const renderOutroSceneSvg = (sceneData) => {
  return `
  <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="outGrad" cx="50%" cy="50%" r="65%">
        <stop offset="0%" stop-color="#1c1917"/>
        <stop offset="100%" stop-color="#09090b"/>
      </radialGradient>
    </defs>

    <rect width="1080" height="1920" fill="url(#outGrad)"/>

    <!-- Central Branding Card -->
    <g transform="translate(540, 680)" text-anchor="middle">
      <circle r="110" fill="#ef4444" stroke="#ffffff" stroke-width="4"/>
      <!-- Bell Icon Vector -->
      <path d="M-25,10 C-25,-25 25,-25 25,10 L35,25 L-35,25 Z M-10,25 C-10,32 10,32 10,25" fill="#ffffff"/>

      <text x="0" y="190" font-family="-apple-system, sans-serif" font-size="48" font-weight="900" fill="#ffffff" letter-spacing="2">
        SUBSCRIBE FOR MORE
      </text>

      <!-- Subscribe Button -->
      <g transform="translate(0, 290)">
        <rect x="-240" y="-45" width="480" height="90" rx="45" fill="#ef4444" stroke="#ffffff" stroke-width="2"/>
        <text x="0" y="14" font-family="-apple-system, sans-serif" font-size="32" font-weight="900" fill="#ffffff" letter-spacing="3">
          SUBSCRIBE NOW
        </text>
      </g>

      <!-- Comment Magnet -->
      <g transform="translate(0, 440)">
        <rect x="-380" y="-38" width="760" height="76" rx="20" fill="rgba(245, 158, 11, 0.15)" stroke="#f59e0b" stroke-width="2"/>
        <text x="0" y="12" font-family="-apple-system, sans-serif" font-size="28" font-weight="900" fill="#fde047">
          SHARE YOUR OPINION IN COMMENTS
        </text>
      </g>
    </g>

    <!-- Subtitle Card -->
    <g transform="translate(540, 1600)" text-anchor="middle">
      <rect x="-480" y="-65" width="960" height="140" rx="16" fill="rgba(0,0,0,0.9)" stroke="#ef4444" stroke-width="2"/>
      <text x="0" y="20" font-family="-apple-system, sans-serif" font-size="34" font-weight="800" fill="#ffffff">
        ${escapeXml(sceneData.spokenText.slice(0, 44))}...
      </text>
    </g>
  </svg>
  `;
};

/**
 * 3. EXPLICIT MOTION CONTROL RENDERER
 * Renders an image through FFmpeg zoompan to generate dynamic camera movement
 */
const renderMotionSegment = (imagePath, outputPath, durationSeconds, motionType = 'slow_push_in') => {
  const fps = 30;
  const frames = Math.max(30, Math.ceil(durationSeconds * fps));

  let zoompanVf = `zoompan=z='min(1.0+0.18*(on/${frames}),1.22)':d=${frames}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=30`;

  if (motionType === 'pan_left') {
    zoompanVf = `zoompan=z='1.15':d=${frames}:x='(iw-iw/zoom)*(1-on/${frames})':y='(ih-ih/zoom)/2':s=1080x1920:fps=30`;
  } else if (motionType === 'pan_right') {
    zoompanVf = `zoompan=z='1.15':d=${frames}:x='(iw-iw/zoom)*(on/${frames})':y='(ih-ih/zoom)/2':s=1080x1920:fps=30`;
  } else if (motionType === 'tilt_up') {
    zoompanVf = `zoompan=z='1.15':d=${frames}:x='(iw-iw/zoom)/2':y='(ih-ih/zoom)*(1-on/${frames})':s=1080x1920:fps=30`;
  } else if (motionType === 'slow_zoom_out') {
    zoompanVf = `zoompan=z='max(1.22-0.18*(on/${frames}),1.0)':d=${frames}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=30`;
  }

  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(imagePath)
      .loop(durationSeconds)
      .outputOptions([
        '-vf', zoompanVf,
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        `-t`, `${durationSeconds}`,
        '-pix_fmt', 'yuv420p'
      ])
      .output(outputPath)
      .on('end', () => resolve(outputPath))
      .on('error', err => reject(err))
      .run();
  });
};

/**
 * Master function for creating Deep-Dive Documentary Shorts adhering to all 4 Core Rules
 * 1. Literal Keyword Visualization (Physical maps, blueprints, satellite terrain)
 * 2. Semantic Chunking (Synchronized 5-beat investigative narrative)
 * 3. Style Consistency (Dark cinematic noir, film grain, uniform telemetry)
 * 4. Explicit Motion Control (Continuous camera movement via FFmpeg zoompan)
 */
const createDocumentaryShort = async (options = {}) => {
  const customTopic = options.topic || '';
  const voice = options.voice || 'hi-IN-SwaraNeural';
  const autoUpload = options.autoUpload !== false;
  const privacyStatus = options.privacyStatus || 'public';
  const cycleId = Date.now();

  logger.info('=== Creating Investigative Documentary Short with 4 Core Rules ===');

  // 1. Semantic Chunking: Generate 5 narrative beats with literal physical visual specifications
  const docData = await generateDocumentaryScript(customTopic);
  logger.info('Topic generated: "%s"', docData.title);

  // 2. Synthesize Realistic Neural VoiceOver
  const voiceover = await generateVoiceOver(docData.fullNarration, {
    id: cycleId,
    voice,
    rate: '+4%'
  });

  const duration = Math.max(30, Math.min(120, Math.ceil(voiceover.duration || 60)));
  const numScenes = docData.scenes.length;
  const sceneDurations = docData.scenes.map(s => Math.max(5, duration * (s.durationPercent || (1 / numScenes))));

  // 3. Literal Keyword Visualizations & Explicit Motion Control
  const renderedSegmentPaths = [];
  const tempFilesToClean = [];

  for (let i = 0; i < docData.scenes.length; i++) {
    const scene = docData.scenes[i];
    const segDur = sceneDurations[i];
    const frameFile = path.resolve('temp', `doc_raw_${cycleId}_${i}.png`);
    const motionVidFile = path.resolve('temp', `doc_motion_${cycleId}_${i}.mp4`);
    tempFilesToClean.push(frameFile, motionVidFile);

    let svgContent = '';
    if (scene.type === 'map_physical') {
      svgContent = renderMapPhysicalSceneSvg(scene);
    } else if (scene.type === 'physical_blueprint') {
      svgContent = renderPhysicalBlueprintSceneSvg(scene);
    } else if (scene.type === 'anomaly_investigation') {
      svgContent = renderAnomalySceneSvg(scene);
    } else if (scene.type === 'infographic_metrics') {
      svgContent = renderInfographicMetricsSceneSvg(scene);
    } else {
      svgContent = renderOutroSceneSvg(scene);
    }

    // Render high-res 1080x1920 SVG to PNG
    await sharp(Buffer.from(svgContent)).png().toFile(frameFile);

    // Apply Explicit Motion Control (Continuous Camera Movement)
    await renderMotionSegment(frameFile, motionVidFile, segDur, scene.cameraMotion || 'slow_push_in');
    renderedSegmentPaths.push(motionVidFile);
  }

  // 4. Concat all motion segments with VoiceOver into final 1080x1920 video
  const concatListFile = path.resolve('temp', `concat_motion_${cycleId}.txt`);
  tempFilesToClean.push(concatListFile);
  fs.writeFileSync(concatListFile, renderedSegmentPaths.map(p => `file '${p}'`).join('\n'));

  const finalOutputPath = path.resolve('uploads', `doc_short_${cycleId}.mp4`);

  await new Promise((resolve, reject) => {
    ffmpeg()
      .input(concatListFile)
      .inputOptions(['-f concat', '-safe 0'])
      .input(voiceover.audioPath)
      .outputOptions([
        '-c:v libx264',
        '-c:a aac',
        `-t ${duration}`,
        '-pix_fmt yuv420p',
        '-movflags +faststart'
      ])
      .output(finalOutputPath)
      .on('start', cmd => logger.info('Rendering Final Motion Short: %s', cmd))
      .on('error', err => reject(err))
      .on('end', () => resolve())
      .run();
  });

  // 5. Zero Local Storage Bloat: Clean up all temp files immediately
  try {
    tempFilesToClean.forEach(f => {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    });
    if (fs.existsSync(voiceover.audioPath)) fs.unlinkSync(voiceover.audioPath);
    logger.info('Cleaned all intermediate files. Storage conserved.');
  } catch (e) {}

  // 6. Metadata & Database
  const cleanTag = docData.topic.toLowerCase().replace(/[^a-zA-Z0-9]/g, '');
  const title = `${docData.title}`;
  const description = `${docData.fullNarration}\n\n#Shorts #Documentary #HindiFacts #${cleanTag} #Mystery #DeepDive #India #Trending`;
  const tags = ['shorts', 'documentary', 'hindifacts', 'deepdive', 'mystery', cleanTag, 'hindi', 'facts'];

  let savedVideo = null;
  try {
    savedVideo = new Video({
      videoId: `DOC_${cycleId}`,
      title,
      description,
      tags,
      videoPath: `/uploads/${path.basename(finalOutputPath)}`,
      duration,
      category: 'investigative_documentary',
      status: 'generated',
      lastUpdated: new Date()
    });
    await savedVideo.save();
  } catch (e) {}

  // 7. Auto Upload if enabled
  let uploadResult = null;
  if (autoUpload) {
    try {
      const ytAuth = await getAuthenticatedOAuth2Client();
      if (ytAuth) {
        logger.info('Uploading Motion Documentary to YouTube...');
        uploadResult = await uploadVideo(finalOutputPath, {
          title,
          description,
          tags,
          privacyStatus
        });
        if (savedVideo) {
          savedVideo.status = 'uploaded';
          savedVideo.youtubeId = uploadResult.id;
          savedVideo.shortsUrl = uploadResult.url;
          savedVideo.uploadedAt = new Date();
          await savedVideo.save();
        }
        logger.info('Uploaded Motion Documentary! URL: %s', uploadResult.url);
      }
    } catch (uploadErr) {
      logger.error('YouTube upload failed: %s', uploadErr.message);
    }
  }

  return {
    success: true,
    topic: docData.topic,
    title,
    duration,
    videoPath: `/uploads/${path.basename(finalOutputPath)}`,
    uploadResult
  };
};

module.exports = {
  createDocumentaryShort
};
