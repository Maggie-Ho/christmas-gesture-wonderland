import * as THREE from 'three';
import { portals } from '../scenes/SceneRegistry';
import type { CardCarousel } from '../world/CardCarousel';
import { makeBurst, makeRadiance, positionSceneCamera } from '../world/SceneEffects';
import { disposeGroup, smoothstep } from '../world/visualMath';

export class TransitionController {
  private readonly effects = new THREE.Group();
  private readonly halo = makeRadiance(0xffcc80);
  private readonly dust = makeBurst(730, 0xffcc80, 1193, 2.6);
  private readonly hubCamera = new THREE.PerspectiveCamera();
  private readonly destination = new THREE.PerspectiveCamera();
  private readonly startPosition = new THREE.Vector3();
  private readonly startRotation = new THREE.Quaternion();
  private readonly center = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private readonly rotation = new THREE.Quaternion();
  private readonly entryOrientation = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0, 0));
  private startFov = 42;
  private entryPose: ReturnType<CardCarousel['cardPose']> | null = null;

  constructor(scene: THREE.Scene, private readonly camera: THREE.PerspectiveCamera, private readonly reduced: boolean) {
    this.effects.add(this.halo, this.dust.points);
    this.effects.visible = false;
    scene.add(this.effects);
    this.resetHubView();
  }

  private frameHub() {
    const portrait = Math.max(0, 1 - this.camera.aspect);
    this.hubCamera.fov = this.camera.aspect < .8 ? 48 : 42;
    this.hubCamera.position.set(0, 4.35 + portrait * 0.45, 16.05 + portrait * 3.4);
    this.hubCamera.lookAt(0, 0.28, 0);
  }

  private setFov(fov: number) {
    if (fov === this.camera.fov) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  resetHubView() {
    this.frameHub();
    this.setFov(this.hubCamera.fov);
    this.camera.position.copy(this.hubCamera.position);
    this.camera.quaternion.copy(this.hubCamera.quaternion);
    this.camera.updateMatrixWorld();
  }

  startEntry(carousel: CardCarousel, index: number) {
    this.entryPose = carousel.cardPose(index);
    this.effects.visible = !this.reduced;
    this.dust.points.position.set(0, 0.65, 5.6);
  }

  enter(portal: CardCarousel, index: number, progress: number) {
    const pose = this.entryPose;
    if (!pose) return;
    this.frameHub();
    this.aim.set(0, 1.05, 5.7);
    const pull = smoothstep(0, 0.63, progress);
    this.center.copy(pose.position).lerp(this.aim, pull);
    this.rotation.copy(pose.rotation).slerp(this.entryOrientation, pull);
    portal.transition(index, this.center, this.rotation, pose.scale + pull * (this.reduced ? 0.15 : 1.38),
      1 - smoothstep(0.38, 0.76, progress), smoothstep(0, 0.59, progress));
    this.destination.aspect = this.camera.aspect;
    const view = portals[index].entryView;
    if (view) {
      this.destination.position.set(...(this.reduced ? view.settled : view.start));
      this.destination.lookAt(...view.target);
    } else {
      positionSceneCamera(this.destination);
    }
    this.camera.position.copy(this.hubCamera.position);
    this.camera.quaternion.copy(this.hubCamera.quaternion);
    if (!this.reduced) {
      const dive = smoothstep(0.05, 0.57, progress);
      this.aim.set(0, 2.42, 9.3 + Math.max(0, 1 - this.camera.aspect) * 2);
      this.camera.position.lerp(this.aim, dive);
      this.camera.lookAt(0, 0.72 + dive * 0.55, 3.9 * dive);
    }
    const settle = smoothstep(0.56, 1, progress);
    if (view) this.setFov(THREE.MathUtils.lerp(this.hubCamera.fov, view.fov(this.camera.aspect), settle));
    this.camera.position.lerp(this.destination.position, settle);
    this.camera.quaternion.slerp(this.destination.quaternion, settle);
    this.camera.updateMatrixWorld();
    this.dust.setProgress(smoothstep(0.34, 1, progress));
    this.halo.position.set(0, 0.65, 5.6);
    this.halo.quaternion.copy(this.camera.quaternion);
    this.halo.scale.setScalar(2.5 + progress * 3.45);
    this.halo.material.uniforms.amount.value = Math.sin(Math.PI * smoothstep(0.29, 0.94, progress)) * 1.26;
  }

  startExit(carousel: CardCarousel, index: number) {
    this.startFov = this.camera.fov;
    this.startPosition.copy(this.camera.position);
    this.startRotation.copy(this.camera.quaternion);
    carousel.restore(index);
    this.effects.visible = !this.reduced;
    this.dust.points.position.set(0, 1.47, 0);
  }

  exit(carousel: CardCarousel, index: number, progress: number, scene: THREE.Group) {
    this.frameHub();
    const travel = smoothstep(0, 0.93, progress);
    this.setFov(THREE.MathUtils.lerp(this.startFov, this.hubCamera.fov, travel));
    this.camera.position.copy(this.startPosition).lerp(this.hubCamera.position, travel);
    this.camera.quaternion.copy(this.startRotation).slerp(this.hubCamera.quaternion, travel);
    this.camera.updateMatrixWorld();
    scene.scale.setScalar(1 - smoothstep(0.04, 0.68, progress) * 0.92);
    scene.visible = progress < 0.66;
    const pose = carousel.cardPose(index);
    this.center.copy(pose.position);
    this.center.y -= (1 - travel) * 0.36;
    const comingBack = smoothstep(0.28, 0.94, progress);
    carousel.transition(index, this.center, pose.rotation, 0.9 + comingBack * 0.1, comingBack, 1 - comingBack);
    this.dust.setProgress(smoothstep(0.06, 0.88, progress));
    this.halo.position.set(0, 1.47, 0);
    this.halo.quaternion.copy(this.camera.quaternion);
    this.halo.scale.setScalar(3.5);
    this.halo.material.uniforms.amount.value = Math.sin(Math.PI * travel) * 0.65;
  }

  finish() { this.effects.visible = false; }

  dispose() { disposeGroup(this.effects); }
}
