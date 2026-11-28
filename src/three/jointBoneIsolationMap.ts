import { ANATOMY_MAP } from '../data/anatomyDb';
import {
  AnatomicalLayerId,
  AnatomicalStructure,
  IsolatedStudyTarget,
  StructureCategory,
} from '../types/anatomy';

export interface IsolatableMeshInfo {
  id: string;
  structureId?: string;
  rawName: string;
  namePl: string;
  layerId: AnatomicalLayerId;
  category?: StructureCategory;
  anatomicalSide?: 'left' | 'right';
}

/**
 * Landmarks that are surface zones on a parent bone rather than separate 3D meshes.
 */
export const LANDMARK_PARENT_BONE_MAP: Record<
  string,
  { parentBoneId: string; landmarkId: string }
> = {
  acromion: { parentBoneId: 'scapula', landmarkId: 'scapula_acromion_r' },
  processus_coracoideus: { parentBoneId: 'scapula', landmarkId: 'scapula_coracoid_process_r' },
  fossa_supraspinata: { parentBoneId: 'scapula', landmarkId: 'scapula_supraspinous_fossa_r' },
  fossa_infraspinata: { parentBoneId: 'scapula', landmarkId: 'scapula_infraspinous_fossa_r' },
  cavitas_glenoidalis: { parentBoneId: 'scapula', landmarkId: 'shoulder_labrum_glenoidale_r' },
  tuberculum_majus: { parentBoneId: 'humerus', landmarkId: 'humerus_greater_tubercle_r' },
  tuberculum_minus: { parentBoneId: 'humerus', landmarkId: 'humerus_lesser_tubercle_r' },
  sulcus_intertubercularis: {
    parentBoneId: 'humerus',
    landmarkId: 'humerus_intertubercular_sulcus_r',
  },
  tuberositas_tibiae: { parentBoneId: 'tibia', landmarkId: 'tibia_tuberosity_r' },
  fibula_head: { parentBoneId: 'fibula', landmarkId: 'fibula_head_r' },
  acetabulum: { parentBoneId: 'os_coxae', landmarkId: 'pelvis_aiis_r' },
};

/**
 * Determines which anatomical side ('right' or 'left') should be isolated for a given structureId.
 * Left-arch FDI teeth (21..27, 31..37) and left-sided organs (spleen, stomach, descending colon)
 * naturally reside on the left; bilateral limb structures default to 'right'.
 */
export function resolvePreferredIsolationSide(
  structureId: string,
  explicitSide?: 'right' | 'left',
): 'right' | 'left' {
  if (explicitSide) return explicitSide;
  if (/^tooth_(2[1-7]|3[1-7])$/i.test(structureId)) return 'left';
  if (structureId === 'org_splen' || structureId === 'org_gaster') return 'left';
  return 'right';
}

/**
 * Checks whether a 3D mesh belongs to the target structure being studied.
 */
export function doesMeshMatchIsolatedStructure(
  mesh: IsolatableMeshInfo,
  targetStructureId: string,
  preferredSide: 'right' | 'left' = 'right',
): boolean {
  const mSid = mesh.structureId;
  const rawLow = (mesh.rawName || '').toLowerCase();

  // Check side compatibility for paired structures
  const sideOk = !mesh.anatomicalSide || mesh.anatomicalSide === preferredSide;

  if (mSid === targetStructureId) {
    return sideOk;
  }

  // Group expansions for composite curriculum structureIds
  if (targetStructureId === 'vertebrae_thoracicae') {
    return Boolean(mSid && /^vertebra_th\d+$/i.test(mSid));
  }
  if (targetStructureId === 'vertebrae_lumbales') {
    return Boolean(mSid && /^vertebra_l[1-5]$/i.test(mSid));
  }
  if (targetStructureId === 'pes_anserinus') {
    return (
      sideOk &&
      (mSid === 'm_sartorius' || mSid === 'm_gracilis' || mSid === 'm_semitendinosus')
    );
  }
  if (targetStructureId === 'ossa_carpi') {
    return (
      sideOk &&
      mesh.layerId === 'bone' &&
      (mSid === 'ossa_carpi' ||
        /\b(scaphoid|lunate|triquetral|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate)\b/i.test(
          rawLow,
        ))
    );
  }

  // If the target is a bony landmark zone (e.g. acromion, tuberculum_majus), match its parent bone
  const lmParent = LANDMARK_PARENT_BONE_MAP[targetStructureId];
  if (lmParent && mesh.layerId === 'bone') {
    if (mSid === lmParent.parentBoneId && sideOk) return true;
    if (
      lmParent.parentBoneId === 'fibula' &&
      /\bfibula\b/i.test(rawLow) &&
      !/\b(muscle|ligament|bursa|sheath|artery|vein|nerve)\b/i.test(rawLow) &&
      sideOk
    ) {
      return true;
    }
  }

  return false;
}

type JointBoneProfileId =
  | 'shoulder_girdle'
  | 'shoulder_axial'
  | 'elbow_arm'
  | 'wrist_hand'
  | 'pelvis_hip'
  | 'knee_joint'
  | 'thigh_hip_knee'
  | 'ankle_foot'
  | 'spine_thorax'
  | 'head_neck';

function resolveJointBoneProfile(
  structureId: string,
  entry?: AnatomicalStructure,
): JointBoneProfileId {
  // 1. Explicit structure overrides
  if (
    structureId === 'm_pectoralis_major' ||
    structureId === 'm_pectoralis_minor' ||
    structureId === 'm_serratus_anterior' ||
    structureId === 'm_levator_scapulae' ||
    structureId === 'm_rhomboideus_major' ||
    structureId === 'm_rhomboideus_minor' ||
    structureId === 'm_trapezius' ||
    structureId === 'm_latissimus_dorsi' ||
    structureId === 'a_subclavia' ||
    structureId === 'v_subclavia' ||
    structureId === 'n_plexus_brachialis' ||
    structureId === 'n_thoracicus_longus'
  ) {
    return 'shoulder_axial';
  }

  if (
    structureId === 'm_biceps_brachii' ||
    structureId === 'm_triceps_brachii' ||
    structureId === 'm_brachialis' ||
    structureId === 'm_brachioradialis' ||
    structureId === 'm_pronator_teres' ||
    structureId === 'm_coracobrachialis' ||
    structureId === 'a_brachialis' ||
    structureId === 'v_cephalica' ||
    structureId === 'v_basilica' ||
    structureId === 'v_mediana_cubiti' ||
    structureId === 'n_musculocutaneus'
  ) {
    return 'elbow_arm';
  }

  if (
    structureId === 'ossa_carpi' ||
    structureId === 'radius' ||
    structureId === 'ulna' ||
    structureId === 'm_flexor_carpi_radialis' ||
    structureId === 'm_flexor_carpi_ulnaris' ||
    structureId === 'm_extensor_digitorum' ||
    structureId === 'm_extensor_carpi_radialis_longus' ||
    structureId === 'tendon_common_flexor_sheath' ||
    structureId === 'aponeurosis_palmaris' ||
    structureId === 'a_radialis' ||
    structureId === 'a_ulnaris' ||
    structureId === 'n_medianus' ||
    structureId === 'n_ulnaris' ||
    structureId === 'n_radialis'
  ) {
    return 'wrist_hand';
  }

  if (
    structureId === 'acl' ||
    structureId === 'pcl' ||
    structureId === 'mcl' ||
    structureId === 'lcl' ||
    structureId === 'meniscus_medialis' ||
    structureId === 'meniscus_lateralis' ||
    structureId === 'patella' ||
    structureId === 'tibia' ||
    structureId === 'tuberositas_tibiae' ||
    structureId === 'fibula_head' ||
    structureId === 'lig_patellae' ||
    structureId === 'tendon_quadriceps' ||
    structureId === 'bursa_suprapatellaris' ||
    structureId === 'bursa_anserina' ||
    structureId === 'm_popliteus' ||
    structureId === 'a_poplitea'
  ) {
    return 'knee_joint';
  }

  if (
    structureId === 'femur' ||
    structureId === 'm_quadriceps_femoris' ||
    structureId === 'm_biceps_femoris' ||
    structureId === 'm_semitendinosus' ||
    structureId === 'm_semimembranosus' ||
    structureId === 'm_sartorius' ||
    structureId === 'm_gracilis' ||
    structureId === 'pes_anserinus' ||
    structureId === 'tractus_iliotibialis'
  ) {
    return 'thigh_hip_knee';
  }

  const reg = entry?.region;
  if (reg === 'shoulder') return 'shoulder_girdle';
  if (reg === 'upper_limb') return 'wrist_hand';
  if (reg === 'pelvis_hip') return 'pelvis_hip';
  if (reg === 'knee') return 'knee_joint';
  if (reg === 'lower_limb') return 'ankle_foot';
  if (reg === 'head_neck') return 'head_neck';
  return 'spine_thorax';
}

/**
 * Checks whether a bone mesh belongs to the joint complex of the isolated target structure
 * in 'joint_bones' mode ("Tylko ta struktura + kości tworzące dany staw").
 */
export function isBoneMeshInJointContext(
  mesh: IsolatableMeshInfo,
  targetStructureId: string,
  preferredSide: 'right' | 'left' = 'right',
): boolean {
  const entry = ANATOMY_MAP[targetStructureId];
  const profile = resolveJointBoneProfile(targetStructureId, entry);
  const bSid = mesh.structureId || '';
  const raw = (mesh.rawName || '').toLowerCase();
  const sideOk = !mesh.anatomicalSide || mesh.anatomicalSide === preferredSide;

  switch (profile) {
    case 'shoulder_girdle':
      // Only Scapula, Clavicle, and Humerus of the active side (no radius, ulna, carpals, hand, or ribs!)
      return (
        sideOk &&
        (bSid === 'scapula' ||
          bSid === 'clavicula' ||
          bSid === 'humerus' ||
          /\b(scapula|clavicle|clavicula|humerus)\b/i.test(raw))
      );

    case 'shoulder_axial':
      // Scapula, Clavicle, Humerus + axial Sternum, Ribs, and Spine
      return (
        bSid === 'sternum' ||
        bSid === 'costae' ||
        /^vertebra_|^atlas_|^axis_/i.test(bSid) ||
        /\b(sternum|manubrium|xiphoid|rib|costa|costal|vertebra)\b/i.test(raw) ||
        (sideOk &&
          (bSid === 'scapula' ||
            bSid === 'clavicula' ||
            bSid === 'humerus' ||
            /\b(scapula|clavicle|humerus)\b/i.test(raw)))
      );

    case 'elbow_arm':
      // Humerus, Radius, Ulna, and Scapula (for biceps/triceps origins) — hides wrist/hand carpals & phalanges!
      return (
        sideOk &&
        (bSid === 'humerus' ||
          bSid === 'radius' ||
          bSid === 'ulna' ||
          bSid === 'scapula' ||
          bSid === 'clavicula' ||
          /\b(humerus|radius|ulna|scapula|clavicle)\b/i.test(raw))
      );

    case 'wrist_hand':
      // Humerus (distal epicondyles), Radius, Ulna, Carpals, Metacarpals, Phalanges of the hand
      return (
        sideOk &&
        (bSid === 'humerus' ||
          bSid === 'radius' ||
          bSid === 'ulna' ||
          bSid === 'ossa_carpi' ||
          /\b(humerus|radius|ulna|scaphoid|lunate|triquetr|pisiform|trapezium|trapezoid|capitate|hamate|carpal|metacarpal|phalanx|phalanges|sesamoid)\b/i.test(
            raw,
          ))
      );

    case 'pelvis_hip':
      // Hip bone (os_coxae), Sacrum, Coccyx, lumbar vertebrae, and Femur — hides lower leg & foot!
      return (
        bSid === 'os_sacrum' ||
        /^vertebra_l/i.test(bSid) ||
        /\b(sacrum|coccyx|vertebra_l|lumbar)\b/i.test(raw) ||
        (sideOk &&
          (bSid === 'os_coxae' ||
            bSid === 'femur' ||
            /\b(hip\s*bone|ilium|ischium|pubis|pelvis|coxae|femur|pubic\s+symphysis)\b/i.test(
              raw,
            )))
      );

    case 'knee_joint':
      // Strictly the bones forming the Knee Joint: Femur, Tibia, Fibula, and Patella (hides foot & pelvis!)
      return (
        sideOk &&
        (bSid === 'femur' ||
          bSid === 'tibia' ||
          bSid === 'fibula' ||
          bSid === 'patella' ||
          /\b(femur|tibia|fibula|patella)\b/i.test(raw)) &&
        !/\b(talus|calcaneus|navicular|cuboid|cuneiform|metatarsal|phalanx)\b/i.test(raw)
      );

    case 'thigh_hip_knee':
      // Hip bone + Femur + Patella + Tibia + Fibula (hides foot tarsals/metatarsals/phalanges!)
      return (
        bSid === 'os_sacrum' ||
        (sideOk &&
          (bSid === 'os_coxae' ||
            bSid === 'femur' ||
            bSid === 'tibia' ||
            bSid === 'fibula' ||
            bSid === 'patella' ||
            /\b(hip\s*bone|ilium|ischium|pubis|femur|tibia|fibula|patella)\b/i.test(raw)) &&
          !/\b(talus|calcaneus|navicular|cuboid|cuneiform|metatarsal|phalanx)\b/i.test(raw))
      );

    case 'ankle_foot':
      // Tibia, Fibula, Talus, Calcaneus, Tarsals, Metatarsals, Phalanges (+ Femur for Gastrocnemius origin)
      return (
        sideOk &&
        (bSid === 'tibia' ||
          bSid === 'fibula' ||
          bSid === 'talus' ||
          bSid === 'calcaneus' ||
          (targetStructureId === 'm_gastrocnemius' && bSid === 'femur') ||
          /\b(tibia|fibula|talus|calcaneus|navicular|cuboid|cuneiform|tarsal|metatarsal|phalanx|phalanges|sesamoid)\b/i.test(
            raw,
          ) ||
          (targetStructureId === 'm_gastrocnemius' && /\bfemur\b/i.test(raw)))
      );

    case 'head_neck':
      // Skull bones, Mandible, Hyoid, Cervical vertebrae (+ Clavicle/Sternum for SCM/Scalenes)
      return (
        bSid === 'cranium' ||
        bSid === 'mandibula' ||
        bSid === 'atlas_c1' ||
        bSid === 'axis_c2' ||
        bSid === 'vertebra_c7' ||
        bSid === 'sternum' ||
        bSid === 'clavicula' ||
        bSid === 'costae' ||
        /^tooth_/i.test(bSid) ||
        /\b(frontal|parietal|temporal|occipital|sphenoid|ethmoid|nasal|maxilla|lacrimal|zygomatic|palatine|vomer|concha|mandible|hyoid|atlas|axis|vertebra_c|cervical|skull|cranium|tooth|incisor|canine|premolar|molar|clavicle|sternum|manubrium|first\s+rib|second\s+rib)\b/i.test(
          raw,
        )
      );

    case 'spine_thorax':
    default:
      return (
        bSid === 'atlas_c1' ||
        bSid === 'axis_c2' ||
        bSid === 'vertebra_c7' ||
        bSid === 'vertebrae_thoracicae' ||
        bSid === 'vertebrae_lumbales' ||
        bSid === 'os_sacrum' ||
        bSid === 'sternum' ||
        bSid === 'costae' ||
        bSid === 'discus_intervertebralis' ||
        bSid === 'os_coxae' ||
        /^vertebra_/i.test(bSid) ||
        /\b(vertebra|atlas|axis|sacrum|coccyx|sternum|manubrium|xiphoid|rib|costa|costal|intervertebral\s+disc|hip\s*bone|ilium)\b/i.test(
          raw,
        )
      );
  }
}

/**
 * Master visibility predicate for "Poznaj anatomię" 3D Single-Structure & Joint Isolation Mode.
 *
 * - Always shows the target structure(s) being studied (muscle, ligament, bursa, tendon, sheath,
 *   cartilage, nerve, artery, vein, organ, or bone).
 * - Hides 100% of all other muscles, ligaments, bursae, tendons, sheaths, vessels, nerves, organs, and skin.
 * - For bones:
 *   - 'solo_only': hides all other bones (shows ONLY the target structure itself in 3D space).
 *   - 'joint_bones': shows ONLY the bones forming the joint / attachment bed of the target structure.
 *   - 'full_skeleton': shows the full regional skeleton for broader anatomical orientation.
 */
export function shouldShowMeshInIsolatedStudy(
  mesh: IsolatableMeshInfo,
  target: IsolatedStudyTarget,
): boolean {
  const preferredSide = resolvePreferredIsolationSide(
    target.structureId,
    target.preferredSide,
  );

  // 1. Check if this mesh IS the target structure (or one of allowedStructureIds in a 3D micro-check)
  const candidateIds =
    target.allowedStructureIds && target.allowedStructureIds.length > 0
      ? target.allowedStructureIds
      : [target.structureId];

  for (const sid of candidateIds) {
    if (doesMeshMatchIsolatedStructure(mesh, sid, preferredSide)) {
      return true;
    }
  }

  // 2. In 'solo_only' mode, hide everything else (even bones!) so ONLY the target structure is visible
  if (target.contextMode === 'solo_only') {
    return false;
  }

  // 3. If the target structure itself is a single bone (e.g. 'scapula', 'humerus', 'femur', 'patella')
  //    and we are in 'joint_bones' mode, show the target bone + its immediate articular neighbor bones
  //    (whereas all non-bone tissues remain 100% hidden).
  if (mesh.layerId !== 'bone') {
    return false;
  }

  // 4. In 'full_skeleton' mode, show all bones of the regional model
  if (target.contextMode === 'full_skeleton') {
    return true;
  }

  // 5. Default 'joint_bones' mode: show ONLY the bones forming the specific joint complex
  return isBoneMeshInJointContext(mesh, target.structureId, preferredSide);
}
