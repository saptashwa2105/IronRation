import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export default function IronHeroScene({ fallback = null }) {
  const containerRef = useRef(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let animId = null;
    let renderer = null;
    let scene = null;
    let camera = null;
    let group = null;

    try {
      const width = container.clientWidth || 208;
      const height = container.clientHeight || 224;

      // 1. Scene & Camera Setup
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      camera.position.set(0, 0, 7.0);

      // 2. Renderer with Alpha and High-DPI support
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'low-power'
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x000000, 0);

      const canvas = renderer.domElement;
      canvas.setAttribute('aria-hidden', 'true');
      canvas.setAttribute('tabindex', '-1');
      canvas.className = 'w-full h-full object-contain pointer-events-none drop-shadow-[0_15px_25px_rgba(0,0,0,0.65)]';
      container.appendChild(canvas);

      // 3. Lighting (Graphite steel with restrained violet and orange core accents)
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
      scene.add(ambientLight);

      const keyLight = new THREE.DirectionalLight(0xffedd5, 2.2);
      keyLight.position.set(3, 4, 5);
      scene.add(keyLight);

      const violetRimLight = new THREE.DirectionalLight(0x8b5cf6, 1.4);
      violetRimLight.position.set(-3, -2, 3);
      scene.add(violetRimLight);

      const orangeCoreLight = new THREE.PointLight(0xea580c, 1.8, 5);
      orangeCoreLight.position.set(0, 0, 1.2);
      scene.add(orangeCoreLight);

      // 4. Procedural IronRation Shield Group
      group = new THREE.Group();

      // A. Outer Heavy Steel Shield Hull
      const outerShape = new THREE.Shape();
      outerShape.moveTo(0, 2.0);
      outerShape.lineTo(1.6, 1.4);
      outerShape.lineTo(1.3, -0.6);
      outerShape.lineTo(0, -2.0);
      outerShape.lineTo(-1.3, -0.6);
      outerShape.lineTo(-1.6, 1.4);
      outerShape.closePath();

      const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.08,
        bevelSegments: 3,
      });
      const outerMat = new THREE.MeshStandardMaterial({
        color: 0x1e1b2e, // deep graphite-steel with subtle violet tint
        roughness: 0.35,
        metalness: 0.85,
      });
      const outerMesh = new THREE.Mesh(outerGeo, outerMat);
      outerGeo.center();
      group.add(outerMesh);

      // B. Inner Armor Plate
      const innerShape = new THREE.Shape();
      innerShape.moveTo(0, 1.6);
      innerShape.lineTo(1.25, 1.1);
      innerShape.lineTo(1.0, -0.45);
      innerShape.lineTo(0, -1.55);
      innerShape.lineTo(-1.0, -0.45);
      innerShape.lineTo(-1.25, 1.1);
      innerShape.closePath();

      const innerGeo = new THREE.ExtrudeGeometry(innerShape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.05,
        bevelSegments: 2,
      });
      const innerMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a, // dark industrial slate
        roughness: 0.45,
        metalness: 0.65,
      });
      const innerMesh = new THREE.Mesh(innerGeo, innerMat);
      innerGeo.center();
      innerMesh.position.z = 0.14;
      group.add(innerMesh);

      // C. Beveled Violet Trim Ring
      const rimMat = new THREE.MeshStandardMaterial({
        color: 0x7c3aed, // restrained IronRation violet
        roughness: 0.3,
        metalness: 0.7,
      });
      const rimGeo = new THREE.ExtrudeGeometry(innerShape, {
        depth: 0.04,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.02,
        bevelSegments: 1,
      });
      rimGeo.center();
      const rimMesh = new THREE.Mesh(rimGeo, rimMat);
      rimMesh.position.z = 0.23;
      group.add(rimMesh);

      // D. Central Tactical Core Housing (Obsidian Hexagon)
      const coreShape = new THREE.Shape();
      coreShape.moveTo(0, 0.7);
      coreShape.lineTo(0.5, 0.2);
      coreShape.lineTo(0.35, -0.6);
      coreShape.lineTo(0, -0.9);
      coreShape.lineTo(-0.35, -0.6);
      coreShape.lineTo(-0.5, 0.2);
      coreShape.closePath();

      const coreGeo = new THREE.ExtrudeGeometry(coreShape, {
        depth: 0.12,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 2,
      });
      coreGeo.center();
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.4,
        metalness: 0.8,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.position.z = 0.27;
      group.add(coreMesh);

      // E. Central Metallic Orange Reactor Bolt
      const boltShape = new THREE.Shape();
      boltShape.moveTo(0.04, 0.45);
      boltShape.lineTo(0.24, 0.05);
      boltShape.lineTo(0.02, 0.0);
      boltShape.lineTo(0.14, -0.45);
      boltShape.lineTo(-0.22, -0.02);
      boltShape.lineTo(-0.02, 0.05);
      boltShape.closePath();

      const boltGeo = new THREE.ExtrudeGeometry(boltShape, {
        depth: 0.1,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.02,
        bevelSegments: 2,
      });
      boltGeo.center();
      const orangeMat = new THREE.MeshStandardMaterial({
        color: 0xea580c, // IronRation metallic orange
        emissive: 0xc2410c,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.6,
      });
      const boltMesh = new THREE.Mesh(boltGeo, orangeMat);
      boltMesh.position.z = 0.36;
      group.add(boltMesh);

      // F. Tactical Hex Fasteners / Bolts
      const boltFastenerGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.08, 6);
      boltFastenerGeo.rotateX(Math.PI / 2);
      const boltFastenerMat = new THREE.MeshStandardMaterial({
        color: 0xc4b5fd, // pale titanium violet
        roughness: 0.25,
        metalness: 0.9,
      });

      const boltPositions = [
        [0, 1.45, 0.25],
        [1.05, 1.05, 0.25],
        [-1.05, 1.05, 0.25],
        [0.85, -0.4, 0.25],
        [-0.85, -0.4, 0.25],
        [0, -1.45, 0.25]
      ];

      boltPositions.forEach(([bx, by, bz]) => {
        const bMesh = new THREE.Mesh(boltFastenerGeo, boltFastenerMat);
        bMesh.position.set(bx, by, bz);
        group.add(bMesh);
      });

      scene.add(group);

      // 5. Pointer-Based Subtle Parallax
      let targetRotX = 0;
      let targetRotY = 0;
      let currentRotX = 0;
      let currentRotY = 0;

      const handlePointerMove = (e) => {
        const rect = container.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const normX = (e.clientX - centerX) / (window.innerWidth / 2);
        const normY = (e.clientY - centerY) / (window.innerHeight / 2);
        targetRotY = Math.max(-0.35, Math.min(0.35, normX * 0.35));
        targetRotX = Math.max(-0.25, Math.min(0.25, -normY * 0.25));
      };

      const handlePointerLeave = () => {
        targetRotX = 0;
        targetRotY = 0;
      };

      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      window.addEventListener('pointerleave', handlePointerLeave, { passive: true });

      // 6. Handle Visibility (Pause rendering when tab is hidden)
      let isVisible = !document.hidden;
      const handleVisibilityChange = () => {
        isVisible = !document.hidden;
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);

      // 7. Resize Observer
      const resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = entry.contentRect.width;
          const h = entry.contentRect.height;
          if (w > 0 && h > 0 && camera && renderer) {
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          }
        }
      });
      resizeObserver.observe(container);

      // 8. Animation & Render Loop
      const animate = () => {
        animId = requestAnimationFrame(animate);

        if (!isVisible) return;

        // Subtle damping interpolation for smooth pointer tracking
        currentRotX += (targetRotX - currentRotX) * 0.05;
        currentRotY += (targetRotY - currentRotY) * 0.05;

        if (group) {
          group.rotation.x = currentRotX;
          group.rotation.y = currentRotY;
        }

        renderer.render(scene, camera);
      };

      animate();

      // Cleanup on unmount (Strict Mode Safe)
      return () => {
        if (animId) cancelAnimationFrame(animId);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerleave', handlePointerLeave);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        resizeObserver.disconnect();

        if (scene) {
          scene.traverse((child) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
              if (Array.isArray(child.material)) {
                child.material.forEach(m => m.dispose());
              } else {
                child.material.dispose();
              }
            }
          });
        }

        if (renderer) {
          renderer.dispose();
          if (renderer.domElement && renderer.domElement.parentNode) {
            renderer.domElement.parentNode.removeChild(renderer.domElement);
          }
        }
      };
    } catch (err) {
      console.warn('[IronHeroScene] Failed to initialize WebGL scene, retaining fallback:', err);
      setHasError(true);
    }
  }, []);

  if (hasError) {
    return fallback;
  }

  return (
    <div 
      ref={containerRef} 
      className="relative w-full h-full flex items-center justify-center select-none"
      aria-hidden="true"
    />
  );
}
