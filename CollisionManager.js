import * as THREE from 'https://unpkg.com/three@0.164.1/build/three.module.js';

export class CollisionManager {

    static checkAABB(bodyA, posA, bodyB, posB) {

        const a = bodyA.getAABB(posA);
        const b = bodyB.getAABB(posB);

        return (

            a.minX <= b.maxX &&
            a.maxX >= b.minX &&

            a.minY <= b.maxY &&
            a.maxY >= b.minY &&

            a.minZ <= b.maxZ &&
            a.maxZ >= b.minZ

        );

    }

    static resolveCollision(
        bodyA,
        posA,
        bodyB,
        posB
    ) {

        const normal = posB.clone()
            .sub(posA)
            .normalize();

        const relativeVelocity =
            bodyB.velocity.clone()
            .sub(bodyA.velocity);

        const velocityAlongNormal =
            relativeVelocity.dot(normal);

        if (velocityAlongNormal > 0)
            return normal;

        const restitution = Math.min(
            bodyA.restitution,
            bodyB.restitution
        );

        const impulseMagnitude =

            -(1 + restitution)
            *
            velocityAlongNormal
            /
            (
                (1 / bodyA.mass)
                +
                (1 / bodyB.mass)
            );

        const impulse =
            normal.clone()
            .multiplyScalar(
                impulseMagnitude
            );

        bodyA.velocity.sub(
            impulse.clone()
            .divideScalar(bodyA.mass)
        );

        bodyB.velocity.add(
            impulse.clone()
            .divideScalar(bodyB.mass)
        );

        return normal;

    }

}