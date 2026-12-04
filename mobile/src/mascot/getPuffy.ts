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

/** Poses joyeuses où Puffy garde sa tenue (dessinée portée, pose de face). */
const OUTFIT_POSES: ReadonlySet<PuffyPose> = new Set(["base", "bravo", "fete"]);

/**
 * Image de Puffy portant une tenue, pour les poses joyeuses. Pour les autres poses
 * (oups, réfléchit, gonfle, dégonfle), ou si l'image manque, renvoie la pose sans tenue :
 * jamais d'accessoire collé par-dessus.
 */
export function getPuffyDressed(theme: ThemeId, pose: PuffyPose, outfit: string | null | undefined): PuffyImage {
  if (outfit && OUTFIT_POSES.has(pose)) {
    const dressed = POSE_IMAGES[`${theme}-outfit-${outfit}`];
    if (dressed) return dressed;
  }
  return getPuffy(theme, pose);
}

export function hasPose(theme: ThemeId, pose: PuffyPose): boolean {
  return pose === "base" || POSE_IMAGES[`${theme}-${pose}`] !== undefined;
}

/** Pose d'humeur liée à la série : gonfle à 7 jours ou plus, dégonfle si la série est perdue. */
export function streakPose(streak: number, streakLost: boolean): PuffyPose {
  if (streakLost) return "degonfle";
  if (streak >= 7) return "gonfle";
  return "base";
}
