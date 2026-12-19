import storyDataImg from '../assets/images/story_data_base_1797669258782.jpg';
import storySystemsImg from '../assets/images/story_systems_base_1797669260879.jpg';
import storyMonitorImg from '../assets/images/story_monitor_base_1797669261596.jpg';
import storyPenetrationImg from '../assets/images/story_penetration_base_1797669260900.jpg';
import type { TrainingProfileId } from '../types/game';

/**
 * Client-only module importing the 4 generated base-story illustrations so Vite
 * bundles them cleanly for both dev and production builds (never import in server.ts).
 */
export const TRAINING_BASE_STORY_IMAGES: Record<TrainingProfileId, string> = {
  data: storyDataImg,
  systems: storySystemsImg,
  monitor: storyMonitorImg,
  penetration: storyPenetrationImg,
};
