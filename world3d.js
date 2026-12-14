// Moteur 3D Three.js : Avenue du RAG ("TP_RAG") — Style Anime / Chibi 3D & Maisons Japonaises
// Compatible Three.js r128

window.World3D = (function () {
  let scene, camera, renderer, animId;
  let streetGroup, interiorGroup, forestGroup, skyMesh, finalePortalGroup = null;
  let forestNpcs = [];
  let finaleUnlocked = false, finaleTriggered = false;
  let playerGroup, avatarInnerGroup, vehicleGroup, playerLimbs = {};
  let vehicleType = "foot", vehicleSpeed = 10.5, vehicleWheels = [];
  let mode = "street"; // "bg" | "street" | "interior"
  let currentChapterId = 1;
  let currentTheme = "dark";

  let themeRefs = {
    ambient: null,
    hemi: null,
    sun: null,
    roadMat: null,
    sidewalkMat: null,
    groundMat: null,
    wallMats: [],
    windowMats: [],
    interiorFloorMat: null,
    interiorWallMat: null,
    skyMat: null
  };

  let chaptersRef = [];
  let progressRef = {};
  let currentStudent = null;

  const keys = {};
  const touchInput = { x: 0, z: 0 };
  let doorObjects = [];
  let nearestInteractable = null;
  let onPromptChange = null;
  let onInteract = null;
  let clock = null;

  // Coordonnées de la rue (6 maisons japonaises alternées gauche / droite)
  const CHAPTER_SPOTS = [
    { id: 1, x: -10.0, z: -10,  side: "left" },
    { id: 2, x:  10.0, z: -28,  side: "right" },
    { id: 3, x: -10.0, z: -46,  side: "left" },
    { id: 4, x:  10.0, z: -64,  side: "right" },
    { id: 5, x: -10.0, z: -82,  side: "left" },
    { id: 6, x:  10.0, z: -100, side: "right" }
  ];

  function hexStr(n) {
    return "#" + n.toString(16).padStart(6, "0");
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function makeTextSprite(title, subtitle, bgColor, borderColor, w = 512, h = 160) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = bgColor || "rgba(15, 23, 42, 0.92)";
    roundRect(ctx, 8, 8, w - 16, h - 16, 24);
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.strokeStyle = borderColor || "#f59e0b";
    roundRect(ctx, 8, 8, w - 16, h - 16, 24);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 31px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, w / 2, subtitle ? h * 0.37 : h * 0.5);

    if (subtitle) {
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "22px Segoe UI, sans-serif";
      ctx.fillText(subtitle, w / 2, h * 0.70);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(w / 85, h / 85, 1);
    return sprite;
  }

  // ---------- Texture de ciel Anime (Jour coucher de soleil / Nuit étoilée) ----------
  function makeSkyTexture(isLight) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    if (isLight) {
      // Ciel Anime façon Makoto Shinkai (bleu profond -> bleu ciel -> horizon doré/pêche)
      grad.addColorStop(0.00, "#1d4ed8");
      grad.addColorStop(0.32, "#38bdf8");
      grad.addColorStop(0.55, "#93c5fd");
      grad.addColorStop(0.72, "#fde68a");
      grad.addColorStop(0.84, "#fb923c");
      grad.addColorStop(1.00, "#fed7aa");
    } else {
      // Ciel Nuit Anime (indigo nuit -> violet crépuscule -> horizon bleu nuit)
      grad.addColorStop(0.00, "#050816");
      grad.addColorStop(0.45, "#0f172a");
      grad.addColorStop(0.75, "#1e1b4b");
      grad.addColorStop(1.00, "#312e81");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    if (isLight) {
      // Nuages doux anime
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      for (let i = 0; i < 18; i++) {
        const cx = (i * 97) % 512;
        const cy = 120 + ((i * 53) % 190);
        const rx = 38 + (i % 4) * 18;
        const ry = 10 + (i % 3) * 6;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Halo solaire chaleureux à l'horizon
      const sunG = ctx.createRadialGradient(256, 365, 8, 256, 365, 95);
      sunG.addColorStop(0, "rgba(255, 253, 235, 0.95)");
      sunG.addColorStop(0.35, "rgba(253, 224, 71, 0.55)");
      sunG.addColorStop(1, "rgba(251, 146, 60, 0)");
      ctx.fillStyle = sunG;
      ctx.fillRect(150, 260, 212, 212);
    } else {
      // Étoiles scintillantes
      for (let i = 0; i < 140; i++) {
        const sx = (i * 137.5) % 512;
        const sy = (i * 73.1) % 310;
        const r = (i % 3 === 0) ? 1.8 : 1.0;
        ctx.fillStyle = i % 5 === 0 ? "rgba(253,224,71,0.9)" : "rgba(255,255,255,0.8)";
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  // ---------- Avatars originaux des 46 étudiants (style 3D coloré personnalisé) ----------
  function buildAvatar(student) {
    const av = student.avatar;
    const group = new THREE.Group();
    const limbs = {};

    const jacketMat = new THREE.MeshStandardMaterial({ color: av.jacket, roughness: 0.45 });
    const accentMat = new THREE.MeshStandardMaterial({ color: av.accent, emissive: av.accent, emissiveIntensity: 0.25, roughness: 0.3 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: av.pants, roughness: 0.65 });
    const skinMat = new THREE.MeshStandardMaterial({ color: av.skin, roughness: 0.55 });
    const hairMat = new THREE.MeshStandardMaterial({ color: av.hair, roughness: 0.6 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

    // Jambes
    const legGeo = new THREE.BoxGeometry(0.28, 0.78, 0.28);
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.18, 0.78, 0);
    const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
    leftLegMesh.position.y = -0.39;
    leftLegMesh.castShadow = true;
    const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.38), shoeMat);
    leftShoe.position.set(0, -0.74, 0.05);
    leftLeg.add(leftLegMesh, leftShoe);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.18, 0.78, 0);
    const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
    rightLegMesh.position.y = -0.39;
    rightLegMesh.castShadow = true;
    const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.38), shoeMat);
    rightShoe.position.set(0, -0.74, 0.05);
    rightLeg.add(rightLegMesh, rightShoe);

    limbs.leftLeg = leftLeg;
    limbs.rightLeg = rightLeg;

    // Torse + bande néon
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.42), jacketMat);
    torso.position.y = 1.24;
    torso.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.88, 0.44), accentMat);
    stripe.position.y = 1.24;

    // Bras
    const armGeo = new THREE.BoxGeometry(0.22, 0.76, 0.22);
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.52, 1.62, 0);
    const leftArmMesh = new THREE.Mesh(armGeo, jacketMat);
    leftArmMesh.position.y = -0.34;
    leftArmMesh.castShadow = true;
    const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), skinMat);
    leftHand.position.y = -0.76;
    leftArm.add(leftArmMesh, leftHand);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.52, 1.62, 0);
    const rightArmMesh = new THREE.Mesh(armGeo, jacketMat);
    rightArmMesh.position.y = -0.34;
    rightArmMesh.castShadow = true;
    const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), skinMat);
    rightHand.position.y = -0.76;
    rightArm.add(rightArmMesh, rightHand);

    limbs.leftArm = leftArm;
    limbs.rightArm = rightArm;

    // Tête + Yeux
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.54), skinMat);
    head.position.y = 2.02;
    head.castShadow = true;

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.04), eyeMat);
    eyeL.position.set(-0.12, 2.04, 0.27);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.04), eyeMat);
    eyeR.position.set(0.12, 2.04, 0.27);

    // Coiffure / Hijab stylisé
    if (av.headStyle === "hijab") {
      const scarfMat = new THREE.MeshStandardMaterial({ color: av.accent, roughness: 0.5 });
      const topWrap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.34, 0.62), scarfMat);
      topWrap.position.set(0, 2.18, -0.02);
      const backWrap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.62, 0.26), scarfMat);
      backWrap.position.set(0, 1.88, -0.2);
      group.add(topWrap, backWrap);
    } else if (av.headStyle === "long") {
      const topH = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.22, 0.58), hairMat);
      topH.position.set(0, 2.24, -0.01);
      const backH = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.68, 0.20), hairMat);
      backH.position.set(0, 1.88, -0.22);
      group.add(topH, backH);
    } else if (av.headStyle === "bob") {
      const topH = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.22, 0.58), hairMat);
      topH.position.set(0, 2.24, 0);
      const sideH = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.42, 0.30), hairMat);
      sideH.position.set(0, 1.98, -0.14);
      group.add(topH, sideH);
    } else {
      const topH = new THREE.Mesh(new THREE.BoxGeometry(0.59, 0.20, 0.56), hairMat);
      topH.position.set(0, 2.25, -0.01);
      group.add(topH);
      if (av.headStyle === "spiky") {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.25, 4), hairMat);
        spike.position.set(0, 2.42, 0.05);
        group.add(spike);
      }
    }

    // Accessoire personnalisé
    if (av.accessory === "visor") {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.10), accentMat);
      visor.position.set(0, 2.05, 0.28);
      group.add(visor);
    } else if (av.accessory === "glasses") {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.2 });
      const gL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.05), frameMat);
      gL.position.set(-0.13, 2.04, 0.28);
      const gR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.05), frameMat);
      gR.position.set(0.13, 2.04, 0.28);
      group.add(gL, gR);
    } else if (av.accessory === "headphones") {
      const hpMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 });
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 16, Math.PI), hpMat);
      arc.position.set(0, 2.10, 0);
      const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), hpMat);
      earL.rotation.z = Math.PI / 2;
      earL.position.set(-0.32, 2.02, 0);
      const earR = earL.clone();
      earR.position.set(0.32, 2.02, 0);
      group.add(arc, earL, earR);
    } else if (av.accessory === "crown") {
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.3, metalness: 0.8, roughness: 0.2 });
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.20, 0.18, 6), goldMat);
      crown.position.set(0, 2.42, 0);
      group.add(crown);
    } else if (av.accessory === "antenna") {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.35, 8), accentMat);
      stem.position.set(0, 2.48, 0);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), accentMat);
      bulb.position.set(0, 2.66, 0);
      group.add(stem, bulb);
    } else if (av.accessory === "cap") {
      const capMat = new THREE.MeshStandardMaterial({ color: av.jacket, roughness: 0.4 });
      const dome = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.14, 0.60), capMat);
      dome.position.set(0, 2.34, 0);
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.30), accentMat);
      brim.position.set(0, 2.28, 0.34);
      group.add(dome, brim);
    }

    // Nom au-dessus de la tête
    const label = makeTextSprite(
      `${student.prenom} ${student.nom}`,
      "",
      "rgba(15, 23, 42, 0.88)",
      hexStr(av.accent),
      540,
      110
    );
    label.position.set(0, 3.25, 0);
    label.scale.set(3.2, 0.72, 1);

    group.add(leftLeg, rightLeg, torso, stripe, leftArm, rightArm, head, eyeL, eyeR, label);
    return { group, limbs };
  }

  // ---------- Prévisualisation 3D dans l'écran de choix d'étudiant ----------
  let previewRenderer = null;
  let previewAnim = null;
  function renderPreview(canvas, student) {
    if (previewAnim) cancelAnimationFrame(previewAnim);
    if (!previewRenderer) {
      previewRenderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    }
    previewRenderer.setSize(canvas.clientWidth || 260, canvas.clientHeight || 260, false);

    const pScene = new THREE.Scene();
    const pCam = new THREE.PerspectiveCamera(38, (canvas.clientWidth || 260) / (canvas.clientHeight || 260), 0.1, 50);
    pCam.position.set(0, 1.48, 4.3);
    pCam.lookAt(0, 1.22, 0);

    pScene.add(new THREE.AmbientLight(0xffffff, 0.92));
    const dir = new THREE.DirectionalLight(0xfffbeb, 0.85);
    dir.position.set(3, 5, 4);
    pScene.add(dir);

    const { group } = buildAvatar(student);
    group.children = group.children.filter((c) => !(c instanceof THREE.Sprite));
    pScene.add(group);

    // Socle doux pastel/néon
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.12, 28),
      new THREE.MeshStandardMaterial({ color: student.avatar.accent, emissive: student.avatar.accent, emissiveIntensity: 0.25 })
    );
    disc.position.y = -0.06;
    pScene.add(disc);

    function loop() {
      previewAnim = requestAnimationFrame(loop);
      group.rotation.y += 0.014;
      previewRenderer.render(pScene, pCam);
    }
    loop();
  }

  function stopPreview() {
    if (previewAnim) {
      cancelAnimationFrame(previewAnim);
      previewAnim = null;
    }
  }

  // ---------- Arbre Sakura (cerisier japonais) / Arbre vert ----------
  function buildAnimeTree(isSakura) {
    const tGroup = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.4, 8), trunkMat);
    trunk.position.y = 1.2;
    trunk.castShadow = true;
    tGroup.add(trunk);

    const leafColor = isSakura ? 0xf9a8d4 : 0x4d7c0f;
    const leafColor2 = isSakura ? 0xfbcfe8 : 0x65a30d;
    const mat1 = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.75 });
    const mat2 = new THREE.MeshStandardMaterial({ color: leafColor2, roughness: 0.75 });

    const puffs = [
      [0, 3.0, 0, 1.25, mat1],
      [-0.85, 2.55, 0.35, 0.9, mat2],
      [0.85, 2.6, -0.25, 0.95, mat2],
      [0.2, 2.6, 0.75, 0.85, mat1],
      [-0.25, 3.45, -0.2, 0.8, mat2]
    ];
    puffs.forEach(([x, y, z, r, m]) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), m);
      s.position.set(x, y, z);
      s.castShadow = true;
      tGroup.add(s);
    });
    return tGroup;
  }

  // ---------- Maison Japonaise Anime à 2 étages (style Image 2) ----------
  function buildAnimeHouse(spot, ch) {
    const bGroup = new THREE.Group();
    bGroup.position.set(spot.x, 0, spot.z);

    // Orientation : la façade regarde vers la rue (centre X = 0)
    const houseLocal = new THREE.Group();
    houseLocal.rotation.y = spot.side === "left" ? Math.PI / 2 : -Math.PI / 2;
    bGroup.add(houseLocal);

    // Matériaux chaleureux
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xfef3dc, roughness: 0.72 });
    themeRefs.wallMats.push(wallMat);

    // Toit rouge terracotta / légèrement teinté ou classique japonais
    const roofColors = [0xc94c38, 0xb84637, 0x3b6e8c, 0xc25934, 0x9f3f5b, 0x3b7a57];
    const roofMat = new THREE.MeshStandardMaterial({ color: roofColors[(ch.id - 1) % roofColors.length], roughness: 0.55 });
    const trimWhite = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.6 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xd96b27, roughness: 0.5 });
    const shutterMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.5 });
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.85 });

    // Fenêtres lumineuses couleur coucher de soleil / intérieur chaleureux
    const winGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffd27d,
      emissive: 0xffa62b,
      emissiveIntensity: 0.65,
      roughness: 0.25
    });
    themeRefs.windowMats.push(winGlowMat);

    // === REZ-DE-CHAUSSÉE ===
    const gf = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.1, 6.2), wallMat);
    gf.position.set(0, 1.55, -1.2);
    gf.castShadow = true;
    gf.receiveShadow = true;
    houseLocal.add(gf);

    // Toit incliné du rez-de-chaussée (auvent qui dépasse devant)
    const lowerRoofL = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 7.2), roofMat);
    lowerRoofL.position.set(-2.15, 3.62, -1.1);
    lowerRoofL.rotation.z = 0.24;
    lowerRoofL.castShadow = true;
    const lowerRoofR = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 7.2), roofMat);
    lowerRoofR.position.set(2.15, 3.62, -1.1);
    lowerRoofR.rotation.z = -0.24;
    lowerRoofR.castShadow = true;
    houseLocal.add(lowerRoofL, lowerRoofR);

    // Helper : pignon triangulaire propre (ExtrudeGeometry) sans dépassement
    function makeGable(width, height, depth, mat) {
      const shape = new THREE.Shape();
      shape.moveTo(-width / 2, 0);
      shape.lineTo(width / 2, 0);
      shape.lineTo(0, height);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
      geo.translate(0, 0, -depth / 2);
      return new THREE.Mesh(geo, mat);
    }

    // Pignon avant du RDC (triangle propre sous le toit)
    const lowerGable = makeGable(8.1, 1.02, 6.1, wallMat);
    lowerGable.position.set(0, 3.08, -1.2);
    houseLocal.add(lowerGable);

    // === 2e ÉTAGE ===
    const uf = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.6, 5.2), wallMat);
    uf.position.set(-0.3, 4.75, -1.5);
    uf.castShadow = true;
    uf.receiveShadow = true;
    houseLocal.add(uf);

    // Grand toit à pignon du 2e étage (façon maison japonaise Image 2)
    const upperRoofL = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 6.2), roofMat);
    upperRoofL.position.set(-2.0, 6.62, -1.4);
    upperRoofL.rotation.z = 0.34;
    upperRoofL.castShadow = true;
    const upperRoofR = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 6.2), roofMat);
    upperRoofR.position.set(1.4, 6.62, -1.4);
    upperRoofR.rotation.z = -0.34;
    upperRoofR.castShadow = true;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 6.3), roofMat);
    ridge.position.set(-0.3, 7.25, -1.4);
    houseLocal.add(upperRoofL, upperRoofR, ridge);

    // Pignon du 2e étage (triangle propre)
    const upperGable = makeGable(5.95, 1.18, 5.15, wallMat);
    upperGable.position.set(-0.3, 6.02, -1.5);
    houseLocal.add(upperGable);

    // Antenne TV sur le toit (détail iconique Image 2)
    const antMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 });
    const antPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.8, 6), antMat);
    antPole.position.set(1.3, 7.8, -1.8);
    const antBar1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.04), antMat);
    antBar1.position.set(1.3, 8.45, -1.8);
    const antBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.85), antMat);
    antBar2.position.set(1.3, 8.2, -1.8);
    houseLocal.add(antPole, antBar1, antBar2);

    // === FENÊTRE 2e ÉTAGE + VOLET JAUNE À LAMELLES ===
    const uWinFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.55, 0.16), frameMat);
    uWinFrame.position.set(0.35, 4.95, 1.12);
    const uWinGlass = new THREE.Mesh(new THREE.BoxGeometry(2.08, 1.32, 0.18), winGlowMat);
    uWinGlass.position.set(0.35, 4.95, 1.13);
    // Croisillons de la fenêtre
    const uCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.36, 0.21), frameMat);
    uCrossV.position.set(0.35, 4.95, 1.14);
    const uCrossH = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.06, 0.21), frameMat);
    uCrossH.position.set(0.35, 4.95, 1.14);
    // Volet jaune à gauche de la fenêtre
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.52, 0.12), shutterMat);
    shutter.position.set(-1.35, 4.95, 1.13);
    // Petit auvent rouge au-dessus de la fenêtre du 2e étage
    const uAwning = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.55), roofMat);
    uAwning.position.set(-0.25, 5.82, 1.32);
    uAwning.rotation.x = 0.22;
    houseLocal.add(uWinFrame, uWinGlass, uCrossV, uCrossH, shutter, uAwning);

    // === FENÊTRE REZ-DE-CHAUSSÉE (à gauche de la porte) ===
    const gWinFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.75, 0.16), frameMat);
    gWinFrame.position.set(-1.55, 1.65, 1.92);
    const gWinGlass = new THREE.Mesh(new THREE.BoxGeometry(2.96, 1.52, 0.18), winGlowMat);
    gWinGlass.position.set(-1.55, 1.65, 1.93);
    const gAwning = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 0.65), roofMat);
    gAwning.position.set(-1.55, 2.62, 2.15);
    gAwning.rotation.x = 0.24;
    houseLocal.add(gWinFrame, gWinGlass, gAwning);

    // === PORTE D'ENTRÉE (Portail du Chapitre) ===
    const doorX = 2.15;
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.55, 0.24), frameMat);
    doorFrame.position.set(doorX, 1.28, 1.94);

    // Panneau de porte chaleureux / couleur chapitre
    const doorMat = new THREE.MeshStandardMaterial({
      color: ch.color,
      emissive: ch.color,
      emissiveIntensity: 0.28,
      roughness: 0.38
    });
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.35, 0.14), doorMat);
    doorPanel.position.set(doorX - 0.28, 1.24, 2.02);

    // Petite vitre lumineuse dans la porte + panneau latéral vitré
    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.17), winGlowMat);
    doorGlass.position.set(doorX - 0.28, 1.62, 2.03);
    const sideLight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.25, 0.16), winGlowMat);
    sideLight.position.set(doorX + 0.72, 1.24, 2.01);

    // Auvent de la porte
    const dAwning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.85), roofMat);
    dAwning.position.set(doorX, 2.66, 2.25);
    dAwning.rotation.x = 0.2;

    // Barrière rouge si verrouillée
    const barrierMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.72 });
    const barrier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, 0.26), barrierMat);
    barrier.position.set(doorX, 1.28, 2.14);

    // Anneau lumineux devant la porte (sur le trottoir)
    const ringGeo = new THREE.RingGeometry(0.95, 1.28, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(doorX, 0.20, 3.65);

    houseLocal.add(doorFrame, doorPanel, doorGlass, sideLight, dAwning, barrier, ring);

    // === MURET EN PARPAINGS JAPONAIS + BUISSONS ===
    const wallLow = new THREE.Mesh(new THREE.BoxGeometry(5.1, 1.35, 0.28), fenceMat);
    wallLow.position.set(-1.55, 0.68, 3.15);
    wallLow.castShadow = true;
    wallLow.receiveShadow = true;
    houseLocal.add(wallLow);

    // Chapeau du muret
    const wallCap = new THREE.Mesh(new THREE.BoxGeometry(5.22, 0.12, 0.36), trimWhite);
    wallCap.position.set(-1.55, 1.39, 3.15);
    houseLocal.add(wallCap);

    // Buissons verts dans le petit jardin devant la maison
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 });
    const bushMat2 = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.85 });
    [[-3.1, 1.25, 2.55, 0.75, bushMat], [-2.2, 1.15, 2.65, 0.62, bushMat2], [0.25, 1.4, 2.55, 0.72, bushMat]].forEach(([x, y, z, r, m]) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m);
      b.position.set(x, y, z);
      houseLocal.add(b);
    });

    // Arbre Sakura ou arbre vert à côté de la maison
    const tree = buildAnimeTree(ch.id % 2 === 1);
    tree.position.set(-4.85, 0, 1.6);
    houseLocal.add(tree);

    // Panneau titre au-dessus de la maison
    const signSpr = makeTextSprite(
      `PORTE ${ch.id} — ${ch.shortTitle}`,
      ch.subtitle.slice(0, 42) + (ch.subtitle.length > 42 ? "…" : ""),
      "rgba(15, 23, 42, 0.92)",
      ch.accentHex,
      620,
      150
    );
    signSpr.position.set(0.6, 8.6, 1.8);
    signSpr.scale.set(5.2, 1.26, 1);
    houseLocal.add(signSpr);

    streetGroup.add(bGroup);

    // Calculer la position monde de l'anneau devant la porte
    const dirToRoad = spot.side === "left" ? 1 : -1;
    const worldRingX = spot.x + dirToRoad * 3.65;
    const worldRingZ = spot.z + (spot.side === "left" ? -doorX : doorX);

    doorObjects.push({
      type: "chapter",
      id: ch.id,
      chapter: ch,
      doorPanel,
      doorMat,
      barrier,
      ring,
      ringMat,
      worldPos: new THREE.Vector3(worldRingX, 0, worldRingZ)
    });
  }

  function buildStreetScene() {
    streetGroup = new THREE.Group();
    scene.add(streetGroup);

    // Ciel sphérique Anime (Sky Dome)
    const skyMat = new THREE.MeshBasicMaterial({
      map: makeSkyTexture(currentTheme === "light"),
      side: THREE.BackSide,
      fog: false
    });
    themeRefs.skyMat = skyMat;
    skyMesh = new THREE.Mesh(new THREE.SphereGeometry(165, 32, 20), skyMat);
    skyMesh.position.set(0, 10, -52);
    streetGroup.add(skyMesh);

    // Route / Avenue ("TP_RAG")
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
    themeRefs.roadMat = roadMat;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(10, 140), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -54);
    road.receiveShadow = true;
    streetGroup.add(road);

    // Trottoirs gauche et droit
    const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
    themeRefs.sidewalkMat = sidewalkMat;
    [-8.5, 8.5].forEach((sx) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(7, 0.18, 140), sidewalkMat);
      sw.position.set(sx, 0.09, -54);
      sw.receiveShadow = true;
      streetGroup.add(sw);
    });

    // Pelouse / Sol extérieur vert anime
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.95 });
    themeRefs.groundMat = groundMat;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, -54);
    streetGroup.add(ground);

    // Lignes blanches japonaises au centre de la rue
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    for (let z = 6; z >= -116; z -= 6) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 2.8), lineMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.02, z);
      streetGroup.add(dash);
    }

    // Arche d'entrée style Torii / Avenue TP_RAG
    const archMat = new THREE.MeshStandardMaterial({ color: 0xc94c38, roughness: 0.45 });
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.4, 12), archMat);
    pL.position.set(-5.2, 2.7, 4);
    const pR = pL.clone();
    pR.position.set(5.2, 2.7, 4);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.55, 0.65), archMat);
    topBar.position.set(0, 5.35, 4);
    const subBar = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.32, 0.42), archMat);
    subBar.position.set(0, 4.55, 4);
    const sign = makeTextSprite("AVENUE DU RAG — TP_RAG", "EST Safi • 6 Maisons • QCM + TP Python Colab", "rgba(30,27,75,0.92)", "#fbbf24", 680, 140);
    sign.position.set(0, 6.55, 4);
    sign.scale.set(6.8, 1.42, 1);
    streetGroup.add(pL, pR, topBar, subBar, sign);

    // Lampadaires chaleureux le long de la rue
    for (let z = -2; z >= -108; z -= 18) {
      [-5.3, 5.3].forEach((lx) => {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.11, 4.5, 8),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6 })
        );
        pole.position.set(lx, 2.25, z);
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        bulb.position.set(lx, 4.6, z);
        streetGroup.add(pole, bulb);
      });
    }

    // 6 Maisons Japonaises Anime
    doorObjects = [];
    CHAPTER_SPOTS.forEach((spot, idx) => {
      const ch = chaptersRef[idx];
      if (ch) buildAnimeHouse(spot, ch);
    });

    // === PORTE FINALE LUMINEUSE AU BOUT DE L'AVENUE (apparaît après les 6 chapitres) ===
    finalePortalGroup = new THREE.Group();
    finalePortalGroup.position.set(0, 0, -112);
    finalePortalGroup.visible = false;

    const goldArchMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      metalness: 0.75,
      roughness: 0.2
    });
    const fpL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.2, 0.75), goldArchMat);
    fpL.position.set(-2.6, 3.1, 0);
    const fpR = fpL.clone();
    fpR.position.set(2.6, 3.1, 0);
    const fpTop = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.8, 0.85), goldArchMat);
    fpTop.position.set(0, 6.3, 0);

    // Cœur lumineux de la porte
    const portalCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide
    });
    const portalCore = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5.8), portalCoreMat);
    portalCore.position.set(0, 3.0, 0.05);

    // Faisceau de lumière qui sort de la porte vers le joueur (+Z)
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const lightBeam = new THREE.Mesh(new THREE.ConeGeometry(4.8, 12.0, 24, 1, true), beamMat);
    lightBeam.rotation.x = -Math.PI / 2;
    lightBeam.position.set(0, 3.0, 6.2);

    // Anneau lumineux rotatif autour du portail + anneau au sol
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.14, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    haloRing.position.set(0, 3.2, 0.35);

    const floorGlow = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 2.2, 32),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
    );
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.set(0, 0.06, 3.2);

    // Lumière ponctuelle dorée projetée sur la rue
    const portalLight = new THREE.PointLight(0xfde047, 2.2, 26);
    portalLight.position.set(0, 3.2, 3.5);

    const fSign = makeTextSprite("🏆 PORTE FINALE — SCORE FINAL", "Entre dans la lumière pour voir ton résultat !", "rgba(120,53,15,0.94)", "#fde047", 680, 145);
    fSign.position.set(0, 7.6, 0.2);
    fSign.scale.set(6.4, 1.38, 1);

    finalePortalGroup.add(fpL, fpR, fpTop, portalCore, lightBeam, haloRing, floorGlow, portalLight, fSign);
    finalePortalGroup.userData = { portalCoreMat, beamMat, haloRing, portalLight };
    streetGroup.add(finalePortalGroup);
  }

  function makeWoodFloorTexture() {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#b58454";
    ctx.fillRect(0, 0, 512, 512);
    const plankH = 32;
    for (let y = 0; y < 512; y += plankH) {
      const shade = ((y / plankH) % 3) * 8 - 8;
      ctx.fillStyle = `rgb(${178 + shade}, ${128 + shade}, ${82 + shade})`;
      ctx.fillRect(0, y, 512, plankH - 1);
      ctx.fillStyle = "rgba(85, 52, 24, 0.25)";
      ctx.fillRect(0, y + plankH - 2, 512, 2);
      const splitX = ((y * 7) % 380) + 60;
      ctx.fillRect(splitX, y, 2, plankH);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    return tex;
  }

  function makeBrickTexture() {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#cbbba8";
    ctx.fillRect(0, 0, 512, 512);
    const bh = 28, bw = 64;
    for (let row = 0; row < 20; row++) {
      const y = row * bh;
      const off = (row % 2) * (bw / 2);
      for (let col = -1; col < 10; col++) {
        const x = col * bw + off;
        const v = ((row * 13 + col * 7) % 3) * 10 - 10;
        ctx.fillStyle = `rgb(${155 + v}, ${105 + v}, ${78 + v})`;
        ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.5, 1.5);
    return tex;
  }

  function buildInteriorScene() {
    interiorGroup = new THREE.Group();
    interiorGroup.visible = false;
    scene.add(interiorGroup);

    // Sol parquet bois chaleureux (style Image 1)
    const interiorFloorMat = new THREE.MeshStandardMaterial({ map: makeWoodFloorTexture(), roughness: 0.65 });
    themeRefs.interiorFloorMat = interiorFloorMat;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 18), interiorFloorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    interiorGroup.add(floor);

    // Tapis crème doux au centre-droit
    const rugMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.95 });
    const rug = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.04, 6.4), rugMat);
    rug.position.set(5.2, 0.02, 1.4);
    interiorGroup.add(rug);

    // Murs beige chaleureux + plinthes blanches
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6d8c7, roughness: 0.78 });
    themeRefs.interiorWallMat = wallMat;
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.55 });
    const brickMat = new THREE.MeshStandardMaterial({ map: makeBrickTexture(), roughness: 0.85 });
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xb6814c, roughness: 0.55 });
    const sofaMat = new THREE.MeshStandardMaterial({ color: 0xeae2d3, roughness: 0.88 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0xdccbb4, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7036, roughness: 0.75 });
    const potMat = new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.7 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(20, 6.2, 0.5), wallMat);
    backWall.position.set(0, 3.1, -9);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.2, 18), wallMat);
    leftWall.position.set(-10, 3.1, 0);
    // Mur droit en briques chaleureuses (comme sur l'image 1)
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.2, 18), brickMat);
    rightWall.position.set(10, 3.1, 0);
    // Poutre au plafond
    const beam = new THREE.Mesh(new THREE.BoxGeometry(20, 0.45, 0.65), trimMat);
    beam.position.set(0, 5.95, -2.5);
    interiorGroup.add(backWall, leftWall, rightWall, beam);

    // === LUSTRE EN ROTIN SUSPENDU (x2) ===
    [[-0.8, -2.2], [5.0, 1.5]].forEach(([lx, lz]) => {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 8), new THREE.MeshBasicMaterial({ color: 0x292524 }));
      cord.position.set(lx, 5.55, lz);
      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.95, 0.72, 16, 1, true),
        new THREE.MeshStandardMaterial({ color: 0xc29563, roughness: 0.8, side: THREE.DoubleSide })
      );
      shade.position.set(lx, 4.82, lz);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
      bulb.position.set(lx, 4.65, lz);
      interiorGroup.add(cord, shade, bulb);
    });

    // === MEUBLE EN BOIS ENTRE LES 2 PORTES + PLANTE ===
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.55, 0.85), oakMat);
    cabinet.position.set(0, 0.78, -8.3);
    cabinet.castShadow = true;
    const cabPot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.34, 12), potMat);
    cabPot.position.set(0, 1.72, -8.3);
    const cabLeaf1 = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), leafMat);
    cabLeaf1.position.set(-0.15, 2.02, -8.3);
    const cabLeaf2 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), leafMat);
    cabLeaf2.position.set(0.22, 1.98, -8.25);
    interiorGroup.add(cabinet, cabPot, cabLeaf1, cabLeaf2);

    // === CHEMINÉE BLANCHE + CADRE + LAMPE + ESCALIER EN BOIS (MUR DROIT) ===
    const fireplace = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.7, 2.8), trimMat);
    fireplace.position.set(9.35, 0.85, -1.8);
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.05, 1.45), new THREE.MeshStandardMaterial({ color: 0x1c1917, emissive: 0xea580c, emissiveIntensity: 0.35 }));
    hearth.position.set(8.88, 0.55, -1.8);
    const mantel = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.14, 3.05), trimMat);
    mantel.position.set(9.32, 1.74, -1.8);
    // Cadre botanique sur la cheminée
    const artFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 0.95), oakMat);
    artFrame.position.set(9.62, 2.48, -1.8);
    const artCanvas = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.1, 0.8), new THREE.MeshStandardMaterial({ color: 0xf5efe6 }));
    artCanvas.position.set(9.60, 2.48, -1.8);
    // Petite lampe de table chaude
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 0.32, 10), potMat);
    lampBase.position.set(9.25, 1.96, -0.75);
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.30, 12), new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.55 }));
    lampShade.position.set(9.25, 2.26, -0.75);
    interiorGroup.add(fireplace, hearth, mantel, artFrame, artCanvas, lampBase, lampShade);

    // Escalier bois montant le long du mur de briques
    for (let s = 0; s < 8; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.65), oakMat);
      step.position.set(9.15, 0.7 + s * 0.62, -5.2 + s * 0.62);
      interiorGroup.add(step);
    }

    // === CANAPÉ CRÈME COSY + TABLE BASSE RONDE + TULIPES ROSES (côté droit) ===
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.68, 4.6), sofaMat);
    sofaBase.position.set(7.4, 0.34, 1.6);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.25, 4.6), sofaMat);
    sofaBack.position.set(8.35, 0.72, 1.6);
    const sofaChaise = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.68, 1.7), sofaMat);
    sofaChaise.position.set(6.8, 0.34, 3.6);
    const pillow1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 0.62), cushionMat);
    pillow1.position.set(7.92, 0.92, 0.6);
    pillow1.rotation.z = 0.2;
    const pillow2 = pillow1.clone();
    pillow2.position.set(7.92, 0.92, 2.2);
    interiorGroup.add(sofaBase, sofaBack, sofaChaise, pillow1, pillow2);

    // Table basse ronde en bois + bouquet de tulipes roses
    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.10, 24), oakMat);
    tableTop.position.set(4.6, 0.76, 1.2);
    const tableShelf = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.06, 20), oakMat);
    tableShelf.position.set(4.6, 0.32, 1.2);
    [[0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]].forEach(([dx, dz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.74, 8), oakMat);
      leg.position.set(4.6 + dx * 0.72, 0.37, 1.2 + dz * 0.72);
      interiorGroup.add(leg);
    });
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.28, 12), potMat);
    vase.position.set(4.6, 0.95, 1.2);
    const tulipMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45 });
    [[-0.12, 0.06], [0.12, 0.04], [0, -0.1], [-0.08, -0.08], [0.09, -0.09], [0, 0.08]].forEach(([tx, tz]) => {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), tulipMat);
      fl.position.set(4.6 + tx, 1.26, 1.2 + tz);
      interiorGroup.add(fl);
    });
    const bouquetBase = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), leafMat);
    bouquetBase.position.set(4.6, 1.14, 1.2);
    interiorGroup.add(tableTop, tableShelf, vase, bouquetBase);

    // === CONSOLE EN BOIS + PLANTES VERTES (MUR GAUCHE) ===
    const consoleTbl = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 2.2), oakMat);
    consoleTbl.position.set(-9.2, 0.58, -1.2);
    const leftArt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 1.1), oakMat);
    leftArt.position.set(-9.72, 2.9, -1.2);
    const leftArtInner = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.22, 0.92), new THREE.MeshStandardMaterial({ color: 0xdbeafe }));
    leftArtInner.position.set(-9.70, 2.9, -1.2);
    // Grande plante verte en pot dans le coin gauche
    const cPot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.48, 12), potMat);
    cPot.position.set(-8.6, 0.24, -6.4);
    const cLeaves = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), leafMat);
    cLeaves.position.set(-8.6, 0.92, -6.4);
    interiorGroup.add(consoleTbl, leftArt, leftArtInner, cPot, cLeaves);

    // Bannière centrale du chapitre (placée bien en haut sans chevaucher les portes)
    const banner = makeTextSprite("CHAPITRE", "1) QCM à gauche  →  2) TP Python à droite", "rgba(30,27,75,0.92)", "#f59e0b", 680, 150);
    banner.position.set(0, 5.45, -8.35);
    banner.scale.set(5.8, 1.24, 1);
    banner.name = "interiorBanner";
    interiorGroup.add(banner);

    // SOUS-PORTE 1 : QCM (Gauche — porte blanche moulurée cosy)
    const qcmFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.6, 0.35), trimMat);
    qcmFrame.position.set(-4.5, 1.8, -8.6);
    const qcmPanelMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x3b82f6, emissiveIntensity: 0.18, roughness: 0.45 });
    const qcmPanel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.25, 0.18), qcmPanelMat);
    qcmPanel.position.set(-4.5, 1.7, -8.45);
    const qcmKnob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }));
    qcmKnob.position.set(-3.55, 1.55, -8.32);
    const qcmRingMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6, side: THREE.DoubleSide });
    const qcmRing = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.32, 32), qcmRingMat);
    qcmRing.rotation.x = -Math.PI / 2;
    qcmRing.position.set(-4.5, 0.05, -6.2);
    const qcmSpr = makeTextSprite("PORTE 1 : QCM", "Validez le quiz du chapitre", "rgba(30,58,138,0.92)", "#60a5fa", 520, 140);
    qcmSpr.position.set(-4.5, 4.15, -8.1);
    qcmSpr.scale.set(4.2, 1.1, 1);
    interiorGroup.add(qcmFrame, qcmPanel, qcmKnob, qcmRing, qcmSpr);

    // SOUS-PORTE 2 : TP COLAB (Droite — porte blanche moulurée cosy)
    const tpFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.6, 0.35), trimMat);
    tpFrame.position.set(4.5, 1.8, -8.6);
    const tpPanelMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x10b981, emissiveIntensity: 0.18, roughness: 0.45 });
    const tpPanel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.25, 0.18), tpPanelMat);
    tpPanel.position.set(4.5, 1.7, -8.45);
    const tpKnob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }));
    tpKnob.position.set(3.55, 1.55, -8.32);
    const tpBarrierMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.72 });
    const tpBarrier = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.25, 0.28), tpBarrierMat);
    tpBarrier.position.set(4.5, 1.7, -8.32);
    const tpRingMat = new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide });
    const tpRing = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.32, 32), tpRingMat);
    tpRing.rotation.x = -Math.PI / 2;
    tpRing.position.set(4.5, 0.05, -6.2);
    const tpSpr = makeTextSprite("PORTE 2 : TP PYTHON", "Écris ton code Python", "rgba(6,78,59,0.92)", "#34d399", 520, 140);
    tpSpr.position.set(4.5, 4.15, -8.1);
    tpSpr.scale.set(4.2, 1.1, 1);
    interiorGroup.add(tpFrame, tpPanel, tpKnob, tpBarrier, tpRing, tpSpr);

    // PORTE DE SORTIE (Arrière)
    const exitRing = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.3, 32), new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide }));
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(0, 0.05, 6.2);
    const exitSpr = makeTextSprite("← RETOUR À LA RUE", "Appuyez sur [E] ou Échap", "rgba(120,53,15,0.92)", "#fbbf24", 480, 130);
    exitSpr.position.set(0, 2.2, 7.2);
    exitSpr.scale.set(3.8, 1.0, 1);
    interiorGroup.add(exitRing, exitSpr);

    interiorGroup.userData = { qcmPanelMat, qcmRingMat, tpPanelMat, tpBarrier, tpRingMat };
  }

  function refreshDoorStates() {
    doorObjects.forEach((d) => {
      if (d.type !== "chapter") return;
      const st = progressRef[d.id] || { unlocked: d.id === 1, qcmDone: false, tpDone: false };
      const unlocked = st.unlocked || d.id === 1;
      const completed = st.qcmDone && st.tpDone;

      d.barrier.visible = !unlocked;
      if (completed) {
        d.ringMat.color.setHex(0xfbbf24);
        d.doorMat.emissiveIntensity = 0.55;
      } else if (unlocked) {
        d.ringMat.color.setHex(0x22d3ee);
        d.doorMat.emissiveIntensity = 0.35;
      } else {
        d.ringMat.color.setHex(0xef4444);
        d.doorMat.emissiveIntensity = 0.08;
      }
    });

    // Vérifier si les 6 chapitres sont terminés pour faire apparaître la Porte Finale lumineuse
    const allDone = chaptersRef.length > 0 && chaptersRef.every((c) => {
      const st = progressRef[c.id];
      return st && st.qcmDone && st.tpDone;
    });
    finaleUnlocked = allDone;
    if (finalePortalGroup) finalePortalGroup.visible = allDone;

    if (mode === "interior" && interiorGroup.userData) {
      const st = progressRef[currentChapterId] || { qcmDone: false, tpDone: false };
      const ud = interiorGroup.userData;
      ud.qcmRingMat.color.setHex(st.qcmDone ? 0xfbbf24 : 0x60a5fa);
      ud.tpBarrier.visible = !st.qcmDone;
      ud.tpRingMat.color.setHex(st.tpDone ? 0xfbbf24 : st.qcmDone ? 0x34d399 : 0xef4444);
    }
  }

  // ---------- Véhicules 3D selon l'étape et le score ----------
  function buildVehicle(type) {
    const g = new THREE.Group();
    const wheels = [];
    if (!type || type === "foot") return { group: g, wheels, seatY: 0, hover: false };

    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.25 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.2 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.6, roughness: 0.15, metalness: 0.3 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    function addWheel(x, y, z, r, w, neonColor) {
      const wg = new THREE.Group();
      wg.position.set(x, y, z);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16), tireMat);
      tire.rotation.z = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.02, 12), neonColor ? new THREE.MeshStandardMaterial({ color: neonColor, emissive: neonColor, emissiveIntensity: 0.7 }) : rimMat);
      rim.rotation.z = Math.PI / 2;
      wg.add(tire, rim);
      g.add(wg);
      wheels.push(wg);
    }

    if (type === "bike") {
      // 🚲 Bicyclette (score bas étape 2)
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4, metalness: 0.4 });
      addWheel(0, 0.42, 0.85, 0.42, 0.10);
      addWheel(0, 0.42, -0.85, 0.42, 0.10);
      const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.55), frameMat);
      bar1.position.set(0, 0.78, 0);
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 8), chromeMat);
      fork.position.set(0, 0.82, 0.76);
      fork.rotation.x = -0.22;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 8), chromeMat);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(0, 1.22, 0.68);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.10, 0.42), tireMat);
      seat.position.set(0, 0.92, -0.25);
      g.add(bar1, fork, handle, seat);
      return { group: g, wheels, seatY: 0.34, hover: false };
    }

    if (type === "moto_mid") {
      // 🛵 Moto / Scooter moyen (score moyen étape 2)
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.3 });
      addWheel(0, 0.38, 0.95, 0.38, 0.22);
      addWheel(0, 0.38, -0.95, 0.38, 0.24);
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 1.85), bodyMat);
      chassis.position.set(0, 0.62, 0);
      const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.85, 0.24), bodyMat);
      frontShield.position.set(0, 1.02, 0.78);
      frontShield.rotation.x = -0.2;
      const ws = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.08), glassMat);
      ws.position.set(0, 1.52, 0.68);
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), headMat);
      light.position.set(0, 1.08, 0.94);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 8), chromeMat);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(0, 1.32, 0.62);
      g.add(chassis, frontShield, ws, light, handle);
      return { group: g, wheels, seatY: 0.38, hover: false };
    }

    if (type === "moto_pro") {
      // 🏍️ Superbike Sportive néon (score élevé étape 2)
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.2, metalness: 0.6 });
      const neonMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.85 });
      addWheel(0, 0.42, 1.15, 0.42, 0.28, 0x38bdf8);
      addWheel(0, 0.42, -1.12, 0.42, 0.34, 0x38bdf8);
      const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 2.25), bodyMat);
      fairing.position.set(0, 0.76, 0.05);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.95, 6), bodyMat);
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 0.92, 1.45);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.09, 2.1), neonMat);
      stripe.position.set(0, 0.82, 0.05);
      const ws = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.38, 0.55), glassMat);
      ws.position.set(0, 1.24, 0.88);
      ws.rotation.x = -0.45;
      [-0.26, 0.26].forEach((ex) => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.72, 10), chromeMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(ex, 0.58, -1.25);
        g.add(pipe);
      });
      g.add(fairing, nose, stripe, ws);
      return { group: g, wheels, seatY: 0.42, hover: false };
    }

    if (type === "car_low" || type === "car_mid" || type === "car_pro" || type === "hypercar") {
      // 🚗🚙🏎️⚡ Voitures progressives (Citadine -> Berline/SUV -> Supercar -> Hypercar Néon)
      const colors = { car_low: 0x10b981, car_mid: 0x3b82f6, car_pro: 0xe11d48, hypercar: 0x0f172a };
      const bodyMat = new THREE.MeshStandardMaterial({
        color: colors[type],
        roughness: type === "car_low" ? 0.45 : 0.2,
        metalness: type === "car_low" ? 0.25 : 0.65
      });
      const isSport = type === "car_pro" || type === "hypercar";
      const neonCol = type === "hypercar" ? 0x22d3ee : type === "car_pro" ? 0xfbbf24 : null;

      const bodyW = isSport ? 2.25 : 1.95;
      const bodyH = isSport ? 0.62 : type === "car_mid" ? 0.82 : 0.72;
      const bodyL = isSport ? 4.35 : type === "car_mid" ? 3.85 : 3.25;

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyL), bodyMat);
      chassis.position.set(0, 0.45 + bodyH / 2, 0);
      chassis.castShadow = true;
      g.add(chassis);

      // Pare-brise & habitacle décapotable stylé (pour bien voir le personnage au volant !)
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.25, 0.65, 0.12), glassMat);
      windshield.position.set(0, 0.45 + bodyH + 0.28, bodyL * 0.18);
      windshield.rotation.x = -0.38;
      g.add(windshield);

      // 4 Roues
      const wx = bodyW / 2 + 0.06;
      const wz = bodyL * 0.32;
      [[-wx, wz], [wx, wz], [-wx, -wz], [wx, -wz]].forEach(([x, z]) => addWheel(x, 0.40, z, 0.40, 0.28, neonCol));

      // Phares avant & feux arrière
      [-bodyW * 0.34, bodyW * 0.34].forEach((lx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), headMat);
        hl.position.set(lx, 0.45 + bodyH * 0.55, bodyL / 2 + 0.02);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), tailMat);
        tl.position.set(lx, 0.45 + bodyH * 0.55, -bodyL / 2 - 0.02);
        g.add(hl, tl);
      });

      // Aileron sport + bandes néon pour Supercar & Hypercar
      if (isSport) {
        const wingMat = neonCol ? new THREE.MeshStandardMaterial({ color: neonCol, emissive: neonCol, emissiveIntensity: 0.65 }) : bodyMat;
        const wing = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.18, 0.10, 0.46), wingMat);
        wing.position.set(0, 0.45 + bodyH + 0.48, -bodyL / 2 + 0.25);
        [-0.7, 0.7].forEach((sx) => {
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.48, 0.26), tireMat);
          strut.position.set(sx, 0.45 + bodyH + 0.22, -bodyL / 2 + 0.25);
          g.add(strut);
        });
        g.add(wing);

        if (type === "hypercar") {
          const glow = new THREE.Mesh(
            new THREE.PlaneGeometry(bodyW + 0.4, bodyL + 0.3),
            new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
          );
          glow.rotation.x = -Math.PI / 2;
          glow.position.y = 0.08;
          g.add(glow);
        }
      }
      return { group: g, wheels, seatY: 0.28, hover: false };
    }

    if (type === "hovercar" || type === "jet") {
      // 🛸 Hovercar Volante / 🚀 Jet RAG Légendaire (étapes finales avec score élevé)
      const isJet = type === "jet";
      const mainMat = new THREE.MeshStandardMaterial({
        color: isJet ? 0xf59e0b : 0x6366f1,
        metalness: 0.78,
        roughness: 0.18
      });
      const glowCol = isJet ? 0x38bdf8 : 0x22d3ee;
      const glowMat = new THREE.MeshBasicMaterial({ color: glowCol });

      const hull = new THREE.Mesh(new THREE.BoxGeometry(isJet ? 1.8 : 2.2, 0.58, isJet ? 4.8 : 4.1), mainMat);
      hull.position.set(0, 0.95, 0);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(isJet ? 0.92 : 1.05, 1.5, 6), mainMat);
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 0.95, isJet ? 3.1 : 2.6);

      // Ailes futuristes
      const wings = new THREE.Mesh(new THREE.BoxGeometry(isJet ? 4.8 : 3.2, 0.12, 1.45), mainMat);
      wings.position.set(0, 0.92, -0.35);

      // Anneaux anti-gravité lumineux dessous
      [[-0.85, 1.1], [0.85, 1.1], [-0.85, -1.2], [0.85, -1.2]].forEach(([rx, rz]) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 8, 18), glowMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(rx, 0.52, rz);
        g.add(ring);
      });

      // Réacteurs arrière lumineux
      [-0.48, 0.48].forEach((tx) => {
        const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.45, 12), glowMat);
        thruster.rotation.x = Math.PI / 2;
        thruster.position.set(tx, 0.95, isJet ? -2.55 : -2.18);
        g.add(thruster);
      });

      g.add(hull, nose, wings);
      return { group: g, wheels, seatY: 0.62, hover: true };
    }

    return { group: g, wheels, seatY: 0, hover: false };
  }

  function applyVehicle(type, speed) {
    vehicleType = type || "foot";
    vehicleSpeed = speed || 10.5;
    if (!playerGroup) return;
    if (vehicleGroup) playerGroup.remove(vehicleGroup);
    const built = buildVehicle(vehicleType);
    vehicleGroup = built.group;
    vehicleGroup.userData = { seatY: built.seatY, hover: built.hover };
    vehicleWheels = built.wheels;
    playerGroup.add(vehicleGroup);
    syncVehicleVisibility();
  }

  function syncVehicleVisibility() {
    if (!vehicleGroup || !avatarInnerGroup) return;
    const show = mode === "street" && vehicleType !== "foot";
    vehicleGroup.visible = show;
    avatarInnerGroup.position.y = show ? (vehicleGroup.userData.seatY || 0) : 0;
  }

  // ---------- Forêt 3D des Diplômés (où apparaissent les personnages qui ont terminé les 6 portes) ----------
  function buildForestScene() {
    forestGroup = new THREE.Group();
    forestGroup.visible = false;
    scene.add(forestGroup);

    // Sol de la forêt (grande clairière verdoyante)
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x3f7d20, roughness: 0.95 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(65, 40), grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    forestGroup.add(ground);

    // Clairière centrale en terre douce / pierre
    const clearMat = new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.9 });
    const clearing = new THREE.Mesh(new THREE.CircleGeometry(11.5, 32), clearMat);
    clearing.rotation.x = -Math.PI / 2;
    clearing.position.y = 0.02;
    forestGroup.add(clearing);

    // Feu de camp doré au centre
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), stoneMat);
      st.position.set(Math.cos(a) * 1.15, 0.2, Math.sin(a) * 1.15);
      forestGroup.add(st);
    }
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.35, 8),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    );
    flame.position.set(0, 0.72, 0);
    const flameCore = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 0.9, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    flameCore.position.set(0, 0.62, 0);
    const fireLight = new THREE.PointLight(0xfbbf24, 1.8, 24);
    fireLight.position.set(0, 2.2, 0);
    forestGroup.add(flame, flameCore, fireLight);

    // Couronne dense d'arbres (sapins + arbres feuillus + cerisiers sakura) tout autour de la clairière
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + (i % 2) * 0.06;
      const r = 14.5 + (i % 3) * 5.2;
      const tx = Math.cos(a) * r;
      const tz = Math.sin(a) * r;
      if (Math.abs(tx) < 3.2 && tz > 10) continue;

      if (i % 3 === 0) {
        const pGroup = new THREE.Group();
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 8), trunkMat);
        tr.position.y = 1.1;
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.6, 8), pineMat);
        c1.position.y = 3.2;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.0, 8), pineMat);
        c2.position.y = 5.1;
        pGroup.add(tr, c1, c2);
        pGroup.position.set(tx, 0, tz);
        forestGroup.add(pGroup);
      } else {
        const tree = buildAnimeTree(i % 5 === 0);
        tree.position.set(tx, 0, tz);
        tree.scale.setScalar(1.0 + (i % 3) * 0.22);
        forestGroup.add(tree);
      }
    }

    // Panneau de la Forêt des Diplômés
    const sign = makeTextSprite("🌲 LA FORÊT DES DIPLÔMÉS — TP_RAG", "Les étudiants qui ont terminé les 6 portes", "rgba(6,78,59,0.92)", "#fde047", 700, 145);
    sign.position.set(0, 5.2, -10.5);
    sign.scale.set(6.8, 1.4, 1);
    forestGroup.add(sign);

    // Anneau de sortie pour retourner à l'Avenue
    const exitRing = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 32), new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide }));
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(0, 0.06, 11.2);
    const exitSpr = makeTextSprite("← RETOUR À L'AVENUE", "Appuyez sur [E] ou Échap", "rgba(120,53,15,0.92)", "#fbbf24", 480, 130);
    exitSpr.position.set(0, 2.2, 12.2);
    exitSpr.scale.set(3.8, 1.0, 1);
    forestGroup.add(exitRing, exitSpr);

    // Conteneur dynamique des personnages diplômés
    const npcHolder = new THREE.Group();
    npcHolder.name = "forestNpcs";
    forestGroup.add(npcHolder);
  }

  function enterForest(finishers) {
    mode = "forest";
    streetGroup.visible = false;
    interiorGroup.visible = false;
    if (forestGroup) forestGroup.visible = true;

    const holder = forestGroup.getObjectByName("forestNpcs");
    if (holder) {
      while (holder.children.length) holder.remove(holder.children[0]);
      forestNpcs = [];
      const others = (finishers || []).filter((f) => !currentStudent || f.student.id !== currentStudent.id);
      const count = others.length;
      others.forEach((item, idx) => {
        const av = buildAvatar(item.student);
        av.group.children = av.group.children.filter((c) => !(c instanceof THREE.Sprite));
        const lbl = makeTextSprite(
          `${item.student.prenom} ${item.student.nom}`,
          `🏆 ${item.scorePct}%`,
          "rgba(6, 78, 59, 0.90)",
          "#fde047",
          520,
          135
        );
        lbl.position.set(0, 3.25, 0);
        lbl.scale.set(3.2, 0.85, 1);
        av.group.add(lbl);

        const angle = (idx / Math.max(1, count)) * Math.PI * 2 - Math.PI / 2;
        const radius = count <= 6 ? 5.6 : 7.8;
        av.group.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
        av.group.lookAt(0, 0, 0);
        holder.add(av.group);
        forestNpcs.push({ group: av.group, limbs: av.limbs, phase: idx * 1.1 });
      });
    }

    playerGroup.position.set(0, 0, 7.5);
    playerGroup.rotation.y = Math.PI;
    syncVehicleVisibility();
  }

  function enterStreet(teleportToChapterId) {
    mode = "street";
    streetGroup.visible = true;
    interiorGroup.visible = false;
    if (forestGroup) forestGroup.visible = false;
    if (teleportToChapterId === "finale") {
      playerGroup.position.set(0, 0, -104);
      playerGroup.rotation.y = Math.PI;
    } else if (teleportToChapterId) {
      const d = doorObjects.find((x) => x.id === teleportToChapterId);
      if (d) {
        const spot = CHAPTER_SPOTS.find((s) => s.id === teleportToChapterId);
        const offsetX = spot && spot.side === "left" ? 1.8 : -1.8;
        playerGroup.position.set(d.worldPos.x + offsetX, 0, d.worldPos.z);
        playerGroup.rotation.y = spot && spot.side === "left" ? -Math.PI / 2 : Math.PI / 2;
      }
    } else {
      playerGroup.position.set(0, 0, 2);
      playerGroup.rotation.y = Math.PI;
    }
    syncVehicleVisibility();
    refreshDoorStates();
  }

  function enterInterior(chapterId) {
    currentChapterId = chapterId;
    mode = "interior";
    streetGroup.visible = false;
    interiorGroup.visible = true;
    syncVehicleVisibility();

    const ch = chaptersRef.find((c) => c.id === chapterId);
    const oldBanner = interiorGroup.getObjectByName("interiorBanner");
    if (oldBanner && ch) {
      interiorGroup.remove(oldBanner);
      const nb = makeTextSprite(
        `CHAPITRE ${ch.id} : ${ch.title}`,
        "1) Passez le QCM à gauche  →  2) Débloquez le TP Colab à droite",
        "rgba(15,23,42,0.95)",
        ch.accentHex,
        740,
        150
      );
      nb.position.set(0, 5.45, -8.35);
      nb.scale.set(6.0, 1.24, 1);
      nb.name = "interiorBanner";
      interiorGroup.add(nb);
    }

    playerGroup.position.set(0, 0, 3.8);
    playerGroup.rotation.y = Math.PI;
    refreshDoorStates();
  }

  function applySceneTheme(theme) {
    currentTheme = theme === "light" ? "light" : "dark";
    if (!scene) return;
    const isLight = currentTheme === "light";

    scene.background = new THREE.Color(isLight ? 0x93c5fd : 0x090d1a);
    scene.fog = new THREE.FogExp2(isLight ? 0xfde68a : 0x090d1a, isLight ? 0.0042 : 0.009);

    if (themeRefs.skyMat) {
      if (themeRefs.skyMat.map) themeRefs.skyMat.map.dispose();
      themeRefs.skyMat.map = makeSkyTexture(isLight);
      themeRefs.skyMat.needsUpdate = true;
    }
    if (themeRefs.ambient) {
      themeRefs.ambient.color.setHex(isLight ? 0xfff3e0 : 0xc7d2fe);
      themeRefs.ambient.intensity = isLight ? 0.42 : 0.52;
    }
    if (themeRefs.hemi) {
      themeRefs.hemi.color.setHex(isLight ? 0x93c5fd : 0x312e81);
      themeRefs.hemi.groundColor.setHex(isLight ? 0xd6b89c : 0x0f172a);
      themeRefs.hemi.intensity = isLight ? 0.28 : 0.28;
    }
    if (themeRefs.sun) {
      themeRefs.sun.color.setHex(isLight ? 0xffd7a8 : 0x93c5fd);
      themeRefs.sun.intensity = isLight ? 0.72 : 0.55;
    }
    if (themeRefs.roadMat) themeRefs.roadMat.color.setHex(isLight ? 0x4b5563 : 0x1e293b);
    if (themeRefs.sidewalkMat) themeRefs.sidewalkMat.color.setHex(isLight ? 0xd6c7b2 : 0x334155);
    if (themeRefs.groundMat) themeRefs.groundMat.color.setHex(isLight ? 0x3f7d20 : 0x14331d);
    themeRefs.wallMats.forEach((m) => m.color.setHex(isLight ? 0xf5e6cc : 0xcbc0ad));
    themeRefs.windowMats.forEach((m) => {
      m.emissiveIntensity = isLight ? 0.45 : 0.95;
    });
    if (themeRefs.interiorFloorMat) themeRefs.interiorFloorMat.color.setHex(isLight ? 0xffffff : 0xc4b099);
    if (themeRefs.interiorWallMat) themeRefs.interiorWallMat.color.setHex(isLight ? 0xf0e4d6 : 0xb8a898);
  }

  function init(canvas, student, chapters, progress, callbacks) {
    stopPreview();
    chaptersRef = chapters;
    progressRef = progress;
    currentStudent = student;
    onPromptChange = callbacks.onPromptChange;
    onInteract = callbacks.onInteract;

    if (animId) cancelAnimationFrame(animId);
    if (renderer) renderer.dispose();

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 260);
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;

    themeRefs = {
      ambient: null, hemi: null, sun: null,
      roadMat: null, sidewalkMat: null, groundMat: null,
      wallMats: [], windowMats: [],
      interiorFloorMat: null, interiorWallMat: null, skyMat: null
    };

    const ambient = new THREE.AmbientLight(0xfff7ed, 0.85);
    const hemi = new THREE.HemisphereLight(0xbae6fd, 0xfed7aa, 0.55);
    const sun = new THREE.DirectionalLight(0xffedd5, 1.15);
    sun.position.set(22, 32, 18);
    sun.castShadow = true;
    themeRefs.ambient = ambient;
    themeRefs.hemi = hemi;
    themeRefs.sun = sun;
    scene.add(ambient, hemi, sun);

    buildStreetScene();
    buildInteriorScene();
    buildForestScene();
    applySceneTheme(currentTheme);

    const avBuilt = buildAvatar(student);
    playerGroup = new THREE.Group();
    avatarInnerGroup = avBuilt.group;
    playerLimbs = avBuilt.limbs;
    playerGroup.add(avatarInnerGroup);
    vehicleGroup = null;
    applyVehicle(vehicleType, vehicleSpeed);
    scene.add(playerGroup);

    enterStreet(null);

    clock = new THREE.Clock();

    window.addEventListener("resize", handleResize);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    animate();
  }

  function handleResize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function handleKeyDown(e) {
    keys[e.code] = true;
    if ((e.code === "KeyE" || e.code === "Enter" || e.code === "Space") && !isModalOpen()) {
      if (nearestInteractable && onInteract) {
        onInteract(nearestInteractable);
      }
    }
    if (e.code === "Escape" && !isModalOpen() && (mode === "interior" || mode === "forest")) {
      enterStreet(mode === "forest" ? 6 : currentChapterId);
    }
  }

  function handleKeyUp(e) {
    keys[e.code] = false;
  }

  function isModalOpen() {
    return document.body.classList.contains("modal-open");
  }

  function animate() {
    animId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // Mode fond d'écran 3D (écran d'accueil TP_RAG.EXE avec nos maisons en arrière-plan)
    if (mode === "bg") {
      const zPan = -12 - Math.sin(t * 0.16) * 26;
      const xPan = Math.sin(t * 0.22) * 2.2;
      camera.position.set(xPan, 5.4, zPan + 16);
      camera.lookAt(0, 3.0, zPan - 14);
      renderer.render(scene, camera);
      return;
    }

    let moveX = touchInput.x;
    let moveZ = touchInput.z;
    if (!isModalOpen()) {
      if (keys["KeyW"] || keys["KeyZ"] || keys["ArrowUp"]) moveZ -= 1;
      if (keys["KeyS"] || keys["ArrowDown"]) moveZ += 1;
      if (keys["KeyA"] || keys["KeyQ"] || keys["ArrowLeft"]) moveX -= 1;
      if (keys["KeyD"] || keys["ArrowRight"]) moveX += 1;
    }

    const riding = mode === "street" && vehicleType !== "foot";
    const moving = Math.hypot(moveX, moveZ) > 0.05;
    if (moving) {
      const len = Math.hypot(moveX, moveZ);
      const speed = riding ? vehicleSpeed : 10.5;
      const vx = (moveX / len) * speed * dt;
      const vz = (moveZ / len) * speed * dt;

      playerGroup.position.x += vx;
      playerGroup.position.z += vz;

      if (mode === "street") {
        playerGroup.position.x = Math.max(-6.8, Math.min(6.8, playerGroup.position.x));
        playerGroup.position.z = Math.max(finaleUnlocked ? -113 : -110, Math.min(8, playerGroup.position.z));
      } else if (mode === "forest") {
        const distC = Math.hypot(playerGroup.position.x, playerGroup.position.z);
        if (distC > 13.2) {
          playerGroup.position.x *= 13.2 / distC;
          playerGroup.position.z *= 13.2 / distC;
        }
      } else {
        playerGroup.position.x = Math.max(-8.2, Math.min(8.2, playerGroup.position.x));
        playerGroup.position.z = Math.max(-7.2, Math.min(7.2, playerGroup.position.z));
      }

      const targetAngle = Math.atan2(vx, vz);
      playerGroup.rotation.y = targetAngle;

      if (riding) {
        vehicleWheels.forEach((w) => { w.rotation.x += dt * speed * 0.9; });
        playerLimbs.leftLeg.rotation.x = -0.35;
        playerLimbs.rightLeg.rotation.x = -0.35;
        playerLimbs.leftArm.rotation.x = -0.55;
        playerLimbs.rightArm.rotation.x = -0.55;
      } else {
        const swing = Math.sin(t * 11) * 0.65;
        playerLimbs.leftLeg.rotation.x = swing;
        playerLimbs.rightLeg.rotation.x = -swing;
        playerLimbs.leftArm.rotation.x = -swing * 0.75;
        playerLimbs.rightArm.rotation.x = swing * 0.75;
      }
    } else if (!riding) {
      playerLimbs.leftLeg.rotation.x *= 0.8;
      playerLimbs.rightLeg.rotation.x *= 0.8;
      playerLimbs.leftArm.rotation.x *= 0.8;
      playerLimbs.rightArm.rotation.x *= 0.8;
    }

    if (riding && vehicleGroup && vehicleGroup.userData.hover) {
      const bob = Math.sin(t * 3.5) * 0.16;
      vehicleGroup.position.y = bob;
      avatarInnerGroup.position.y = (vehicleGroup.userData.seatY || 0.62) + bob;
    } else if (vehicleGroup) {
      vehicleGroup.position.y = 0;
    }

    // Animation joyeuse des diplômés dans la forêt
    if (mode === "forest" && forestNpcs.length) {
      forestNpcs.forEach((npc) => {
        const wave = Math.sin(t * 3.2 + npc.phase);
        npc.group.position.y = Math.abs(wave) * 0.14;
        npc.limbs.leftArm.rotation.x = -0.35 + wave * 0.35;
        npc.limbs.rightArm.rotation.x = -0.35 - wave * 0.35;
      });
    }

    const camTargetPos = mode === "street"
      ? new THREE.Vector3(playerGroup.position.x * 0.6, 5.6, playerGroup.position.z + 10.4)
      : mode === "forest"
        ? new THREE.Vector3(playerGroup.position.x * 0.65, 6.2, playerGroup.position.z + 11.2)
        : new THREE.Vector3(playerGroup.position.x * 0.5, 5.2, playerGroup.position.z + 8.5);
    camera.position.lerp(camTargetPos, 0.1);
    camera.lookAt(playerGroup.position.x, 1.8, playerGroup.position.z - 2.5);

    // Animation lumineuse de la Porte Finale (rayons qui s'intensifient quand le joueur s'approche)
    if (mode === "street" && finalePortalGroup && finaleUnlocked) {
      const ud = finalePortalGroup.userData;
      const distF = Math.hypot(playerGroup.position.x, playerGroup.position.z - (-112));
      const proximity = Math.max(0, 1 - distF / 18);
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
      ud.haloRing.rotation.z = t * 1.1;
      ud.beamMat.opacity = 0.16 + proximity * 0.34 + pulse * 0.10;
      ud.portalCoreMat.opacity = 0.78 + pulse * 0.22;
      ud.portalLight.intensity = 1.8 + proximity * 3.2 + pulse * 0.8;

      // Entrée automatique dans la lumière quand le joueur traverse la porte !
      if (distF < 2.2 && !isModalOpen() && !finaleTriggered) {
        finaleTriggered = true;
        if (onInteract) onInteract({ type: "finale" });
      } else if (distF > 5.0) {
        finaleTriggered = false;
      }
    }

    let found = null;
    if (mode === "street") {
      if (finaleUnlocked && Math.hypot(playerGroup.position.x, playerGroup.position.z - (-109)) < 4.5) {
        found = {
          type: "finale",
          unlocked: true,
          label: "✨ Appuyez sur [E] ou Entrée pour entrer dans la Porte Finale et voir ton score !"
        };
      }
      for (const d of doorObjects) {
        if (found) break;
        const dist = playerGroup.position.distanceTo(d.worldPos);
        if (dist < 3.6) {
          const st = progressRef[d.id] || { unlocked: d.id === 1 };
          found = {
            type: "chapter",
            chapterId: d.id,
            unlocked: st.unlocked || d.id === 1,
            label: (st.unlocked || d.id === 1)
              ? `Appuyez sur [E] pour entrer — Porte ${d.id} : ${d.chapter.title}`
              : `🔒 Porte ${d.id} verrouillée ! Terminez d'abord le Chapitre ${d.id - 1}.`
          };
          break;
        }
      }
    } else if (mode === "forest") {
      const p = playerGroup.position;
      if (Math.hypot(p.x - 0, p.z - 11.2) < 3.0) {
        found = {
          type: "exit_forest",
          unlocked: true,
          label: "Appuyez sur [E] pour retourner sur l'Avenue du RAG"
        };
      }
    } else {
      const p = playerGroup.position;
      const st = progressRef[currentChapterId] || { qcmDone: false, tpDone: false };
      if (Math.hypot(p.x - (-4.5), p.z - (-6.2)) < 3.0) {
        found = {
          type: "qcm",
          chapterId: currentChapterId,
          unlocked: true,
          label: `Appuyez sur [E] pour ouvrir le QCM — Chapitre ${currentChapterId}`
        };
      } else if (Math.hypot(p.x - 4.5, p.z - (-6.2)) < 3.0) {
        found = {
          type: "tp",
          chapterId: currentChapterId,
          unlocked: st.qcmDone,
          label: st.qcmDone
            ? `Appuyez sur [E] pour ouvrir le TP Colab — Chapitre ${currentChapterId}`
            : `🔒 Sous-porte TP verrouillée ! Réussissez d'abord le QCM à gauche.`
        };
      } else if (Math.hypot(p.x - 0, p.z - 6.2) < 2.8) {
        found = {
          type: "exit",
          chapterId: currentChapterId,
          unlocked: true,
          label: "Appuyez sur [E] pour sortir vers l'Avenue du RAG"
        };
      }
    }

    if (JSON.stringify(found) !== JSON.stringify(nearestInteractable)) {
      nearestInteractable = found;
      if (onPromptChange) onPromptChange(found);
    }

    renderer.render(scene, camera);
  }

  function initBackground(canvas, chapters) {
    chaptersRef = chapters;
    progressRef = {};
    chapters.forEach((c) => { progressRef[c.id] = { unlocked: c.id === 1, qcmDone: false, tpDone: false }; });

    if (animId) cancelAnimationFrame(animId);
    if (renderer) renderer.dispose();

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 260);
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;

    themeRefs = {
      ambient: null, hemi: null, sun: null,
      roadMat: null, sidewalkMat: null, groundMat: null,
      wallMats: [], windowMats: [],
      interiorFloorMat: null, interiorWallMat: null, skyMat: null
    };

    const ambient = new THREE.AmbientLight(0xfff3e0, 0.45);
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0xd6b89c, 0.28);
    const sun = new THREE.DirectionalLight(0xffd7a8, 0.72);
    sun.position.set(22, 32, 18);
    sun.castShadow = true;
    themeRefs.ambient = ambient;
    themeRefs.hemi = hemi;
    themeRefs.sun = sun;
    scene.add(ambient, hemi, sun);

    buildStreetScene();
    applySceneTheme(currentTheme);
    refreshDoorStates();

    mode = "bg";
    clock = new THREE.Clock();
    window.addEventListener("resize", handleResize);
    animate();
  }

  return {
    renderPreview,
    stopPreview,
    initBackground,
    init,
    enterStreet,
    enterInterior,
    enterForest,
    refreshDoorStates,
    setTheme: applySceneTheme,
    setVehicle: applyVehicle,
    setProgress(p) {
      progressRef = p;
      refreshDoorStates();
    },
    setTouchMove(x, z) {
      touchInput.x = x;
      touchInput.z = z;
    },
    triggerInteract() {
      if (nearestInteractable && onInteract) onInteract(nearestInteractable);
    },
    getMode() { return mode; },
    getCurrentChapterId() { return currentChapterId; }
  };
})();
