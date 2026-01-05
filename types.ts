
export interface VideoPrompt {
  id: string;
  prompt: string;
  aspect_ratio: '16:9' | '9:16';
  duration?: number;
  // Advanced fields
  visual_style?: string;
  acting_direction?: string;
  motion?: string;
  camera_movement?: string;
  lighting_mood?: string;
}

export type GenerationStatus = 'idle' | 'preparing' | 'generating-base' | 'generating-video' | 'polling' | 'success' | 'failed';

export interface GenerationItem {
  prompt: VideoPrompt;
  status: GenerationStatus;
  videoUrl?: string;
  baseFrameUrl?: string;
  error?: string;
  progress: number; // 0-100
}

export enum WorkflowType {
  BASIC = 'BASIC',
  INFLUENCER = 'INFLUENCER'
}

declare global {
  interface Window {
    // Use any to avoid "must have identical modifiers" and "must have the same type" errors
    // with the environment-provided AIStudio interface.
    aistudio: any;
  }
}
