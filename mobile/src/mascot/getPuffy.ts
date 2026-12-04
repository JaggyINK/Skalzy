import type { ThemeId } from "../theme/themes";
import { POSE_IMAGES } from "./poses.generated";

/** Asset Metro (résultat de require sur une image). */
export type PuffyImage = number;

export type PuffyPose = "base" | "bravo" | "oups" | "fete" | "reflechit" | "gonfle" | "degonfle";

const BASE: Record<ThemeId, PuffyImage> = {
  menthe: require("../../assets/mascot/puffy-menthe.png"),
  indigo: require("../../assets/mascot/puffy-indigo.png"),
  corail: require("../../assets/mascot/puffy-corail.png"),
  lime: require("../../assets/mascot/puffy-lime.png"),
};

/**
 * Image de Puffy pour un thème et une pose. Si la pose n'existe pas encore
 * dans assets/mascot/poses/ (copiée par le script de sync), renvoie l'image de base.
 */
export function getPuffy(theme: ThemeId, pose: PuffyPose = "base"): PuffyImage {
  if (pose !== "base") {
    const posed = POSE_IMAGES[`${theme}-${pose}`];
    if (posed) return posed;
  }
  return BASE[theme];
}

/** Image de Puffy portant un skin (de face), ou null si le skin ou l'image n'existe pas. */
export function getOutfitImage(theme: ThemeId, outfit: string | null | undefined): PuffyImage | null {
  if (!outfit) return null;
  return POSE_IMAGES[`${theme}-outfit-${outfit}`] ?? null;
}

/**
 * Image de Puffy pour une pose, avec son skin. Un skin n'existe qu'en une image (de face) : dès qu'il
 * est porté, c'est toujours cette image, quelle que soit la pose (la pose passe par l'animation, voir
 * `poseMotion`). Sans skin, ou si l'image manque, renvoie l'image de la pose.
 */
export function getPuffyDressed(theme: ThemeId, pose: PuffyPose, outfit: string | null | undefined): PuffyImage {
  return getOutfitImage(theme, outfit) ?? getPuffy(theme, pose);
}

/** Animation qui exprime une pose quand Puffy porte un skin (une seule image, de face). */
export type PoseMotion = "none" | "jump" | "shake" | "tilt" | "grow" | "shrink";

const POSE_MOTION: Record<PuffyPose, PoseMotion> = {
  base: "none",
  bravo: "jump",
  fete: "jump",
  oups: "shake",
  reflechit: "tilt",
  gonfle: "grow",
  degonfle: "shrink",
};

export const poseMotion = (pose: PuffyPose): PoseMotion => POSE_MOTION[pose];

/** Valeurs d'arrivée des animations de pose (échelle et opacité gardées tant que la pose dure). */
export const POSE_MOTION_TARGET: Record<PoseMotion, { scale: number; opacity: number }> = {
  none: { scale: 1, opacity: 1 },
  jump: { scale: 1, opacity: 1 },
  shake: { scale: 1, opacity: 1 },
  tilt: { scale: 1, opacity: 1 },
  grow: { scale: 1.12, opacity: 1 },
  shrink: { scale: 0.85, opacity: 0.8 },
};

export function hasPose(theme: ThemeId, pose: PuffyPose): boolean {
  return pose === "base" || POSE_IMAGES[`${theme}-${pose}`] !== undefined;
}

/** Pose d'humeur liée à la série : gonfle à 7 jours ou plus, dégonfle si la série est perdue. */
export function streakPose(streak: number, streakLost: boolean): PuffyPose {
  if (streakLost) return "degonfle";
  if (streak >= 7) return "gonfle";
  return "base";
}
