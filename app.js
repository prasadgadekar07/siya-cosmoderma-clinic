/* ==================== SIYA COSMODERMA HUB CLINIC — REAL 3D WEBGL & ADMIN ENGINE (app.js) ==================== */

const CLINIC_WHATSAPP_NUMBER = '918390020346';
const STORAGE_KEY_APPTS = 'siya_clinic_appointments';
const STORAGE_KEY_RX = 'siya_clinic_prescriptions';

let latestPassData = null;
let selectedWizardProtocol = '00 • Private Dermatology Consultation';
let activeZoneIndex = 0;
let activeWalkthroughHeroIdx = 0;

// Three.js 3D Scene References
let heroThreeCtrl = null;
let faceThreeCtrl = null;

// Admin & Rx State
let currentRxId = generateRxCode();
let draftMedications = [];

const protocolFeeMap = {
  '00 • Private Dermatology Consultation': 800,
  '01 • Medical Acne & Scar Remodeling': 2500,
  '02 • Melasma & Cellular Brightening': 2200,
  '03 • Hydra-Infusion Glass Skin Ritual': 3500,
  '04 • Bridal Radiance Couture Program': 6500,
  '05 • PRP & Exosome Hair Restoration': 4500,
  '06 • Triple-Wavelength Laser Hair Reduction': 3000,
  '07 • Pico-Laser Pigmentation & Rejuvenation': 4000,
  '08 • Anti-Aging & Collagen Lift': 5500
};

const wizardProtocolsList = Object.keys(protocolFeeMap);

const signatureProtocolsCards = [
  { code: '01', title: 'Medical Acne & Scar Remodeling', fee: '₹2,500', duration: '45 Mins', desc: 'Salicylic-mandelic clinical peels, comedone care, and fractional RF collagen remodeling for active acne and atrophic scars.', protocol: '01 • Medical Acne & Scar Remodeling' },
  { code: '02', title: 'Melasma & Cellular Brightening', fee: '₹2,200', duration: '40 Mins', desc: 'Tyrosinase-inhibiting meso-infusions and gentle pigment-balancing peels calibrated for stubborn malar melasma.', protocol: '02 • Melasma & Cellular Brightening' },
  { code: '03', title: 'Hydra-Infusion Glass Skin Ritual', fee: '₹3,500', duration: '50 Mins', desc: 'Vortex hydro-dermabrasion paired with hyaluronic peptides and LED phototherapy for deep barrier luminosity.', protocol: '03 • Hydra-Infusion Glass Skin Ritual' },
  { code: '04', title: 'Bridal Radiance Couture Program', fee: '₹6,500', duration: '75 Mins', desc: 'Multi-session pre-wedding skin resurfacing, neck-and-hand brightening, and antioxidant oxygen infusion.', protocol: '04 • Bridal Radiance Couture Program' },
  { code: '05', title: 'PRP & Exosome Hair Restoration', fee: '₹4,500', duration: '60 Mins', desc: 'Autologous platelet-rich plasma and follicular growth factors to arrest hair fall and thicken miniaturized follicles.', protocol: '05 • PRP & Exosome Hair Restoration' },
  { code: '07', title: 'Pico-Laser Pigmentation & Toning', fee: '₹4,000', duration: '35 Mins', desc: 'Ultra-short picosecond photoacoustic pulses that shatter sunspots and uneven melanin without thermal downtime.', protocol: '07 • Pico-Laser Pigmentation & Rejuvenation' }
];

const anatomy3DZones = [
  {
    pill: 'Acne & Texture',
    label: 'Zone 01 • T-Zone & Cheeks',
    tag: 'Zone 01 • Sebum & Pore Architecture',
    title: 'Medical Acne & Scar Remodeling',
    desc: 'Targeted comedone care, salicylic-mandelic chemical resurfacing, and fractional collagen induction to calm active breakouts and smooth dermal texture.',
    protocol: '01 • Medical Acne & Scar Remodeling',
    pos: [0.42, 0.12, 0.92],
    cam: [0.8, 0.25, 3.1],
    color: 0x38bdf8
  },
  {
    pill: 'Melasma & Pigment',
    label: 'Zone 02 • Malar & Zygomatic',
    tag: 'Zone 02 • Melanin Dispersion',
    title: 'Pico-Laser & Melasma Clarity',
    desc: 'Calibrated picosecond photoacoustic pulses and tyrosinase-inhibiting infusions to safely disperse stubborn hyperpigmentation on Indian skin.',
    protocol: '07 • Pico-Laser Pigmentation & Rejuvenation',
    pos: [-0.55, 0.05, 0.85],
    cam: [-1.1, 0.15, 3.0],
    color: 0xe6ce9a
  },
  {
    pill: 'Hydration & Glow',
    label: 'Zone 03 • Epidermal Barrier',
    tag: 'Zone 03 • Stratum Corneum Infusion',
    title: 'Hydra-Infusion Glass Skin Ritual',
    desc: 'Deep hyaluronic acid, ceramide, and peptide delivery that restores lipid barrier resilience and dewy, glass-like skin luminosity.',
    protocol: '03 • Hydra-Infusion Glass Skin Ritual',
    pos: [0.0, -0.22, 1.02],
    cam: [0.0, -0.2, 2.95],
    color: 0x34d399
  },
  {
    pill: 'Hair & Trichology',
    label: 'Zone 04 • Follicular Crown',
    tag: 'Zone 04 • Scalp & Follicle Regeneration',
    title: 'PRP & Exosome Hair Restoration',
    desc: 'Dermoscopic scalp mapping followed by concentrated growth-factor therapy to revitalize dormant hair follicles and improve shaft density.',
    protocol: '05 • PRP & Exosome Hair Restoration',
    pos: [0.0, 0.98, 0.35],
    cam: [0.0, 1.35, 2.85],
    color: 0xf59e0b
  },
  {
    pill: 'Anti-Aging Lift',
    label: 'Zone 05 • Contour & Elastin',
    tag: 'Zone 05 • Dermal Collagen Matrix',
    title: 'Anti-Aging & Collagen Lift',
    desc: 'Thermal radiofrequency remodeling stimulates fresh Type I & III collagen fibers to firm jawline definition and soften fine lines.',
    protocol: '08 • Anti-Aging & Collagen Lift',
    pos: [0.48, -0.58, 0.72],
    cam: [0.95, -0.65, 3.0],
    color: 0xc5a059
  }
];

const walkthroughHeroSlides = [
  {
    label: 'Acne',
    caption: 'Acne & Breakouts — Root-cause scientific treatment.',
    protocol: '01 • Medical Acne & Scar Remodeling',
    img: 'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?auto=format&fit=crop&w=900&q=80'
  },
  {
    label: 'Fungal Infection',
    caption: 'Fungal Infection — Targeted therapy for ringworm & itch relief.',
    protocol: '00 • Private Dermatology Consultation',
    img: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=900&q=80'
  },
  {
    label: 'Dermatitis',
    caption: 'Eczema / Dermatitis — Skin barrier repair and lasting comfort.',
    protocol: '03 • Hydra-Infusion Glass Skin Ritual',
    img: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=900&q=80'
  },
  {
    label: 'Pigmentation',
    caption: 'Pigmentation & Melasma — Pico-laser & brightening protocol.',
    protocol: '07 • Pico-Laser Pigmentation & Rejuvenation',
    img: 'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=900&q=80'
  }
];

const walkthroughConditionDetails = {
  acne: {
    title: 'Acne or Pimples — Clinical Acne Care',
    desc: 'Dr. Vaishnavi Gayake evaluates hormonal patterns, clogged pores, and oil balance to build a personalized clinical treatment and scar remodeling plan.',
    protocol: '01 • Medical Acne & Scar Remodeling',
    img: 'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?auto=format&fit=crop&w=900&q=80'
  },
  pigmentation: {
    title: 'Dark Spots & Pigmentation — Melasma Care',
    desc: 'Sun damage, melasma, and post-acne marks are safely reduced with calibrated pico-laser toning and dermatologist-grade active serums.',
    protocol: '07 • Pico-Laser Pigmentation & Rejuvenation',
    img: 'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=900&q=80'
  },
  dermatitis: {
    title: 'Eczema / Dermatitis — Barrier Recovery',
    desc: 'Soothing infusions and targeted prescription care calm redness, itching, and dryness while strengthening your natural skin barrier.',
    protocol: '03 • Hydra-Infusion Glass Skin Ritual',
    img: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=900&q=80'
  },
  fungal: {
    title: 'Itchy, Red & Circular Patches — Fungal Care',
    desc: 'Properly timed anti-fungal therapy paired with hygiene guidance clears recurring infections and helps prevent flare-ups.',
    protocol: '00 • Private Dermatology Consultation',
    img: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=900&q=80'
  },
  dryskin: {
    title: 'Dry Skin or Wrinkles — Hydration & Lift',
    desc: 'Collagen-stimulating and deep hydration protocols restore skin elasticity, firmness, and long-lasting radiance.',
    protocol: '08 • Anti-Aging & Collagen Lift',
    img: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?auto=format&fit=crop&w=900&q=80'
  }
};

const holisticFactorsByTab = {
  acne: [
    { tag: '1 OF 6', title: 'Hormonal patterns', desc: 'Fluctuations increase sebum production and trigger deep breakouts.' },
    { tag: '2 OF 6', title: 'Oil + clogged pores', desc: 'Excess oil and dead skin cells trap bacteria inside follicles.' },
    { tag: '3 OF 6', title: 'Skincare / cosmetics', desc: 'Comedogenic or harsh products can irritate skin and worsen acne.' },
    { tag: '4 OF 6', title: 'Stress + sleep', desc: 'Elevated cortisol and poor sleep fuel inflammatory flare-ups.' },
    { tag: '5 OF 6', title: 'Diet / metabolic', desc: 'High-glycemic and oily foods can directly affect skin clarity.' },
    { tag: '6 OF 6', title: 'Friction / sweat / picking', desc: 'Sweat, friction, and picking lead to lingering marks and scars.' }
  ],
  dermatitis: [
    { tag: '1 OF 4', title: 'Irritants + allergens', desc: 'Harsh soaps, fragrances, and chemicals trigger sensitivity.' },
    { tag: '2 OF 4', title: 'Dry skin barrier', desc: 'Loss of natural lipids leaves skin itchy and vulnerable.' },
    { tag: '3 OF 4', title: 'Weather changes', desc: 'Cold or low-humidity climates worsen dryness and flaking.' },
    { tag: '4 OF 4', title: 'Stress triggers', desc: 'Mental stress can heighten itching and visible redness.' }
  ],
  fungal: [
    { tag: '1 OF 4', title: 'Heat, sweat + humidity', desc: 'Warm, damp environments accelerate fungal growth.' },
    { tag: '2 OF 4', title: 'Shared items', desc: 'Using shared towels or clothing spreads infection easily.' },
    { tag: '3 OF 4', title: 'Tight clothing', desc: 'Non-breathable fabrics trap moisture against the skin.' },
    { tag: '4 OF 4', title: 'Incomplete course', desc: 'Stopping medication early often causes recurring patches.' }
  ],
  pigmentation: [
    { tag: '1 OF 4', title: 'Sun exposure', desc: 'UV rays stimulate excess melanin and darken existing spots.' },
    { tag: '2 OF 4', title: 'Hormonal melasma', desc: 'Hormonal shifts can produce symmetrical facial pigmentation.' },
    { tag: '3 OF 4', title: 'Post-acne marks', desc: 'Inflammation from healed pimples leaves stubborn dark marks.' },
    { tag: '4 OF 4', title: 'Medications / skincare', desc: 'Certain creams or medications can increase photosensitivity.' }
  ]
};

const quickDermatologyMeds = [
  { label: 'Tab. Doxycycline 100mg', name: 'Tab. Doxycycline 100mg', freq: '1 - 0 - 1 (Morning & Night)', duration: '15 Days', instruction: 'After food with full glass of water' },
  { label: 'Cap. Isotretinoin 20mg', name: 'Cap. Isotretinoin 20mg', freq: '0 - 0 - 1 (At Bedtime)', duration: '30 Days', instruction: 'After dinner; keep lips & skin moisturized' },
  { label: 'Tab. Biotin + Zinc + Amino', name: 'Tab. Biotin 10mg + Zinc + Amino Acids', freq: '1 - 0 - 0 (Morning Only)', duration: '30 Days', instruction: 'After breakfast' },
  { label: 'Adapalene 0.1% Gel', name: 'Adapalene 0.1% Microsphere Gel', freq: 'Apply Thin Layer at Night', duration: '30 Days', instruction: 'Pea-sized amount on dry face 20 mins after washing' },
  { label: 'Azelaic Acid 15% Cream', name: 'Azelaic Acid 15% Cream', freq: 'Apply Twice Daily (AM & PM)', duration: '30 Days', instruction: 'Apply over hyperpigmented / acne-prone zones' },
  { label: 'SPF 50+ PA++++ Sunscreen', name: 'Silicone Matte Sunscreen Gel SPF 50+ PA++++', freq: 'Apply Every Morning (Sunscreen)', duration: '30 Days', instruction: 'Two-finger rule 20 mins before sun exposure' },
  { label: 'Ketoconazole 2% Shampoo', name: 'Ketoconazole 2% + ZPTO Medicated Shampoo', freq: 'Twice Weekly Scalp Wash', duration: '4 Weeks', instruction: 'Leave lather on scalp for 5 minutes before rinsing' }
];

// ==================== INITIALIZATION ====================
document.addEventListener('DOMContentLoaded', () => {
  seedInitialClinicData();
  const page = document.body.getAttribute('data-page');

  if (page === 'patient') {
    const wizDate = document.getElementById('wizDate');
    if (wizDate) {
      const today = new Date().toISOString().split('T')[0];
      wizDate.min = today;
      wizDate.value = today;
      updateLiveClinicStatusBadge();
      setInterval(updateLiveClinicStatusBadge, 60000);
    }

    initHeroThreeSculpture();
    initAnatomyThreeSculpture();
    renderAnatomyZonePills();
    selectAnatomyZone(0);
    renderSignatureProtocols3D();
    renderWizardTreatments();
    renderHolisticFactors('acne');
    initWalkthroughHeroSync();
    initGsapScrollAnimations();
  }

  if (page === 'admin') {
    const followUpInput = document.getElementById('rxFollowUpDate');
    if (followUpInput) {
      const nextDate = new Date();
      nextDate.setDate(nextDate.getDate() + 15);
      followUpInput.value = nextDate.toISOString().split('T')[0];
    }
    renderQuickMedChips();
    syncLiveRxPreview();
    refreshAdminDashboard();
  }

  syncClinicDataFromServer();
  if (window.lucide) lucide.createIcons();
});

// ==================== WALKTHROUGH HERO SYNC, MODALS & TRACKS ====================
function initWalkthroughHeroSync() {
  if (!document.getElementById('walkthroughHeroCaption')) return;
  selectWalkthroughHero(0);
  setInterval(() => {
    selectWalkthroughHero((activeWalkthroughHeroIdx + 1) % walkthroughHeroSlides.length);
  }, 4000);
}

function selectWalkthroughHero(idx) {
  activeWalkthroughHeroIdx = ((idx % walkthroughHeroSlides.length) + walkthroughHeroSlides.length) % walkthroughHeroSlides.length;
  const slide = walkthroughHeroSlides[activeWalkthroughHeroIdx];

  const captionEl = document.getElementById('walkthroughHeroCaption');
  const titleEl = document.getElementById('heroSyncCondition');
  const badgeEl = document.getElementById('heroSyncBadge');
  const imgEl = document.getElementById('heroSyncImage');

  if (captionEl) captionEl.textContent = slide.caption;
  if (titleEl) titleEl.textContent = slide.label;
  if (badgeEl) badgeEl.textContent = `${slide.label} Care`;
  if (imgEl && slide.img) imgEl.src = slide.img;

  document.querySelectorAll('[data-hero-pill]').forEach((btn, i) => {
    btn.className = i === activeWalkthroughHeroIdx
      ? 'px-3.5 py-1.5 rounded-full text-xs font-bold bg-obsidian text-gold-light border border-gold transition'
      : 'px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white text-obsidian border border-stoneBorder hover:border-gold transition';
  });
}

function openWalkthroughConditionModal(key) {
  const modal = document.getElementById('walkthroughConditionModal');
  const data = walkthroughConditionDetails[key];
  if (!modal || !data) return;

  const imgEl = document.getElementById('walkthroughModalImg');
  if (imgEl && data.img) imgEl.src = data.img;

  document.getElementById('walkthroughModalTitle').textContent = data.title;
  document.getElementById('walkthroughModalDesc').textContent = data.desc;

  const bookBtn = document.getElementById('walkthroughModalBookBtn');
  if (bookBtn) {
    bookBtn.onclick = () => {
      closeWalkthroughConditionModal();
      quickSelectProtocolAndScroll(data.protocol);
    };
  }
  modal.classList.remove('hidden');
}

function closeWalkthroughConditionModal() {
  document.getElementById('walkthroughConditionModal')?.classList.add('hidden');
}

function scrollLuxTrack(trackId, distance) {
  document.getElementById(trackId)?.scrollBy({ left: distance, behavior: 'smooth' });
}

function renderHolisticFactors(condition, activeBtn) {
  const track = document.getElementById('holisticFactorTrack');
  const items = holisticFactorsByTab[condition];
  if (!track || !items) return;

  if (activeBtn) {
    document.querySelectorAll('[data-holistic-tab]').forEach((b) => {
      b.className = 'px-4 py-2 rounded-full text-xs font-semibold bg-white text-obsidian border border-stoneBorder hover:border-gold transition';
    });
    activeBtn.className = 'px-4 py-2 rounded-full text-xs font-bold bg-obsidian text-gold-light border border-gold transition';
  }

  track.innerHTML = items.map((item) => `
    <div class="min-w-[260px] shrink-0 rounded-2xl glass-editorial p-5 space-y-2">
      <span class="text-[11px] font-mono font-bold text-gold-bronze uppercase">${escapeHtml(item.tag)}</span>
      <h4 class="font-display text-xl text-obsidian font-semibold">${escapeHtml(item.title)}</h4>
      <p class="text-xs text-mutedInk leading-relaxed">${escapeHtml(item.desc)}</p>
    </div>
  `).join('');
  track.scrollLeft = 0;
}

// ==================== REAL THREE.JS 3D HERO SCULPTURE ====================
function initHeroThreeSculpture() {
  const container = document.getElementById('heroThreeCanvas');
  if (!container || !window.THREE) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(0, 0, 5.4);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xfbf9f5, 0.65));

  const keyLight = new THREE.DirectionalLight(0xffe6b3, 2.2);
  keyLight.position.set(4, 5, 6);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x38bdf8, 2.0, 15);
  rimLight.position.set(-4, -3, 3);
  scene.add(rimLight);

  const goldCoreLight = new THREE.PointLight(0xd9c293, 2.5, 12);
  goldCoreLight.position.set(0, 0, 2);
  scene.add(goldCoreLight);

  const group = new THREE.Group();
  scene.add(group);

  const glassOrb = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.55, 4),
    new THREE.MeshPhysicalMaterial({
      color: 0xe6ce9a,
      metalness: 0.12,
      roughness: 0.08,
      transmission: 0.72,
      transparent: true,
      opacity: 0.78,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06
    })
  );
  group.add(glassOrb);

  const coreMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.82, 2),
    new THREE.MeshStandardMaterial({ color: 0xc5a059, metalness: 0.88, roughness: 0.18 })
  );
  group.add(coreMesh);

  const ring1 = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.022, 16, 120),
    new THREE.MeshStandardMaterial({ color: 0xe6ce9a, metalness: 0.9, roughness: 0.2 })
  );
  ring1.rotation.set(Math.PI * 0.35, Math.PI * 0.15, 0);
  group.add(ring1);

  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.42, 0.014, 16, 120),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.25 })
  );
  ring2.rotation.set(-Math.PI * 0.28, -Math.PI * 0.22, 0);
  group.add(ring2);

  const peptideGroup = new THREE.Group();
  const sphereGeo = new THREE.SphereGeometry(0.055, 16, 16);
  const sphereMat = new THREE.MeshStandardMaterial({ color: 0xf0dda8, metalness: 0.85, roughness: 0.15 });
  for (let i = 0; i < 28; i++) {
    const dot = new THREE.Mesh(sphereGeo, sphereMat);
    const phi = Math.acos(-1 + (2 * i) / 28);
    const theta = Math.sqrt(28 * Math.PI) * phi;
    const radius = 1.9 + (i % 3) * 0.22;
    dot.position.set(
      radius * Math.cos(theta) * Math.sin(phi),
      radius * Math.sin(theta) * Math.sin(phi),
      radius * Math.cos(phi)
    );
    peptideGroup.add(dot);
  }
  group.add(peptideGroup);

  let targetRotX = 0;
  let targetRotY = 0;
  let isDragging = false;
  let prevX = 0;
  let prevY = 0;

  container.addEventListener('pointerdown', (e) => {
    isDragging = true;
    prevX = e.clientX;
    prevY = e.clientY;
  });
  window.addEventListener('pointerup', () => { isDragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (isDragging) {
      targetRotY += (e.clientX - prevX) * 0.008;
      targetRotX += (e.clientY - prevY) * 0.008;
      prevX = e.clientX;
      prevY = e.clientY;
    } else {
      const rect = container.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
        targetRotY = ((e.clientX - rect.left) / rect.width - 0.5) * 0.65;
        targetRotX = ((e.clientY - rect.top) / rect.height - 0.5) * 0.45;
      }
    }
  });

  window.addEventListener('resize', () => {
    if (!container.clientWidth) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    glassOrb.rotation.y = t * 0.22;
    coreMesh.rotation.y = -t * 0.45;
    coreMesh.rotation.x = t * 0.3;
    ring1.rotation.z = t * 0.18;
    ring2.rotation.z = -t * 0.14;
    peptideGroup.rotation.y = t * 0.12;

    group.rotation.y += (targetRotY - group.rotation.y) * 0.06;
    group.rotation.x += (targetRotX - group.rotation.x) * 0.06;

    renderer.render(scene, camera);
  }
  animate();
  heroThreeCtrl = { scene, camera, renderer };
}

// ==================== REAL THREE.JS 3D ANATOMICAL DIAGNOSTIC SCULPTURE ====================
function initAnatomyThreeSculpture() {
  const container = document.getElementById('faceThreeCanvas');
  if (!container || !window.THREE) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(0, 0.15, 3.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xfbf9f5, 0.7));
  const key = new THREE.DirectionalLight(0xffe6b3, 2.0);
  key.position.set(3, 4, 5);
  scene.add(key);

  const rim = new THREE.PointLight(0x38bdf8, 1.8, 12);
  rim.position.set(-3, 2, -2);
  scene.add(rim);

  const bustGroup = new THREE.Group();
  scene.add(bustGroup);

  const headGeo = new THREE.SphereGeometry(1.0, 48, 48);
  headGeo.scale(0.84, 1.16, 0.94);

  const headSolid = new THREE.Mesh(
    headGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0x1a352c,
      metalness: 0.35,
      roughness: 0.25,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12
    })
  );
  bustGroup.add(headSolid);

  const wireGeo = new THREE.SphereGeometry(1.012, 24, 24);
  wireGeo.scale(0.84, 1.16, 0.94);
  bustGroup.add(new THREE.Mesh(
    wireGeo,
    new THREE.MeshBasicMaterial({ color: 0xc5a059, wireframe: true, transparent: true, opacity: 0.22 })
  ));

  const scanHalo = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.012, 16, 100),
    new THREE.MeshBasicMaterial({ color: 0xe6ce9a, transparent: true, opacity: 0.55 })
  );
  scanHalo.rotation.x = Math.PI / 2;
  bustGroup.add(scanHalo);

  const markerMeshes = anatomy3DZones.map((z) => {
    const markerGroup = new THREE.Group();
    markerGroup.position.set(z.pos[0], z.pos[1], z.pos[2]);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 20, 20),
      new THREE.MeshBasicMaterial({ color: z.color })
    );
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.075, 0.115, 24),
      new THREE.MeshBasicMaterial({ color: z.color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    halo.lookAt(0, 0, 5);
    markerGroup.add(core);
    markerGroup.add(halo);
    bustGroup.add(markerGroup);
    return { group: markerGroup };
  });

  let rotY = 0;
  let rotX = 0;
  const targetCamPos = new THREE.Vector3(0, 0.15, 3.2);
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  container.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    rotY += (e.clientX - lastX) * 0.01;
    rotX = Math.max(-0.5, Math.min(0.5, rotX + (e.clientY - lastY) * 0.008));
    lastX = e.clientX;
    lastY = e.clientY;
  });

  window.addEventListener('resize', () => {
    if (!container.clientWidth) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    scanHalo.position.y = Math.sin(t * 1.4) * 0.85;
    if (!dragging) {
      bustGroup.rotation.y += (rotY + Math.sin(t * 0.5) * 0.14 - bustGroup.rotation.y) * 0.06;
      bustGroup.rotation.x += (rotX - bustGroup.rotation.x) * 0.06;
    } else {
      bustGroup.rotation.y += (rotY - bustGroup.rotation.y) * 0.15;
      bustGroup.rotation.x += (rotX - bustGroup.rotation.x) * 0.15;
    }

    camera.position.lerp(targetCamPos, 0.06);
    camera.lookAt(0, 0.05, 0);

    markerMeshes.forEach((m, idx) => {
      const active = idx === activeZoneIndex;
      m.group.scale.setScalar(active ? 1.45 + Math.sin(t * 5) * 0.15 : 0.85);
    });

    renderer.render(scene, camera);
  }
  animate();

  faceThreeCtrl = {
    focusZone(idx) {
      const z = anatomy3DZones[idx];
      if (!z) return;
      targetCamPos.set(z.cam[0], z.cam[1], z.cam[2]);
      rotY = z.pos[0] * 0.45;
      rotX = -z.pos[1] * 0.25;
    }
  };
}

function renderAnatomyZonePills() {
  const wrap = document.getElementById('anatomyZonePills');
  if (!wrap) return;
  wrap.innerHTML = anatomy3DZones.map((z, idx) => `
    <button type="button" onclick="selectAnatomyZone(${idx})" id="az-pill-${idx}" class="px-4 py-2 rounded-full text-xs font-semibold border transition">
      ${escapeHtml(z.pill)}
    </button>
  `).join('');
}

function selectAnatomyZone(idx) {
  activeZoneIndex = idx;
  const z = anatomy3DZones[idx];
  if (!z) return;

  anatomy3DZones.forEach((_, i) => {
    const btn = document.getElementById(`az-pill-${i}`);
    if (!btn) return;
    btn.className = i === idx
      ? 'px-4 py-2 rounded-full text-xs font-bold bg-obsidian text-gold-light border border-gold shadow-md transition'
      : 'px-4 py-2 rounded-full text-xs font-semibold bg-white text-obsidian border border-stoneBorder hover:border-gold transition';
  });

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setText('threeActiveZoneLabel', z.label);
  setText('zoneTag', z.tag);
  setText('zoneTitle', z.title);
  setText('zoneDesc', z.desc);
  setText('zoneProtocol', z.protocol);

  if (faceThreeCtrl) faceThreeCtrl.focusZone(idx);
}

function bookSelectedZoneProtocol() {
  const z = anatomy3DZones[activeZoneIndex];
  if (z) {
    selectedWizardProtocol = z.protocol;
    renderWizardTreatments();
  }
  document.getElementById('scene-booking')?.scrollIntoView({ behavior: 'smooth' });
}

// ==================== 3D TILT PROTOCOL CARDS ====================
function renderSignatureProtocols3D() {
  const grid = document.getElementById('protocolsGrid3D');
  if (!grid) return;

  grid.innerHTML = signatureProtocolsCards.map((item) => `
    <div class="card-3d-tilt rounded-[2rem] glass-editorial p-7 flex flex-col justify-between space-y-6">
      <div class="card-3d-inner space-y-4">
        <div class="flex items-center justify-between">
          <span class="w-10 h-10 rounded-xl bg-obsidian text-gold-light border border-gold/40 font-mono text-xs font-bold flex items-center justify-center">
            ${item.code}
          </span>
          <span class="px-3 py-1 rounded-full bg-gold-pale border border-gold/40 text-gold-bronze text-xs font-bold">
            ${item.fee} &bull; ${item.duration}
          </span>
        </div>
        <h3 class="font-display text-2xl text-obsidian font-semibold leading-snug">${escapeHtml(item.title)}</h3>
        <p class="text-xs sm:text-sm text-mutedInk leading-relaxed">${escapeHtml(item.desc)}</p>
      </div>

      <button type="button" onclick="quickSelectProtocolAndScroll('${item.protocol.replace(/'/g, "\\'")}')" class="w-full py-3 px-5 rounded-full bg-ivorySilk hover:bg-obsidian text-obsidian hover:text-gold-light border border-stoneBorder hover:border-gold text-xs font-bold uppercase tracking-[0.14em] transition">
        Book This Protocol &rarr;
      </button>
    </div>
  `).join('');

  grid.querySelectorAll('.card-3d-tilt').forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -10;
      const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
      card.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = 'rotateX(0deg) rotateY(0deg)';
    });
  });
}

function quickSelectProtocolAndScroll(protocol) {
  selectedWizardProtocol = protocol;
  renderWizardTreatments();
  document.getElementById('scene-booking')?.scrollIntoView({ behavior: 'smooth' });
}

// ==================== GSAP SCROLL STORYTELLING ====================
function initGsapScrollAnimations() {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  gsap.from('.hero-stagger', {
    y: 26,
    opacity: 0,
    duration: 0.9,
    stagger: 0.14,
    ease: 'power3.out'
  });
}

// ==================== STORAGE HELPERS ====================
function seedInitialClinicData() {
  const todayStr = new Date().toISOString().split('T')[0];
  if (!localStorage.getItem(STORAGE_KEY_APPTS)) {
    localStorage.setItem(STORAGE_KEY_APPTS, JSON.stringify([
      { passId: 'SCH-4812', name: 'Ananya Kulkarni', phone: '9823044120', protocol: '01 • Medical Acne & Scar Remodeling', date: todayStr, slot: 'Morning Suite (10:30 AM – 1:30 PM)', notes: '26 / F • Cheek acne scars', fee: 2500, status: 'Confirmed' },
      { passId: 'SCH-5190', name: 'Rohan Deshmukh', phone: '9765411890', protocol: '05 • PRP & Exosome Hair Restoration', date: todayStr, slot: 'Evening Suite (5:30 PM – 8:30 PM)', notes: '32 / M • Hair thinning', fee: 4500, status: 'Pending' }
    ]));
  }
  if (!localStorage.getItem(STORAGE_KEY_RX)) {
    localStorage.setItem(STORAGE_KEY_RX, JSON.stringify([]));
  }
}

function getAppointments() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY_APPTS)) || []; } catch (e) { return []; }
}
function saveAppointments(list) {
  localStorage.setItem(STORAGE_KEY_APPTS, JSON.stringify(list));
}
function getPrescriptions() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY_RX)) || []; } catch (e) { return []; }
}
function savePrescriptions(list) {
  localStorage.setItem(STORAGE_KEY_RX, JSON.stringify(list));
}
function generateRxCode() {
  return 'RX-' + Math.floor(1000 + Math.random() * 9000);
}

// ==================== BOOKING HELPERS ====================
function renderWizardTreatments() {
  const select = document.getElementById('wizProtocolSelect');
  if (select) {
    select.innerHTML = wizardProtocolsList.map((p) => {
      const fee = protocolFeeMap[p] || 800;
      const selected = p === selectedWizardProtocol ? 'selected' : '';
      return `<option value="${escapeHtml(p)}" ${selected}>${escapeHtml(p)} — ₹${fee.toLocaleString('en-IN')}</option>`;
    }).join('');
    updateBookingFeePreview();
  }
}

function updateBookingFeePreview() {
  const select = document.getElementById('wizProtocolSelect');
  if (select) selectedWizardProtocol = select.value;
  const feeEl = document.getElementById('bookingFeePreview');
  if (!feeEl) return;
  const fee = protocolFeeMap[selectedWizardProtocol] || 800;
  feeEl.textContent = '₹' + fee.toLocaleString('en-IN');
}

function submitSingleScreenBooking(e) {
  e.preventDefault();
  const select = document.getElementById('wizProtocolSelect');
  if (select) selectedWizardProtocol = select.value;

  const name = document.getElementById('wizName').value.trim();
  const phone = document.getElementById('wizPhone').value.trim();
  const date = document.getElementById('wizDate').value;
  const slot = document.getElementById('wizSlot').value;
  const notes = document.getElementById('wizNotes').value.trim();

  if (!name || phone.replace(/\D/g, '').length < 10) {
    alert('Please enter your Full Name and valid 10-digit Phone / WhatsApp number.');
    return;
  }

  const passId = 'SCH-' + Math.floor(1000 + Math.random() * 9000);
  const apptObj = {
    passId,
    name,
    phone,
    protocol: selectedWizardProtocol,
    date,
    slot,
    notes,
    fee: protocolFeeMap[selectedWizardProtocol] || 800,
    status: 'Pending'
  };

  latestPassData = apptObj;
  const list = getAppointments();
  list.unshift(apptObj);
  saveAppointments(list);
  postAppointmentToServer(apptObj);

  document.getElementById('wizPassId').textContent = `#${passId}`;
  document.getElementById('wizPassSummary').innerHTML = `
    <div><span class="text-gold-light block text-[10px] uppercase">Patient</span><strong>${escapeHtml(name)}</strong></div>
    <div><span class="text-gold-light block text-[10px] uppercase">Phone</span><strong>${escapeHtml(phone)}</strong></div>
    <div class="sm:col-span-2"><span class="text-gold-light block text-[10px] uppercase">Protocol</span><strong>${escapeHtml(selectedWizardProtocol)}</strong></div>
    <div><span class="text-gold-light block text-[10px] uppercase">Date &amp; Slot</span><strong>${escapeHtml(date)} • ${escapeHtml(slot)}</strong></div>
  `;

  document.getElementById('singleScreenBookingForm').classList.add('hidden');
  document.getElementById('bookingPassConfirmation').classList.remove('hidden');

  if (window.confetti) {
    confetti({ particleCount: 85, spread: 70, origin: { y: 0.65 }, colors: ['#C5A059', '#E6CE9A', '#11241E', '#FBF9F5'] });
  }
}

function resetSingleScreenBooking() {
  document.getElementById('singleScreenBookingForm').reset();
  document.getElementById('singleScreenBookingForm').classList.remove('hidden');
  document.getElementById('bookingPassConfirmation').classList.add('hidden');
  renderWizardTreatments();
}

function confirmPassViaWhatsApp() {
  if (!latestPassData) return;
  const { passId, name, phone, protocol, date, slot } = latestPassData;
  const msg = `SIYA COSMODERMA HUB CLINIC — PASS #${passId}\nDoctor: Dr. Vaishnavi Gayake\nPatient: ${name}\nPhone: ${phone}\nProtocol: ${protocol}\nDate: ${date}\nSlot: ${slot}`;
  window.open(`https://wa.me/${CLINIC_WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
}

function openWhatsAppConcierge() {
  const msg = 'Greetings Siya Cosmoderma Hub Clinic (Dr. Vaishnavi Gayake), Kannad — I would like to book a consultation.';
  window.open(`https://wa.me/${CLINIC_WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
}

// ==================== ADMIN PORTAL & A4 RX STUDIO (admin.html) ====================
async function handleAdminPinUnlock(e) {
  e.preventDefault();
  const pin = document.getElementById('adminPinInput').value.trim();
  let ok = (pin === '1234');

  if (!ok) {
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin })
      });
      if (res.ok) ok = true;
    } catch (err) {}
  }

  if (ok) {
    document.getElementById('pinErrorMsg').classList.add('hidden');
    document.getElementById('adminPinGate').classList.add('hidden');
    document.getElementById('adminDashboardContent').classList.remove('hidden');
    await syncClinicDataFromServer();
    refreshAdminDashboard();
    if (window.lucide) lucide.createIcons();
  } else {
    document.getElementById('pinErrorMsg').classList.remove('hidden');
  }
}

function lockAdminPortal() {
  document.getElementById('adminDashboardContent').classList.add('hidden');
  document.getElementById('adminPinGate').classList.remove('hidden');
}

function switchAdminTab(tabName) {
  ['appointments', 'rxStudio', 'rxArchive'].forEach((t) => {
    document.getElementById(`adminPanel-${t}`)?.classList.toggle('hidden', t !== tabName);
    const btn = document.getElementById(`adminTab-${t}`);
    if (btn) {
      btn.className = t === tabName
        ? 'admin-subtab px-6 py-3 rounded-full text-xs uppercase tracking-[0.15em] font-semibold bg-obsidian text-gold-light border border-gold/50 shadow-md inline-flex items-center gap-2 transition'
        : 'admin-subtab px-6 py-3 rounded-full text-xs uppercase tracking-[0.15em] font-semibold bg-white text-obsidian border border-stoneBorder hover:border-gold inline-flex items-center gap-2 transition';
    }
  });
  if (tabName === 'appointments') renderAdminAppointments();
  if (tabName === 'rxArchive') renderRxArchive();
  if (tabName === 'rxStudio') syncLiveRxPreview();
  if (window.lucide) lucide.createIcons();
}

function refreshAdminDashboard() {
  const totalEl = document.getElementById('kpiTotalAppts');
  if (!totalEl) return;
  const appts = getAppointments();
  const rxs = getPrescriptions();
  totalEl.textContent = appts.length;
  document.getElementById('kpiPendingAppts').textContent = appts.filter((a) => a.status === 'Pending').length;
  document.getElementById('kpiTotalRx').textContent = rxs.length;
  const rev = appts.filter((a) => a.status !== 'Cancelled').reduce((s, a) => s + (Number(a.fee) || 800), 0);
  document.getElementById('kpiRevenue').textContent = '₹' + rev.toLocaleString('en-IN');
  renderAdminAppointments();
  renderRxArchive();
}

async function updateAppointmentStatus(passId, newStatus) {
  const list = getAppointments();
  const idx = list.findIndex((a) => a.passId === passId);
  if (idx === -1) return;
  list[idx].status = newStatus;
  saveAppointments(list);
  refreshAdminDashboard();

  try {
    await fetch(`/api/appointments/${encodeURIComponent(passId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    });
  } catch (e) {}
}

function renderAdminAppointments() {
  const tbody = document.getElementById('adminAppointmentsTbody');
  if (!tbody) return;
  const q = (document.getElementById('apptSearchInput')?.value || '').toLowerCase();
  const st = document.getElementById('apptStatusFilter')?.value || 'all';
  const rows = getAppointments().filter((a) =>
    (st === 'all' || a.status === st) &&
    (a.name.toLowerCase().includes(q) || a.phone.toLowerCase().includes(q) || a.passId.toLowerCase().includes(q))
  );

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-mutedInk italic">No appointments found.</td></tr>`;
    return;
  }

  const statusStyles = {
    Pending: 'bg-amber-50 text-amber-800 border-amber-300',
    Confirmed: 'bg-sky-50 text-sky-800 border-sky-300',
    Completed: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    Cancelled: 'bg-red-50 text-red-700 border-red-300'
  };

  tbody.innerHTML = rows.map((a) => `
    <tr class="hover:bg-ivorySilk/70">
      <td class="py-4 px-5 font-mono font-bold text-obsidian">#${escapeHtml(a.passId)}</td>
      <td class="py-4 px-5"><strong>${escapeHtml(a.name)}</strong><div class="text-xs text-mutedInk">${escapeHtml(a.phone)}</div></td>
      <td class="py-4 px-5">${escapeHtml(a.protocol)}</td>
      <td class="py-4 px-5">${escapeHtml(a.date)}<div class="text-xs text-mutedInk">${escapeHtml(a.slot)}</div></td>
      <td class="py-4 px-5 font-semibold">₹${(Number(a.fee) || 800).toLocaleString('en-IN')}</td>
      <td class="py-4 px-5">
        <select onchange="updateAppointmentStatus('${escapeHtml(a.passId)}', this.value)" class="px-2.5 py-1 rounded-full border text-xs font-semibold cursor-pointer ${statusStyles[a.status] || statusStyles.Pending}">
          ${['Pending', 'Confirmed', 'Completed', 'Cancelled'].map((s) => `<option value="${s}" ${a.status === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </td>
      <td class="py-4 px-5 text-right space-x-1">
        <button type="button" onclick="launchRxForPatient('${escapeHtml(a.passId)}')" class="px-3 py-1.5 rounded-lg bg-obsidian text-gold-light text-xs font-semibold">Write Rx</button>
        <button type="button" onclick="deleteAppointment('${escapeHtml(a.passId)}')" class="px-2.5 py-1.5 rounded-lg text-red-600 hover:bg-red-50 text-xs">Del</button>
      </td>
    </tr>
  `).join('');
}

function deleteAppointment(passId) {
  saveAppointments(getAppointments().filter((a) => a.passId !== passId));
  refreshAdminDashboard();
  deleteAppointmentOnServer(passId);
}

function openWalkInModal() { document.getElementById('walkInModal')?.classList.remove('hidden'); }
function closeWalkInModal() { document.getElementById('walkInModal')?.classList.add('hidden'); }

function handleWalkInSubmit(e) {
  e.preventDefault();
  const name = document.getElementById('walkInName').value.trim();
  const phone = document.getElementById('walkInPhone').value.trim();
  const protocol = document.getElementById('walkInProtocol').value;
  const notes = document.getElementById('walkInNotes').value.trim();
  const walkInObj = {
    passId: 'SCH-' + Math.floor(1000 + Math.random() * 9000),
    name,
    phone,
    protocol,
    date: new Date().toISOString().split('T')[0],
    slot: 'Walk-In Priority OPD',
    notes,
    fee: protocolFeeMap[protocol] || 800,
    status: 'Confirmed'
  };
  const list = getAppointments();
  list.unshift(walkInObj);
  saveAppointments(list);
  postAppointmentToServer(walkInObj);
  e.target.reset();
  closeWalkInModal();
  refreshAdminDashboard();
}

function renderQuickMedChips() {
  const c = document.getElementById('quickMedChips');
  if (!c) return;
  c.innerHTML = quickDermatologyMeds.map((m, i) => `<button type="button" onclick="applyQuickMed(${i})" class="px-2.5 py-1 rounded-full bg-white hover:bg-obsidian text-obsidian hover:text-gold-light border border-stoneBorder text-[11px]">+ ${escapeHtml(m.label)}</button>`).join('');
}

function applyQuickMed(i) {
  const m = quickDermatologyMeds[i];
  if (!m) return;
  document.getElementById('medNameInput').value = m.name;
  document.getElementById('medFreqInput').value = m.freq;
  document.getElementById('medDurationInput').value = m.duration;
  document.getElementById('medInstructionInput').value = m.instruction;
}

function launchRxForPatient(passId) {
  const appt = getAppointments().find((a) => a.passId === passId);
  if (!appt) return;
  currentRxId = generateRxCode();
  draftMedications = [];
  document.getElementById('rxPatientName').value = appt.name;
  document.getElementById('rxPatientPhone').value = appt.phone;
  if (document.getElementById('rxLinkedBooking')) document.getElementById('rxLinkedBooking').value = '#' + appt.passId;
  document.getElementById('rxDiagnosis').value = appt.protocol;
  switchAdminTab('rxStudio');
  renderComposerMedList();
  syncLiveRxPreview();
}

function addMedicineToRx() {
  const name = document.getElementById('medNameInput').value.trim();
  if (!name) return;
  draftMedications.push({
    name,
    freq: document.getElementById('medFreqInput').value,
    duration: document.getElementById('medDurationInput').value.trim() || '15 Days',
    instruction: document.getElementById('medInstructionInput').value.trim() || 'As directed'
  });
  document.getElementById('medNameInput').value = '';
  renderComposerMedList();
  syncLiveRxPreview();
}

function removeMedicineFromRx(idx) {
  draftMedications.splice(idx, 1);
  renderComposerMedList();
  syncLiveRxPreview();
}

function renderComposerMedList() {
  const el = document.getElementById('composerMedList');
  if (!el) return;
  el.innerHTML = draftMedications.map((m, i) => `<div class="flex items-center justify-between px-3 py-2 rounded-xl bg-ivorySilk border border-stoneBorder text-xs"><span><strong>${escapeHtml(m.name)}</strong> (${escapeHtml(m.freq)})</span><button type="button" onclick="removeMedicineFromRx(${i})" class="text-red-600 font-bold">✕</button></div>`).join('');
}

function syncLiveRxPreview() {
  const rxIdEl = document.getElementById('previewRxId');
  if (!rxIdEl) return;
  rxIdEl.textContent = '#' + currentRxId;
  document.getElementById('previewPatientName').textContent = document.getElementById('rxPatientName')?.value.trim() || '[Enter Patient Name]';
  document.getElementById('previewAgeGender').textContent = document.getElementById('rxAgeGender')?.value.trim() || '—';
  document.getElementById('previewPhonePass').textContent = document.getElementById('rxPatientPhone')?.value.trim() || '—';
  document.getElementById('previewDiagnosis').textContent = document.getElementById('rxDiagnosis')?.value.trim() || '—';
  document.getElementById('previewAdvice').textContent = document.getElementById('rxAdvice')?.value.trim() || '';
  document.getElementById('previewFollowUp').textContent = document.getElementById('rxFollowUpDate')?.value || 'After 15 Days';

  const tbody = document.getElementById('previewMedTableBody');
  tbody.innerHTML = draftMedications.length
    ? draftMedications.map((m, i) => `<tr><td class="py-2.5 px-3">${i + 1}</td><td class="py-2.5 px-3 font-bold">${escapeHtml(m.name)}</td><td class="py-2.5 px-3">${escapeHtml(m.freq)}</td><td class="py-2.5 px-3">${escapeHtml(m.duration)}</td><td class="py-2.5 px-3">${escapeHtml(m.instruction)}</td></tr>`).join('')
    : `<tr><td colspan="5" class="py-6 text-center text-mutedInk italic">No medications added yet.</td></tr>`;
}

function saveAndPrintRx(doPrint) {
  const patientName = document.getElementById('rxPatientName').value.trim();
  if (!patientName) { alert('Please enter Patient Name.'); return; }
  const rec = {
    rxId: currentRxId,
    date: new Date().toISOString().split('T')[0],
    patientName,
    ageGender: document.getElementById('rxAgeGender')?.value.trim() || '—',
    phone: document.getElementById('rxPatientPhone')?.value.trim() || '—',
    diagnosis: document.getElementById('rxDiagnosis')?.value.trim() || 'Dermatology Evaluation',
    medications: [...draftMedications],
    advice: document.getElementById('rxAdvice')?.value.trim() || '',
    followUpDate: document.getElementById('rxFollowUpDate')?.value || 'After 15 Days'
  };
  const existing = getPrescriptions().filter((r) => r.rxId !== rec.rxId);
  existing.unshift(rec);
  savePrescriptions(existing);
  postPrescriptionToServer(rec);
  refreshAdminDashboard();
  if (doPrint) setTimeout(() => window.print(), 200);
}

function resetRxComposer() {
  currentRxId = generateRxCode();
  draftMedications = [];
  document.getElementById('rxPatientName').value = '';
  document.getElementById('rxDiagnosis').value = '';
  renderComposerMedList();
  syncLiveRxPreview();
}

function shareCurrentRxWhatsApp() {
  const p = document.getElementById('rxPatientName').value.trim() || 'Patient';
  const msg = `Siya Cosmoderma Hub Clinic — Rx #${currentRxId} for ${p} (Dr. Vaishnavi Gayake, Kannad)`;
  window.open(`https://wa.me/${CLINIC_WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
}

function renderRxArchive() {
  const tbody = document.getElementById('rxArchiveTbody');
  if (!tbody) return;
  const q = (document.getElementById('rxArchiveSearchInput')?.value || '').toLowerCase().trim();
  const rxs = getPrescriptions().filter((r) =>
    !q ||
    (r.patientName || '').toLowerCase().includes(q) ||
    (r.phone || '').toLowerCase().includes(q) ||
    (r.diagnosis || '').toLowerCase().includes(q) ||
    (r.rxId || '').toLowerCase().includes(q)
  );

  tbody.innerHTML = rxs.length
    ? rxs.map((r) => `
      <tr class="hover:bg-ivorySilk/70">
        <td class="py-3.5 px-5 font-mono font-bold">#${escapeHtml(r.rxId)}</td>
        <td class="py-3.5 px-5 font-mono text-xs">${escapeHtml(r.date || '—')}</td>
        <td class="py-3.5 px-5 font-semibold">${escapeHtml(r.patientName)}<div class="text-[11px] text-mutedInk">${escapeHtml(r.phone || '')}</div></td>
        <td class="py-3.5 px-5">${escapeHtml(r.diagnosis || '—')}</td>
        <td class="py-3.5 px-5">${(r.medications || []).length} Item(s)</td>
        <td class="py-3.5 px-5 text-right space-x-1.5">
          <button type="button" onclick="openRxDetailsModal('${escapeHtml(r.rxId)}')" class="px-3 py-1.5 rounded-lg bg-obsidian text-gold-light border border-gold/40 hover:bg-obsidian-light text-xs font-semibold transition">
            View Details
          </button>
          <button type="button" onclick="repeatPrescriptionInStudio('${escapeHtml(r.rxId)}')" class="px-3 py-1.5 rounded-lg bg-gold-pale text-obsidian border border-gold text-xs font-semibold transition">
            Repeat Rx
          </button>
        </td>
      </tr>
    `).join('')
    : `<tr><td colspan="6" class="py-8 text-center text-mutedInk italic">No saved prescriptions yet.</td></tr>`;
}

function openRxDetailsModal(rxId) {
  const r = getPrescriptions().find((x) => x.rxId === rxId);
  const modal = document.getElementById('rxDetailsModal');
  if (!r || !modal) return;

  document.getElementById('detailRxBadge').textContent = `#${r.rxId}`;
  document.getElementById('detailPatientTitle').textContent = r.patientName || 'Patient';
  document.getElementById('detailVisitDate').textContent = r.date || '—';
  document.getElementById('detailPatientMeta').textContent = `${r.ageGender || '—'} • ${r.phone || '—'}`;
  document.getElementById('detailFollowUp').textContent = r.followUpDate || '—';
  document.getElementById('detailDiagnosis').textContent = r.diagnosis || 'Dermatology Evaluation';
  document.getElementById('detailAdvice').textContent = r.advice || 'Follow prescribed dosage and sunscreen/skincare routine as advised.';

  const medListEl = document.getElementById('detailMedList');
  const meds = Array.isArray(r.medications) ? r.medications : [];
  if (!meds.length) {
    medListEl.innerHTML = `<div class="p-3.5 rounded-xl bg-ivorySilk border border-stoneBorder text-xs text-mutedInk italic">No medicines recorded in this prescription.</div>`;
  } else {
    medListEl.innerHTML = meds.map((m, idx) => `
      <div class="p-3.5 rounded-xl bg-ivorySilk border border-stoneBorder flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div>
          <strong class="text-obsidian text-sm">${idx + 1}. ${escapeHtml(m.name)}</strong>
          <div class="text-mutedInk mt-0.5">${escapeHtml(m.instruction || '')}</div>
        </div>
        <div class="sm:text-right shrink-0">
          <span class="px-2.5 py-1 rounded-full bg-gold-pale border border-gold/40 text-gold-bronze font-semibold inline-block">${escapeHtml(m.freq || '')}</span>
          <div class="text-[11px] font-mono text-obsidian mt-1">${escapeHtml(m.duration || '')}</div>
        </div>
      </div>
    `).join('');
  }

  const repeatBtn = document.getElementById('repeatRxFromModalBtn');
  if (repeatBtn) {
    repeatBtn.onclick = () => repeatPrescriptionInStudio(rxId);
  }

  modal.classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function closeRxDetailsModal() {
  document.getElementById('rxDetailsModal')?.classList.add('hidden');
}

function repeatPrescriptionInStudio(rxId) {
  const r = getPrescriptions().find((x) => x.rxId === rxId);
  if (!r) return;
  closeRxDetailsModal();
  currentRxId = generateRxCode();
  draftMedications = Array.isArray(r.medications) ? r.medications.map((m) => ({ ...m })) : [];

  document.getElementById('rxPatientName').value = r.patientName || '';
  if (document.getElementById('rxAgeGender')) document.getElementById('rxAgeGender').value = r.ageGender && r.ageGender !== '—' ? r.ageGender : '';
  if (document.getElementById('rxPatientPhone')) document.getElementById('rxPatientPhone').value = r.phone && r.phone !== '—' ? r.phone : '';
  document.getElementById('rxDiagnosis').value = r.diagnosis || '';
  if (document.getElementById('rxAdvice')) document.getElementById('rxAdvice').value = r.advice || '';

  switchAdminTab('rxStudio');
  renderComposerMedList();
  syncLiveRxPreview();
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ==================== SERVER DATABASE SYNC LAYER (/api) ====================
async function syncClinicDataFromServer() {
  try {
    const [apptRes, rxRes] = await Promise.all([
      fetch('/api/appointments'),
      fetch('/api/prescriptions')
    ]);

    if (apptRes.ok) {
      const serverAppts = await apptRes.json();
      if (Array.isArray(serverAppts)) {
        localStorage.setItem(STORAGE_KEY_APPTS, JSON.stringify(serverAppts));
      }
    }

    if (rxRes.ok) {
      const serverRxs = await rxRes.json();
      if (Array.isArray(serverRxs)) {
        localStorage.setItem(STORAGE_KEY_RX, JSON.stringify(serverRxs));
      }
    }

    if (document.body.getAttribute('data-page') === 'admin') {
      refreshAdminDashboard();
    }
  } catch (err) {}
}

async function postAppointmentToServer(apptObj) {
  try {
    await fetch('/api/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(apptObj)
    });
  } catch (e) {}
}

async function deleteAppointmentOnServer(passId) {
  try {
    await fetch(`/api/appointments/${encodeURIComponent(passId)}`, { method: 'DELETE' });
  } catch (e) {}
}

async function postPrescriptionToServer(rxObj) {
  try {
    await fetch('/api/prescriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rxObj)
    });
  } catch (e) {}
}

// ==================== LIVE OPEN/CLOSED BADGE (IST) ====================
function updateLiveClinicStatusBadge() {
  const badge = document.getElementById('liveClinicStatusBadge');
  if (!badge) return;

  const now = new Date();
  const istTime = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const day = istTime.getDay();
  const minutes = istTime.getHours() * 60 + istTime.getMinutes();

  const openMinutes = 10 * 60 + 30;
  const closeMinutes = 20 * 60 + 30;
  const isOpen = day !== 0 && minutes >= openMinutes && minutes < closeMinutes;

  if (isOpen) {
    badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 shrink-0';
    badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>Open Now';
  } else {
    const nextText = day === 0 ? 'Closed • Opens Mon 10:30 AM' : (minutes < openMinutes ? 'Opens Today 10:30 AM' : 'Closed • Opens 10:30 AM');
    badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider bg-amber-500/15 text-amber-200 border border-amber-400/30 shrink-0';
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>${nextText}`;
  }
}