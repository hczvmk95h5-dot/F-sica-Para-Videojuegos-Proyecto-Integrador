import * as THREE from 'https://unpkg.com/three@0.164.1/build/three.module.js';
import { PhysicsBody } from './PhysicsBody.js';
import { CollisionManager } from './CollisionManager.js';

/*
=====================
ESCENA Y CÁMARA
=====================
*/
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e); // Estilo más técnico/oscuro

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 8, 12);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

/*
=====================
ILUMINACIÓN
=====================
*/
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
directionalLight.position.set(5, 15, 5);
scene.add(directionalLight);

/*
=====================
MALLAS (GEOMETRÍA)
=====================
*/
const cubeGeometry = new THREE.BoxGeometry(1, 1, 1);

// Jugador (Rojo)
const cube = new THREE.Mesh(cubeGeometry, new THREE.MeshStandardMaterial({ color: 0xff4444 }));
cube.position.set(-3, 0.5, 0);
scene.add(cube);

// Objetivo (Azul)
const cube2 = new THREE.Mesh(cubeGeometry, new THREE.MeshStandardMaterial({ color: 0x4444ff }));
cube2.position.set(3, 0.5, 0);
scene.add(cube2);

/*
===================================================
COMPETENCIA: MODELADO CINEMÁTICO (Brazo Articulado)
===================================================
Añadimos un péndulo/brazo encima del cubo azul que rota 
procedimentalmente usando jerarquías de transformación nativas.
*/
const armBase = new THREE.Group();
armBase.position.set(0, 0.5, 0); // Posición local relativa al cubo azul
cube2.add(armBase); // Jerarquía cinemática: si el cubo azul se mueve, el brazo lo sigue.

const armJointGeometry = new THREE.CylinderGeometry(0.2, 0.2, 1.5);
const armMaterial = new THREE.MeshStandardMaterial({ color: 0x00ffcc });
const armMesh = new THREE.Mesh(armJointGeometry, armMaterial);
armMesh.position.y = 0.75; // Desfase para que rote desde la base del cilindro
armMesh.rotation.z = Math.PI / 4; 
armBase.add(armMesh);

// Piso
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: 0x222222 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

/*
=====================
CUERPOS FÍSICOS (DINÁMICA)
=====================
*/
const body = new PhysicsBody({ mass: 1, gravity: 9.8, airDrag: 0.5, groundFriction: 8 });
const body2 = new PhysicsBody({ mass: 3, gravity: 9.8, airDrag: 0.5, groundFriction: 8, restitution: 0.8 });

/*
=====================
CONTROLES
=====================
*/
const keys = {};
window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    keys[key] = true;

    if (key === "1") { body.restitution = 1; body2.restitution = 1; }
    if (key === "2") { body.restitution = 0.5; body2.restitution = 0.5; }
    if (key === "3") { body.restitution = 0; body2.restitution = 0; }

    if (event.code === "Space" && body.isGrounded) {
        body.applyImpulse(new THREE.Vector3(0, 6, 0));
        body.isGrounded = false;
    }
});

window.addEventListener("keyup", (event) => { keys[event.key.toLowerCase()] = false; });

/*
=====================
BUCLE DE ANIMACIÓN
=====================
*/
const clock = new THREE.Clock();
let impactArrow = null;
let armVelocity = 0; // Velocidad angular procedimental

function animate() {
    requestAnimationFrame(animate);
    const deltaTime = clock.getDelta();

    // Movimiento Jugador
    const moveForce = 30;
    if (keys["w"]) body.applyForce(new THREE.Vector3(0, 0, -moveForce));
    if (keys["s"]) body.applyForce(new THREE.Vector3(0, 0, moveForce));
    if (keys["a"]) body.applyForce(new THREE.Vector3(-moveForce, 0, 0));
    if (keys["d"]) body.applyForce(new THREE.Vector3(moveForce, 0, 0));

    // Actualizar Cuerpos Físicos (Leyes de Newton + Integración de Euler)
    body.update(deltaTime);
    body2.update(deltaTime);

    // Aplicar velocidades a posiciones espaciales
    cube.position.add(body.velocity.clone().multiplyScalar(deltaTime));
    cube2.position.add(body2.velocity.clone().multiplyScalar(deltaTime));

    /*
    ===================================================
    COMPETENCIA: DETECCIÓN ESPACIAL (Fase Amplia Simula)
    ===================================================
    Un chequeo de Fase Amplia por distancia radial antes de computar el AABB (Fase Estrecha).
    */
    const broadPhaseDistance = cube.position.distanceTo(cube2.position);
    
    if (broadPhaseDistance < 4.0) { // Fase Amplia da Verdadero: Pasamos a Fase Estrecha
        
        if (CollisionManager.checkAABB(body, cube.position, body2, cube2.position)) {
            const normal = CollisionManager.resolveCollision(body, cube.position, body2, cube2.position);

            // Corrección de Clipping
            cube.position.add(normal.clone().multiplyScalar(-0.05));
            cube2.position.add(normal.clone().multiplyScalar(0.05));

            /*
            ===================================================
            ANIMACIÓN PROCEDIMENTAL / CINEMÁTICA REACCIONARIA
            ===================================================
            Al chocar, transferimos parte de la fuerza del impacto a la 
            velocidad angular del brazo robótico superior.
            */
            armVelocity = body2.velocity.length() * 3.0;

            // Renderizado de Vector de Impacto
            if (impactArrow) scene.remove(impactArrow);
            impactArrow = new THREE.ArrowHelper(normal, cube.position, 2, 0xffff00);
            scene.add(impactArrow);
        }
    }

    // Simulación cinemática del péndulo/brazo con fricción angular
    armVelocity += (0 - armBase.rotation.z) * 2.0 * deltaTime; // Fuerza elástica de retorno
    armVelocity *= 0.95; // Fricción angular
    armBase.rotation.z += armVelocity * deltaTime;

    // Colisión Suelo - Jugador
    if (cube.position.y <= 0.5) {
        cube.position.y = 0.5;
        if (body.velocity.y < 0) body.velocity.y = 0;
        body.isGrounded = true;
    } else { body.isGrounded = false; }

    // Colisión Suelo - Objetivo
    if (cube2.position.y <= 0.5) {
        cube2.position.y = 0.5;
        if (body2.velocity.y < 0) body2.velocity.y = 0;
        body2.isGrounded = true;
    } else { body2.isGrounded = false; }

    // Seguimiento de Cámara
    camera.position.x = cube.position.x;
    camera.position.z = cube.position.z + 12;
    camera.lookAt(cube.position);

    renderer.render(scene, camera);
}

animate();

window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});