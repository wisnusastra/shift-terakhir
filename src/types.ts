import type * as THREE from 'three';

export type EpisodeId = 'ep1' | 'ep2';

export type GameState =
  | 'TITLE_VHS'
  | 'INTRO_TEXT'
  | 'ACT1_ROUTINE'
  | 'ACT1_CUSTOMER'
  | 'ACT2_INTRUDER_VISIT'
  | 'ACT2_CCTV_REVEAL'
  | 'ACT3_BLACKOUT'
  | 'ACT3_HIDE_SURVIVE'
  | 'ACT3_POLICE_ARRIVED'
  | 'ENDING_SAFE'
  | 'FAIL_CAUGHT';

export type HidingSpotId =
  | 'counter_cabinet'
  | 'backroom_locker'
  | 'fridge_corner'
  | 'office_desk'
  | 'kost_wardrobe'
  | 'kost_underbed'
  | 'kost_bathroom';

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label?: string;
  active?: boolean;
}

export interface Interactable {
  id: string;
  mesh: THREE.Object3D;
  label: string;
  enabled: boolean;
  maxDistance?: number;
  onInteract: () => void;
}

export interface HidingSpot {
  id: HidingSpotId;
  name: string;
  enterPos: THREE.Vector3;
  cameraPos: THREE.Vector3;
  lookYaw: number;
  lookPitch: number;
  maxYawOffset: number;
  exitPos: THREE.Vector3;
  checkRadius: number;
  doorPivot?: THREE.Object3D;
}

export interface ChatReplyOption {
  id: string;
  text: string;
  onSelect: () => void;
}

export interface ChatMessage {
  id: string;
  sender: 'rian' | 'dika' | 'system';
  text: string;
  time: string;
}

export interface DialogueChoice {
  label: string;
  onSelect: () => void;
}

export interface DialoguePrompt {
  speaker: string;
  line: string;
  choices: DialogueChoice[];
}

export type TouchControlMode = 'auto' | 'on' | 'off';
export type GraphicsQuality = 'standard' | 'battery';

export interface GameSettings {
  sensitivity: number;
  volume: number;
  showVhsTimestamp: boolean;
  touchControls: TouchControlMode;
  graphicsQuality: GraphicsQuality;
}

