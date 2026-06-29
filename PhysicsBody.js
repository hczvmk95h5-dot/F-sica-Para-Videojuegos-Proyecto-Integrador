import * as THREE from 'https://unpkg.com/three@0.164.1/build/three.module.js';

export class PhysicsBody {

    constructor(options = {}) {

        // Propiedades físicas básicas
        this.mass = options.mass ?? 1;
        this.restitution = options.restitution ?? 0.8;
        this.size = options.size ?? 1;

        this.velocity = new THREE.Vector3();
        this.acceleration = new THREE.Vector3();
        this.forces = new THREE.Vector3();

        // Configuración física
        this.gravity = options.gravity ?? 9.8;
        this.airDrag = options.airDrag ?? 0.5;
        this.groundFriction = options.groundFriction ?? 8;

        // Estado del objeto
        this.isGrounded = false;
    }

    /*
     * Aplica una fuerza constante.
     * Se acumula hasta que update() la procesa.
     */
    applyForce(force) {

        this.forces.add(force);

    }

    /*
     * Aplica un impulso instantáneo.
     * Modifica directamente la velocidad.
     */
    applyImpulse(impulse) {

        const deltaVelocity = impulse.clone()
            .divideScalar(this.mass);

        this.velocity.add(deltaVelocity);

    }

    /*
     * Limpia las fuerzas del frame anterior.
     */
    clearForces() {

        this.forces.set(0, 0, 0);

    }

    /*
     * Actualiza el estado físico.
     */
    update(deltaTime) {

        /*
         * Gravedad
         * F = m * g
         */
        this.forces.y -= this.mass * this.gravity;

        /*
         * Resistencia del aire
         * Opuesta a la velocidad.
         */
        const drag = this.velocity.clone()
            .multiplyScalar(-this.airDrag);

        this.forces.add(drag);

        /*
         * Rozamiento con el suelo
         */
        if (this.isGrounded) {

            const horizontalVelocity = new THREE.Vector3(
                this.velocity.x,
                0,
                this.velocity.z
            );

            const friction = horizontalVelocity
                .multiplyScalar(-this.groundFriction);

            this.forces.add(friction);

        }

        /*
         * Segunda Ley de Newton
         * F = m * a
         * a = F / m
         */
        this.acceleration.copy(this.forces)
            .divideScalar(this.mass);

        /*
         * Integración de velocidad
         */
        this.velocity.add(
            this.acceleration.clone()
                .multiplyScalar(deltaTime)
        );

        /*
         * Las fuerzas sólo viven un frame.
         */
        this.clearForces();

    }
    
getAABB(position) {

    const half = this.size / 2;

    return {

        minX: position.x - half,
        maxX: position.x + half,

        minY: position.y - half,
        maxY: position.y + half,

        minZ: position.z - half,
        maxZ: position.z + half

    };

}
}